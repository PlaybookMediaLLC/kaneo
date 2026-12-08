import {
  and,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  like,
  or,
} from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { escapeLikePattern } from "../../search/like-pattern";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import {
  channelAccounts,
  emailSendingDomains,
} from "../../database/quills/schema/channel-accounts";
import { emailLog } from "../../database/quills/schema/email-log";
import { teams } from "../../database/quills/schema/teams";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { verifySmtpHostPublicDns } from "../framework/platform-writes";
import {
  assertPublicSmtpHost,
  buildInitialSendingDomainRecords,
  ensureDefaultTeam,
  normalizeDkimSelector,
  normalizeSendingDomain,
} from "./sending-domain-helpers";
import { notFound } from "./ticket-view";

// Email channel configuration only: no mail is sent, no DNS is queried and no provider identity is
// created in a request. Credentials and signing keys are never returned.

type Account = typeof channelAccounts.$inferSelect;
type Domain = typeof emailSendingDomains.$inferSelect;
const permission = "Requires the `manage_settings` permission.";
const moduleDescription =
  "Product area the address sends email for: `support`, `feedback` or `changelog`.";
const trustDescription =
  "Sender check for inbound email. `strict`: verified senders only, that pass the sender checks of their domain (the default); `lenient`: unsigned senders are accepted too.";
const accountSchema = z
  .object({
    id: z.string().openapi({
      description: "Channel account ID.",
      example: "channel_account_01m8rzbm5jfqfrqfgc8g1pdd2s",
    }),
    role: z.enum(channelAccounts.role.enumValues).openapi({
      description:
        "Role of the account. `inbound`: the workspace's inbound email route; `sending`: an address the workspace sends email from; `connection`: a link to an integration credential, never returned by these routes.",
      example: "sending",
    }),
    address: z.string().nullable().openapi({
      description:
        "Email address, lowercase. For a sending address, the address mail is sent from. Null when the account has none, as on an inbound route created by these routes.",
      example: "support@example.com",
    }),
    module: z
      .enum(["support", "feedback", "changelog"])
      .nullable()
      .openapi({
        description: `${moduleDescription} Null on the inbound route.`,
        example: "support",
      }),
    inboundTrust: z.enum(["strict", "lenient"]).openapi({
      description: `${trustDescription} Set on the inbound route; sending addresses keep \`strict\`.`,
      example: "strict",
    }),
    forwardingTarget: z.string().nullable().openapi({
      description:
        "Forwarding address stored on the inbound route, for a copy of each support email that arrives. Null when none is set, and on sending addresses.",
      example: "help-desk@example.com",
    }),
    smtp: z
      .object({
        host: z.string().openapi({
          description: "SMTP server host name.",
          example: "smtp.example.com",
        }),
        port: z.number().openapi({
          description: "SMTP server port.",
          example: 587,
        }),
        secure: z.boolean().openapi({
          description: "Whether the connection uses TLS.",
          example: true,
        }),
      })
      .nullable()
      .openapi({
        description:
          "SMTP server override stored for this sending address. Null when none is set. The SMTP user is stored but never returned.",
      }),
    sendingDomainId: z.string().nullable().openapi({
      description:
        "ID of the sending domain the address belongs to. Null on the inbound route.",
      example: "sending_domain_01m8rzbm5kfqfrqfgx3pzdaprm",
    }),
    sendingDomain: z
      .object({
        domain: z.string().openapi({
          description: "Domain name.",
          example: "example.com",
        }),
        status: z.string().openapi({
          description:
            "Verification status of the domain: `pending`, `verified` or `failed`.",
          example: "pending",
        }),
      })
      .nullable()
      .openapi({
        description:
          "Name and status of the sending domain. Filled in when reading the configuration and when adding an address; null in the other routes' responses and when there is no sending domain.",
      }),
    createdAt: responseTimestamp.openapi({
      description: "Time the account was created, in ISO 8601 UTC.",
      example: "2026-12-16T09:26:53.000Z",
    }),
  })
  .openapi({
    description:
      "An email channel account: the inbound route or a sending address. Credentials are never returned.",
  });
const recordCheckSchema = z
  .object({
    state: z.enum(["found", "missing", "mismatch", "proxied"]).openapi({
      description:
        "What the last DNS check saw. `found`: the record matches; `missing`: no record; `mismatch`: a different value; `proxied`: a proxy answers instead of the record.",
      example: "found",
    }),
    seen: z.string().optional().openapi({
      description: "The value the check found, when it differs.",
      example: "v=spf1 include:_spf.example.net ~all",
    }),
    reason: z
      .enum(["doubled-name", "proxied", "quoted", "truncated"])
      .optional()
      .openapi({
        description:
          "A likely cause of a mismatch, such as the domain typed twice in the host (`doubled-name`).",
        example: "doubled-name",
      }),
    checkedAt: z.string().openapi({
      description: "When the record was checked, in ISO 8601 UTC.",
      example: "2026-12-16T09:26:53.000Z",
    }),
  })
  .openapi({ description: "The result of the last DNS check of a record." });
const domainSchema = z
  .object({
    id: z.string().openapi({
      description: "Sending domain ID.",
      example: "sending_domain_01m8rzbm5kfqfrqfgx3pzdaprm",
    }),
    domain: z.string().openapi({
      description:
        "Domain name, lowercase: the part of a sending address after the `@`.",
      example: "example.com",
    }),
    status: z.enum(["pending", "verified", "failed"]).openapi({
      description:
        "Verification status. `pending`: not verified yet (the status of a new domain); `verified`: the mail provider verified it; `failed`: verification failed.",
      example: "pending",
    }),
    dnsRecords: z
      .array(
        z
          .object({
            type: z.string().openapi({
              description: "DNS record type: `TXT`, `CNAME` or `MX`.",
              example: "TXT",
            }),
            host: z.string().openapi({
              description:
                "Record name, relative to the domain; `@` means the domain itself.",
              example: "s1._domainkey",
            }),
            value: z.string().openapi({
              description: "Record value to publish.",
              example:
                "v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AEXAMPLE",
            }),
            purpose: z.string().openapi({
              description:
                "What the record is for. `ownership`: proves the domain belongs to this workspace; `dkim`: signing (a key TXT record can also prove ownership); `mail-from`: the MAIL FROM subdomain.",
              example: "dkim",
            }),
            priority: z.number().optional().openapi({
              description:
                "MX preference; lower is preferred. Present on `MX` records only.",
              example: 10,
            }),
            check: recordCheckSchema.optional(),
          })
          .openapi({ description: "A DNS record to publish." }),
      )
      .openapi({
        description:
          "DNS records the domain's owner must publish before mail can be sent as the domain: ownership and SPF, plus DKIM when a selector is set. Set when the domain is added.",
      }),
    dkimSelector: z.string().nullable().openapi({
      description:
        "DKIM selector for DNS-only or SMTP verification. Null when the provider's own selectors apply.",
      example: "s1",
    }),
    provider: z.string().nullable().openapi({
      description:
        "Mail provider mode that set up or verified the domain: `ses`, `resend`, `smtp` or `dns_only`. Null when not recorded.",
      example: "ses",
    }),
    failureReason: z.string().nullable().openapi({
      description:
        "Machine-readable code for the last verification failure, such as `claimed_elsewhere` or `dns_missing`. Null when there is none.",
      example: null,
    }),
    failingSince: nullableResponseTimestamp.openapi({
      description:
        "First failed check of a verified domain, in ISO 8601 UTC; the domain is demoted after 24 hours of failures. Null while checks pass.",
      example: null,
    }),
    sendsFromPlatform: z.boolean().openapi({
      description:
        "True while mail still goes out from the platform's own address because the domain is not verified yet.",
      example: true,
    }),
    verifiedAt: nullableResponseTimestamp.openapi({
      description:
        "Time the domain was verified, in ISO 8601 UTC. Null while it isn't verified.",
      example: null,
    }),
    mailFromLabel: z.string().openapi({
      description:
        "Label of the MAIL FROM subdomain, the part before the domain (for example `bounce` for `bounce.example.com`).",
      example: "bounce",
    }),
    dkimMode: z.enum(["easy", "byo", "shared"]).openapi({
      description:
        "How mail for the domain is signed. `easy`: with the mail provider's keys, published as three DKIM CNAME records, plus a TXT record that proves ownership; `byo`: with a key made for this domain, published as one TXT record that also proves ownership; `shared`: the provider identity already existed, so it keeps signing with its key and the domain's own TXT record only proves ownership.",
      example: "byo",
    }),
    signingKeyPending: z.boolean().openapi({
      description:
        "Whether the domain holds its own signing key, waiting to replace the key that its provider identity signs with once ownership is proven. The key itself is never returned.",
      example: false,
    }),
    autoCheckUntil: nullableResponseTimestamp.openapi({
      description:
        "End of the 72-hour automatic check window that the last check restart opened, in ISO 8601 UTC. Null when no window was opened.",
      example: "2026-12-19T09:26:53.000Z",
    }),
    lastCheckedAt: nullableResponseTimestamp.openapi({
      description:
        "Time the domain's DNS records were last checked, in ISO 8601 UTC. Null when they never were.",
      example: null,
    }),
  })
  .openapi({
    description:
      "A domain the workspace sends email from, with the DNS records to publish for it. Signing keys are never returned.",
  });
const live = isNull(channelAccounts.deletedAt);

const accountView = (a: Account, domains: Domain[] = []) => {
  const domain = domains.find((d) => d.id === a.sendingDomainId);
  const smtp = a.config.smtp;
  return {
    id: a.id,
    role: a.role,
    address: a.address,
    module: a.module,
    inboundTrust: a.inboundTrust,
    forwardingTarget: a.config.forwardingTarget ?? null,
    smtp: smtp
      ? { host: smtp.host, port: smtp.port, secure: smtp.secure }
      : null,
    sendingDomainId: a.sendingDomainId,
    sendingDomain: domain
      ? { domain: domain.domain, status: domain.status }
      : null,
    createdAt: a.createdAt,
  };
};
const domainView = (d: Domain) => ({
  id: d.id,
  domain: d.domain,
  status: d.status,
  dnsRecords: d.dnsRecords.map((r) => ({
    type: r.type,
    host: r.host,
    value: r.value,
    purpose: r.purpose,
    ...("priority" in r && r.priority !== undefined
      ? { priority: r.priority }
      : {}),
    ...(r.check ? { check: r.check } : {}),
  })),
  dkimSelector: d.dkimSelector,
  provider: d.provider,
  failureReason: d.failureReason,
  failingSince: d.failingSince,
  sendsFromPlatform: !(d.status === "verified" && d.verifiedAt !== null),
  verifiedAt: d.verifiedAt,
  mailFromLabel: d.mailFromLabel,
  dkimMode: d.dkimMode,
  signingKeyPending: d.pendingSigningKey != null,
  autoCheckUntil: d.autoCheckUntil,
  lastCheckedAt: d.lastCheckedAt,
});

/** The workspace's default team owns its email configuration (lazily created on first use). */
async function defaultTeam(db: Database) {
  return ensureDefaultTeam(db);
}

async function inboundRoute(db: Database, teamId: TypeId<"team">) {
  const [row] = await db
    .select()
    .from(channelAccounts)
    .where(
      and(
        eq(channelAccounts.owningTeamId, teamId),
        eq(channelAccounts.role, "inbound"),
        eq(channelAccounts.channel, "email"),
        live,
      ),
    )
    .for("update");
  return row ?? null;
}

/** Updates the inbound route, or creates it with the change when there is none. */
async function saveInbound(
  db: Database,
  change: (row: Account | null) => Pick<Account, "config" | "inboundTrust">,
) {
  const teamId = await defaultTeam(db);
  const existing = await inboundRoute(db, teamId);
  const next = change(existing);
  const [row] = existing
    ? await db
        .update(channelAccounts)
        .set({ ...next, updatedAt: new Date() })
        .where(eq(channelAccounts.id, existing.id))
        .returning()
    : await db
        .insert(channelAccounts)
        .values({ owningTeamId: teamId, role: "inbound", ...next })
        .onConflictDoNothing()
        .returning();
  // A concurrent first save created the route (channel_accounts_one_inbound_uq).
  if (!row)
    throw new HTTPException(409, {
      message: "The inbound route is being created",
    });
  return accountView(row);
}

async function findSendingAddress(db: Database, id: TypeId<"channel_account">) {
  const [row] = await db
    .select()
    .from(channelAccounts)
    .where(
      and(
        eq(channelAccounts.id, id),
        eq(channelAccounts.role, "sending"),
        live,
      ),
    )
    .for("update");
  if (!row) throw notFound("Sending address");
  return row;
}

async function findDomain(db: Database, id: TypeId<"sending_domain">) {
  const [row] = await db
    .select()
    .from(emailSendingDomains)
    .where(eq(emailSendingDomains.id, id))
    .for("update");
  if (!row) throw notFound("Sending domain");
  return row;
}

const inboundEvent = (_input: unknown, account: { id: string }) => ({
  type: "channel_account.inbound_updated" as const,
  entityType: "channel_account" as const,
  entityId: account.id,
});

const getConfig = defineQuillsRoute({
  method: "get",
  path: "/support/email-channel",
  operationId: "getQuillsEmailChannelConfig",
  summary: "Get the email channel configuration",
  description: `Returns the email setup owned by the workspace's default team: its inbound route, its sending addresses (newest first) and its sending domains (newest first, at most 100). Removed addresses are left out; credentials and signing keys are never returned. Returns an empty configuration when the workspace has no default team. ${permission}`,
  action: "manage_settings",
  response: z.object({
    inboundRoute: accountSchema.nullable().openapi({
      description:
        "The inbound route, which turns email to the workspace's inbox into conversations. Null when it hasn't been set up.",
    }),
    sendingAddresses: z.array(accountSchema).openapi({
      description: "Sending addresses, newest first.",
    }),
    domains: z.array(domainSchema).openapi({
      description: "Sending domains, newest first, at most 100.",
    }),
  }),
  responseDescription: "The email channel configuration",
  handler: async ({ db }) => {
    const domains = await db
      .select()
      .from(emailSendingDomains)
      .orderBy(desc(emailSendingDomains.createdAt))
      .limit(100);
    const [team] = await db
      .select({ id: teams.id })
      .from(teams)
      .where(and(eq(teams.isDefault, true), isNull(teams.deletedAt)));
    if (!team)
      return {
        inboundRoute: null,
        sendingAddresses: [],
        domains: domains.map(domainView),
      };
    const accounts = await db
      .select()
      .from(channelAccounts)
      .where(
        and(
          eq(channelAccounts.owningTeamId, team.id),
          eq(channelAccounts.channel, "email"),
          inArray(channelAccounts.role, ["inbound", "sending"]),
          live,
        ),
      )
      .orderBy(desc(channelAccounts.createdAt))
      .limit(200);
    const inbound = accounts.find((a) => a.role === "inbound");
    return {
      inboundRoute: inbound ? accountView(inbound, domains) : null,
      sendingAddresses: accounts
        .filter((a) => a.role === "sending")
        .map((a) => accountView(a, domains)),
      domains: domains.map(domainView),
    };
  },
});

const setForwarding = defineQuillsRoute({
  method: "put",
  path: "/support/email-channel/inbound",
  operationId: "setQuillsInboundForwarding",
  summary: "Set the inbound route's forwarding address",
  description: `Sets the forwarding address of the default team's inbound route, for a copy of each support email that arrives, replacing any earlier one. Creates the inbound route, with \`strict\` sender trust, when it doesn't exist. No email is sent to the address. ${permission} Records a \`channel_account.inbound_updated\` event.`,
  action: "manage_settings",
  body: z.object({
    forwardingTarget: z.string().trim().toLowerCase().email().max(320).openapi({
      description:
        "Email address to forward copies to, up to 320 characters. Trimmed and lowercased.",
      example: "help-desk@example.com",
    }),
  }),
  response: accountSchema,
  responseDescription: "The inbound route",
  errors: {
    404: "Not returned by this route",
    409: "The workspace has no default team, or another request is creating the inbound route; retry",
  },
  event: inboundEvent,
  handler: async ({ db, body }) =>
    saveInbound(db, (row) => ({
      config: { ...row?.config, forwardingTarget: body.forwardingTarget },
      inboundTrust: row?.inboundTrust ?? "strict",
    })),
});

const clearForwarding = defineQuillsRoute({
  method: "delete",
  path: "/support/email-channel/inbound/forwarding",
  operationId: "clearQuillsInboundForwarding",
  summary: "Remove the inbound route's forwarding address",
  description: `Removes the forwarding address of the default team's inbound route, so copies stop; the workspace's own inbox address stays. Returns null and changes nothing when there is no inbound route. ${permission} Records a \`channel_account.inbound_updated\` event when the inbound route exists.`,
  action: "manage_settings",
  response: accountSchema.nullable(),
  responseDescription: "The inbound route",
  errors: {
    404: "Not returned by this route",
    409: "The workspace has no default team",
  },
  event: (input, account) => account !== null && inboundEvent(input, account),
  handler: async ({ db }) => {
    const teamId = await defaultTeam(db);
    const existing = await inboundRoute(db, teamId);
    if (!existing) return null;
    const { forwardingTarget: _dropped, ...config } = existing.config;
    const [row] = await db
      .update(channelAccounts)
      .set({ config, updatedAt: new Date() })
      .where(eq(channelAccounts.id, existing.id))
      .returning();
    return accountView(row!);
  },
});

const setTrust = defineQuillsRoute({
  method: "put",
  path: "/support/email-channel/inbound/trust",
  operationId: "setQuillsInboundTrust",
  summary: "Set the inbound route's sender trust",
  description: `Sets whether email to the default team's inbound route must pass the sender checks of its domain. Creates the inbound route when it doesn't exist. ${permission} Records a \`channel_account.inbound_updated\` event.`,
  action: "manage_settings",
  body: z.object({
    inboundTrust: z.enum(["strict", "lenient"]).openapi({
      description: trustDescription,
      example: "strict",
    }),
  }),
  response: accountSchema,
  responseDescription: "The inbound route",
  errors: {
    404: "Not returned by this route",
    409: "The workspace has no default team, or another request is creating the inbound route; retry",
  },
  event: inboundEvent,
  handler: async ({ db, body }) =>
    saveInbound(db, (row) => ({
      config: row?.config ?? {},
      inboundTrust: body.inboundTrust,
    })),
});

async function updateDomainDkimSelector(
  db: Database,
  domain: typeof emailSendingDomains.$inferSelect,
  domainName: string,
  dkimSelector: string,
  autoCheckUntil: Date,
) {
  const existingOwnership = domain.dnsRecords.find(
    (record) => record.purpose === "ownership",
  );
  const [updated] = await db
    .update(emailSendingDomains)
    .set({
      dkimSelector,
      status: "pending",
      verifiedAt: null,
      failureReason: null,
      failingSince: null,
      dnsRecords: buildInitialSendingDomainRecords(
        domainName,
        dkimSelector,
        existingOwnership,
      ),
      autoCheckUntil,
      updatedAt: new Date(),
    })
    .where(eq(emailSendingDomains.id, domain.id))
    .returning();
  return updated!;
}

async function upsertPendingDomain(
  db: Database,
  teamId: TypeId<"team">,
  domainName: string,
  dkimSelector: string | null,
) {
  let [domain] = await db
    .select()
    .from(emailSendingDomains)
    .where(
      and(
        eq(emailSendingDomains.owningTeamId, teamId),
        eq(emailSendingDomains.domain, domainName),
      ),
    );
  const autoCheckUntil = new Date(Date.now() + 72 * 3600000);
  if (domain) {
    return dkimSelector && dkimSelector !== domain.dkimSelector
      ? updateDomainDkimSelector(
          db,
          domain,
          domainName,
          dkimSelector,
          autoCheckUntil,
        )
      : domain;
  }
  domain = (
    await db
      .insert(emailSendingDomains)
      .values({
        owningTeamId: teamId,
        domain: domainName,
        dkimSelector,
        dnsRecords: buildInitialSendingDomainRecords(domainName, dkimSelector),
        autoCheckUntil,
      })
      .onConflictDoNothing()
      .returning()
  )[0];
  if (!domain) {
    throw new HTTPException(409, {
      message: "The sending domain is being added",
    });
  }
  return domain;
}

const createDomain = defineQuillsRoute({
  method: "post",
  path: "/support/email-channel/domains",
  operationId: "createQuillsSendingDomain",
  summary: "Add or configure a custom email sending domain",
  description:
    "Creates a pending sending domain with ownership, SPF, and optional DKIM DNS records, and queues background verification.",
  action: "manage_settings",
  body: z.object({
    domain: z.string().trim().min(3).max(255),
    dkimSelector: z.string().trim().max(63).optional().nullable(),
  }),
  response: domainSchema,
  responseDescription: "The sending domain",
  errors: {
    400: "Invalid sending domain or DKIM selector",
    409: "The workspace has no default team, or another request is adding the same domain; retry",
  },
  event: (_input, domain) => ({
    type: "sending_domain.created",
    entityType: "sending_domain",
    entityId: domain.id,
  }),
  handler: async ({ db, body }) => {
    const teamId = await defaultTeam(db);
    const domainName = normalizeSendingDomain(body.domain);
    const dkimSelector = normalizeDkimSelector(body.dkimSelector);
    const domain = await upsertPendingDomain(
      db,
      teamId,
      domainName,
      dkimSelector,
    );
    return domainView(domain);
  },
});

const addAddress = defineQuillsRoute({
  method: "post",
  path: "/support/email-channel/sending-addresses",
  operationId: "createQuillsSendingAddress",
  summary: "Add or move a sending address",
  description: `Adds an address that the default team sends email from for one product area. Adding an existing sending address again moves it to the new area and keeps its ID. The address's domain is recorded as a \`pending\` sending domain when the team doesn't have it yet, with its ownership, SPF and DKIM records, and queued for background verification; no DNS lookup runs in the request. ${permission} Records a \`channel_account.sending_address_saved\` event.`,
  action: "manage_settings",
  body: z.object({
    address: z.string().trim().toLowerCase().email().max(320).openapi({
      description:
        "Email address to send from, up to 320 characters. Trimmed and lowercased. The part after the `@` becomes a sending domain.",
      example: "support@example.com",
    }),
    module: z.enum(["support", "feedback", "changelog"]).openapi({
      description: moduleDescription,
      example: "support",
    }),
    dkimSelector: z.string().trim().max(63).optional().nullable().openapi({
      description:
        "DKIM selector to publish for DNS-only or SMTP sending, such as `s1`. Omit to use the provider's own selectors.",
      example: "s1",
    }),
  }),
  response: accountSchema,
  responseDescription: "The sending address",
  errors: {
    400: "Invalid sending domain or DKIM selector",
    404: "Not returned by this route",
    409: "The workspace has no default team, the address belongs to the inbound route, or another request is adding the same address or domain; retry",
  },
  event: (_input, account) => ({
    type: "channel_account.sending_address_saved",
    entityType: "channel_account",
    entityId: account.id,
    payload: { module: account.module ?? "" },
  }),
  handler: async ({ db, body }) => {
    const teamId = await defaultTeam(db);
    const domainName = normalizeSendingDomain(
      body.address.slice(body.address.lastIndexOf("@") + 1),
    );
    const dkimSelector = normalizeDkimSelector(body.dkimSelector);
    const domain = await upsertPendingDomain(
      db,
      teamId,
      domainName,
      dkimSelector,
    );
    const [existing] = await db
      .select()
      .from(channelAccounts)
      .where(
        and(
          eq(channelAccounts.owningTeamId, teamId),
          eq(channelAccounts.channel, "email"),
          eq(channelAccounts.address, body.address),
          live,
        ),
      )
      .for("update");
    if (existing && existing.role !== "sending")
      throw new HTTPException(409, {
        message: `${body.address} is already in use by this workspace's inbound route.`,
      });
    const [row] = existing
      ? await db
          .update(channelAccounts)
          .set({
            module: body.module,
            sendingDomainId: domain.id,
            updatedAt: new Date(),
          })
          .where(eq(channelAccounts.id, existing.id))
          .returning()
      : await db
          .insert(channelAccounts)
          .values({
            owningTeamId: teamId,
            role: "sending",
            address: body.address,
            module: body.module,
            sendingDomainId: domain.id,
          })
          .onConflictDoNothing()
          .returning();
    if (!row)
      throw new HTTPException(409, { message: "The address is being added" });
    return accountView(row, [domain]);
  },
});

const addressParams = z.object({
  channelAccountId: flexibleToTypeIdSchema("channel_account").openapi({
    description:
      "Channel account ID of the sending address. Accepts the TypeID or its UUID.",
    example: "channel_account_01m8rzbm5jfqfrqfgc8g1pdd2s",
  }),
});

const setSmtp = defineQuillsRoute({
  method: "put",
  path: "/support/email-channel/sending-addresses/{channelAccountId}/smtp",
  operationId: "setQuillsSendingAddressSmtp",
  summary: "Set or clear a sending address's SMTP override",
  description: `Sets the SMTP server override of a sending address, replacing any earlier one, or clears it with \`smtp: null\`. The SMTP user is stored but never returned; this route takes no password, and the connection isn't tested. ${permission} Records a \`channel_account.smtp_updated\` event.`,
  action: "manage_settings",
  params: addressParams,
  body: z.object({
    smtp: z
      .object({
        host: z.string().min(1).max(255).openapi({
          description: "SMTP server host name, 1 to 255 characters.",
          example: "smtp.example.com",
        }),
        port: z.number().int().min(1).max(65535).openapi({
          description: "SMTP server port, from 1 to 65535.",
          example: 587,
        }),
        secure: z.boolean().openapi({
          description: "Whether the connection uses TLS.",
          example: true,
        }),
        user: z.string().min(1).max(255).openapi({
          description:
            "SMTP user name, 1 to 255 characters. Stored but never returned.",
          example: "mailer@example.com",
        }),
      })
      .nullable()
      .openapi({
        description:
          "SMTP server to store for this sending address. Null removes the override.",
      }),
  }),
  response: accountSchema,
  responseDescription: "The sending address",
  errors: {
    400: "SMTP host is not a public hostname or IP address",
    404: "Sending address not found or removed",
    409: "Not returned by this route",
  },
  event: ({ params }) => ({
    type: "channel_account.smtp_updated",
    entityType: "channel_account",
    entityId: params.channelAccountId,
  }),
  prepare: async ({ db, params }) => {
    await findSendingAddress(db, params.channelAccountId);
    return true;
  },
  call: async (_prepared, { body }) => {
    if (!body.smtp) return null;
    const host = assertPublicSmtpHost(body.smtp.host);
    await verifySmtpHostPublicDns(host);
    return host;
  },
  handler: async ({ db, params, body, called }) => {
    const existing = await findSendingAddress(db, params.channelAccountId);
    const { smtp: _old, ...rest } = existing.config;
    const config = body.smtp
      ? {
          ...rest,
          smtp: {
            host: called ?? assertPublicSmtpHost(body.smtp.host),
            port: body.smtp.port,
            secure: body.smtp.secure,
            user: body.smtp.user,
          },
        }
      : rest;
    const [row] = await db
      .update(channelAccounts)
      .set({ config, updatedAt: new Date() })
      .where(eq(channelAccounts.id, existing.id))
      .returning();
    return accountView(row!);
  },
});

const removeAddress = defineQuillsRoute({
  method: "delete",
  path: "/support/email-channel/sending-addresses/{channelAccountId}",
  operationId: "deleteQuillsChannelAccount",
  summary: "Remove a sending address",
  description: `Removes a sending address, so the workspace stops sending from it and it's no longer listed. Its sending domain stays; \`lastOnDomain\` names the domain when no other sending address uses it, so a client can offer to remove the domain too. ${permission} Records a \`channel_account.deleted\` event.`,
  action: "manage_settings",
  params: addressParams,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the removed sending address.",
      example: "channel_account_01m8rzbm5jfqfrqfgc8g1pdd2s",
    }),
    lastOnDomain: z
      .object({
        id: z.string().openapi({
          description: "Sending domain ID.",
          example: "sending_domain_01m8rzbm5kfqfrqfgx3pzdaprm",
        }),
        domain: z.string().openapi({
          description: "Domain name.",
          example: "example.com",
        }),
      })
      .nullable()
      .openapi({
        description:
          "The address's sending domain when no other sending address links to it or ends with `@` and the domain. Null when another address still uses it, or the address had no sending domain.",
      }),
  }),
  responseDescription: "The removed address",
  errors: {
    404: "Sending address not found or already removed",
    409: "Not returned by this route",
  },
  event: ({ params }) => ({
    type: "channel_account.deleted",
    entityType: "channel_account",
    entityId: params.channelAccountId,
  }),
  handler: async ({ db, params }) => {
    const account = await findSendingAddress(db, params.channelAccountId);
    const now = new Date();
    await db
      .update(channelAccounts)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(channelAccounts.id, account.id));
    if (!account.sendingDomainId) return { id: account.id, lastOnDomain: null };
    const domain = await findDomain(db, account.sendingDomainId);
    const [other] = await db
      .select({ id: channelAccounts.id })
      .from(channelAccounts)
      .where(
        and(
          eq(channelAccounts.role, "sending"),
          live,
          or(
            eq(channelAccounts.sendingDomainId, domain.id),
            like(
              channelAccounts.address,
              `%@${escapeLikePattern(domain.domain)}`,
            ),
          ),
        ),
      )
      .limit(1);
    return {
      id: account.id,
      lastOnDomain: other ? null : { id: domain.id, domain: domain.domain },
    };
  },
});

const domainParams = z.object({
  sendingDomainId: flexibleToTypeIdSchema("sending_domain").openapi({
    description: "Sending domain ID. Accepts the TypeID or its UUID.",
    example: "sending_domain_01m8rzbm5kfqfrqfgx3pzdaprm",
  }),
});

const removeDomain = defineQuillsRoute({
  method: "delete",
  path: "/support/email-channel/domains/{sendingDomainId}",
  operationId: "deleteQuillsSendingDomain",
  summary: "Remove a sending domain",
  description: `Permanently deletes a sending domain and its DNS record list. Refused with 409 while a sending address that isn't removed uses it; removed addresses that still point at it are unlinked first. ${permission} Records a \`sending_domain.deleted\` event.`,
  action: "manage_settings",
  params: domainParams,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted sending domain.",
      example: "sending_domain_01m8rzbm5kfqfrqfgx3pzdaprm",
    }),
  }),
  responseDescription: "The removed domain",
  errors: {
    404: "Sending domain not found",
    409: "A sending address still uses this domain",
  },
  event: ({ params }) => ({
    type: "sending_domain.deleted",
    entityType: "sending_domain",
    entityId: params.sendingDomainId,
  }),
  handler: async ({ db, params }) => {
    const domain = await findDomain(db, params.sendingDomainId);
    const linked = eq(channelAccounts.sendingDomainId, domain.id);
    const [inUse] = await db
      .select({ id: channelAccounts.id })
      .from(channelAccounts)
      .where(and(linked, live))
      .limit(1);
    if (inUse)
      throw new HTTPException(409, {
        message: "A sending address still uses this domain",
      });
    // A removed address keeps its link, and the foreign key restricts the delete, so the link goes first.
    await db
      .update(channelAccounts)
      .set({ sendingDomainId: null })
      .where(and(linked, isNotNull(channelAccounts.deletedAt)));
    await db
      .delete(emailSendingDomains)
      .where(eq(emailSendingDomains.id, domain.id));
    return { id: domain.id };
  },
});

const restartChecks = defineQuillsRoute({
  method: "post",
  path: "/support/email-channel/domains/{sendingDomainId}/checks",
  operationId: "restartQuillsSendingDomainChecks",
  summary: "Ask for a sending domain's checks to run again",
  description: `Opens a new 72-hour automatic check window for the domain, from now, replacing any earlier one, and records the request. No DNS lookup runs in the request and the domain's status doesn't change. ${permission} Records a \`sending_domain.checks_restarted\` event.`,
  action: "manage_settings",
  params: domainParams,
  response: domainSchema,
  responseDescription: "The sending domain",
  errors: {
    404: "Sending domain not found",
    409: "Not returned by this route",
  },
  event: ({ params }) => ({
    type: "sending_domain.checks_restarted",
    entityType: "sending_domain",
    entityId: params.sendingDomainId,
  }),
  handler: async ({ db, params }) => {
    const domain = await findDomain(db, params.sendingDomainId);
    const [row] = await db
      .update(emailSendingDomains)
      .set({
        ...(domain.status === "failed"
          ? {
              status: "pending" as const,
              failureReason: null,
              failingSince: null,
            }
          : {}),
        autoCheckUntil: new Date(Date.now() + 72 * 3600000),
        updatedAt: new Date(),
      })
      .where(eq(emailSendingDomains.id, domain.id))
      .returning();
    return domainView(row!);
  },
});

const listEmailLog = defineQuillsRoute({
  method: "get",
  path: "/support/email-log",
  operationId: "listQuillsRecentEmailLog",
  summary: "List the latest 50 email log entries",
  description: `Lists the workspace's 50 most recent email log entries, newest first, across all product areas. There is no paging. Delivery errors and provider message IDs aren't returned. ${permission}`,
  action: "manage_settings",
  response: z.object({
    items: z
      .array(
        z
          .object({
            id: z.string().openapi({
              description: "Email log entry ID.",
              example: "emaillog_01m8rzbm5mfqfrqfkerjz0yf0w",
            }),
            direction: z.string().openapi({
              description: "Direction of the email, such as `outbound`.",
              example: "outbound",
            }),
            emailType: z.string().openapi({
              description:
                "Kind of email, named after its template, such as `ConversationReplyEmail` or `WeeklyDigestEmail`.",
              example: "ConversationReplyEmail",
            }),
            provider: z.string().nullable().openapi({
              description:
                "Mail provider that handled the email. Null when not recorded.",
              example: null,
            }),
            address: z.string().openapi({
              description:
                "Email address of the other party; for outbound email, the recipient.",
              example: "dana.lee@example.com",
            }),
            subject: z.string().nullable().openapi({
              description: "Subject line. Null when not recorded.",
              example: "Re: Can't sign in to my account",
            }),
            status: z.string().openapi({
              description:
                "Delivery outcome, such as `sent`, `skipped` (nothing was sent), `failed` or `uncertain`.",
              example: "sent",
            }),
            conversationId: z.string().nullable().openapi({
              description:
                "ID of the conversation the email belongs to. Null when none.",
              example: "conversation_01m8rzbm5kfqfrqfhr5vnf92pk",
            }),
            ticketId: z.string().nullable().openapi({
              description:
                "ID of the ticket the email belongs to. Null when none.",
              example: null,
            }),
            postId: z.string().nullable().openapi({
              description:
                "ID of the feedback post the email belongs to. Null when none.",
              example: null,
            }),
            createdAt: responseTimestamp.openapi({
              description: "Time the entry was logged, in ISO 8601 UTC.",
              example: "2026-12-16T09:26:53.000Z",
            }),
          })
          .openapi({ description: "An email log entry." }),
      )
      .openapi({
        description: "The 50 most recent email log entries, newest first.",
      }),
  }),
  responseDescription: "The latest email log entries",
  handler: async ({ db }) => ({
    items: await db
      .select({
        id: emailLog.id,
        direction: emailLog.direction,
        emailType: emailLog.emailType,
        provider: emailLog.provider,
        address: emailLog.address,
        subject: emailLog.subject,
        status: emailLog.status,
        conversationId: emailLog.conversationId,
        ticketId: emailLog.ticketId,
        postId: emailLog.postId,
        createdAt: emailLog.createdAt,
      })
      .from(emailLog)
      .orderBy(desc(emailLog.createdAt))
      .limit(50),
  }),
});

/** Teammate routes for email channel configuration. */
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getConfig)
  .openapi(...setForwarding)
  .openapi(...clearForwarding)
  .openapi(...setTrust)
  .openapi(...createDomain)
  .openapi(...addAddress)
  .openapi(...setSmtp)
  .openapi(...removeAddress)
  .openapi(...removeDomain)
  .openapi(...restartChecks)
  .openapi(...listEmailLog);
