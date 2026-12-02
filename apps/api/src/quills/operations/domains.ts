import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import {
  customDomains,
  verificationRecordName,
} from "../../database/quills/schema/custom-domains";
import { defineQuillsRoute } from "../framework/define-route";
import {
  clearWidgetHostCache,
  hasWorkspaceEntitlement,
  requireWorkspaceEntitlement,
} from "../framework/platform-reads";

import { MAX_DOMAIN_LENGTH, normalizeDomain } from "./normalize-domain";

// Custom domains for the portal and the help center. A domain serves only after the DNS check
// (jobs/handlers/domain-check.ts) finds its TXT record. The global unique index on `domain`
// keeps one domain in one workspace.

type Row = typeof customDomains.$inferSelect;

const domainOut = z.object({
  kind: z.enum(["portal", "help_center", "widget"]).openapi({
    description:
      "Which surface the domain serves: `portal`, `help_center` or `widget`",
    example: "help_center",
  }),
  domain: z.string().openapi({
    description: "The host name, lower case, without a trailing dot",
    example: "help.example.com",
  }),
  /** True once the TXT record was found. */
  active: z.boolean().openapi({
    description:
      "Whether the domain serves: true once a DNS check found the TXT record",
    example: false,
  }),
  verifiedAt: z.string().nullable().openapi({
    description:
      "When a DNS check last found the TXT record (ISO 8601). Null until then, and again after a check finds the record missing.",
    example: "2026-11-30T14:05:00.000Z",
  }),
  checkedAt: z.string().nullable().openapi({
    description:
      "When the last DNS check finished (ISO 8601). Null when the domain was never checked.",
    example: "2026-11-30T14:05:00.000Z",
  }),
  checkResult: z
    .enum(["verified", "missing", "unanswered"])
    .nullable()
    .openapi({
      description:
        "The last DNS check's outcome. `verified`: the TXT record holds the expected value. `missing`: the name or the value is absent, which deactivates the domain. `unanswered`: the lookup timed out or failed, which leaves `active` unchanged. Null when the domain was never checked.",
      example: "verified",
    }),
  record: z
    .object({
      type: z.literal("TXT").openapi({ description: "The DNS record type" }),
      name: z.string().openapi({
        description:
          "The record's host name: a fixed verification label followed by the domain",
      }),
      value: z.string().openapi({
        description:
          "The value the record must hold. Setting a new domain generates a new value.",
        example: "9f2c4e7a1b3d4c5e8f6a7b9c0d1e2f3a",
      }),
    })
    .openapi({
      description: "The DNS TXT record that proves control of the domain",
    }),
});

const present = (row: Row): z.input<typeof domainOut> => ({
  kind: row.kind,
  domain: row.domain,
  active: row.verifiedAt !== null,
  verifiedAt: row.verifiedAt?.toISOString() ?? null,
  checkedAt: row.checkedAt?.toISOString() ?? null,
  checkResult: row.checkResult ?? null,
  record: {
    type: "TXT",
    name: verificationRecordName(row.domain),
    value: row.verificationValue,
  },
});

/** The global unique index refused the domain: another workspace, or this workspace's other kind, holds it. */
const inUse = (error: unknown): never => {
  const failure = error as { code?: string; cause?: { code?: string } };
  if ((failure.cause?.code ?? failure.code) === "23505")
    throw new HTTPException(409, { message: "This domain is already in use" });
  throw error;
};

const entitlement = ({ workspaceId }: { workspaceId: string }) =>
  requireWorkspaceEntitlement(workspaceId);

const list = defineQuillsRoute({
  method: "get",
  path: "/operations/domains",
  operationId: "listQuillsCustomDomains",
  summary: "List the portal and help center custom domains",
  description:
    "Lists the workspace's custom domains, at most one per kind, ordered by kind. A domain serves only when `active` is true. `entitled` is false when the workspace's cloud plan is not active; it is always true when billing is off. Requires the `manage_settings` permission.",
  action: "manage_settings",
  load: ({ workspaceId }) => hasWorkspaceEntitlement(workspaceId),
  response: z.object({
    entitled: z.boolean().openapi({
      description:
        "Whether the workspace may set and verify custom domains. False when the workspace's cloud plan is not active; always true when billing is off.",
      example: true,
    }),
    domains: z.array(domainOut).openapi({
      description: "The custom domains, ordered by kind",
    }),
  }),
  responseDescription: "The custom domains",
  handler: async ({ db, loaded }) => ({
    entitled: loaded,
    domains: (
      await db.select().from(customDomains).orderBy(customDomains.kind)
    ).map(present),
  }),
});

function kindRoutes(
  kind: Row["kind"],
  title: string,
  segment: string,
  label: string,
) {
  const path = `/operations/domains/${segment}` as const;
  const set = defineQuillsRoute({
    method: "put",
    path,
    operationId: `setQuills${title}Domain`,
    summary: `Set the ${label} custom domain`,
    description: `Sets or replaces the ${label} custom domain. A new domain starts inactive with a new TXT value; add the returned record to DNS, then call the verify operation. Sending the current domain again changes nothing and records no event, so a retry is safe. Returns 402 when the workspace's cloud plan is not active. Requires the \`manage_settings\` permission. Records a \`custom_domain.set\` event when the domain changed.`,
    action: "manage_settings",
    body: z.object({
      domain: z
        .string()
        .min(1)
        .max(253)
        .refine(
          (value) => normalizeDomain(value) !== null,
          `Use a public host name of at most ${MAX_DOMAIN_LENGTH} characters, such as help.example.com`,
        )
        .openapi({
          description:
            "A public host name. It is stored in lower case (punycode) without a trailing dot. Ports, paths, IP addresses and reserved suffixes such as .test and .localhost are refused.",
          example: "help.example.com",
        }),
    }),
    load: entitlement,
    response: z.object({
      changed: z.boolean().openapi({
        description:
          "Whether the domain changed. False when the body named the current domain.",
        example: true,
      }),
      domain: domainOut.openapi({ description: `The ${label} custom domain` }),
    }),
    responseDescription: `The ${label} custom domain`,
    errors: {
      409: "Another workspace, or another custom domain kind of this workspace, already uses the domain",
    },
    event: (_input, result) =>
      result.changed && {
        type: "custom_domain.set",
        entityType: "custom_domain",
        entityId: result.domain.domain,
        payload: { kind },
      },
    handler: async ({ db, body }) => {
      const domain = normalizeDomain(body.domain)!;
      const [current] = await db
        .select()
        .from(customDomains)
        .where(eq(customDomains.kind, kind))
        .for("update");
      if (current?.domain === domain)
        return { changed: false, domain: present(current) };
      const values = {
        domain,
        verificationValue: crypto.randomUUID().replaceAll("-", ""),
        verifiedAt: null,
        checkedAt: null,
        checkResult: null,
      };
      const [row] = await db
        .insert(customDomains)
        .values({ kind, ...values })
        .onConflictDoUpdate({
          target: [customDomains.workspaceId, customDomains.kind],
          set: values,
        })
        .returning()
        .catch(inUse);
      if (kind === "widget") {
        if (current?.domain) clearWidgetHostCache(current.domain);
        clearWidgetHostCache(domain);
      }
      return { changed: true, domain: present(row!) };
    },
  });
  const remove = defineQuillsRoute({
    method: "delete",
    path,
    operationId: `removeQuills${title}Domain`,
    summary: `Remove the ${label} custom domain`,
    description: `Removes the ${label} custom domain. Always allowed, so a workspace without an active plan can still release its domain. Removing when no domain is set answers removed false. Requires the \`manage_settings\` permission. Records a \`custom_domain.removed\` event when a domain was removed.`,
    action: "manage_settings",
    response: z.object({
      removed: z.boolean().openapi({
        description: "Whether a domain was removed. False when none was set.",
        example: true,
      }),
      domain: z.string().nullable().openapi({
        description: "The removed host name. Null when none was set.",
        example: "help.example.com",
      }),
    }),
    responseDescription: "Whether a domain was removed",
    event: (_input, result) =>
      result.removed &&
      result.domain !== null && {
        type: "custom_domain.removed",
        entityType: "custom_domain",
        entityId: result.domain,
        payload: { kind },
      },
    handler: async ({ db }) => {
      const [row] = await db
        .delete(customDomains)
        .where(eq(customDomains.kind, kind))
        .returning({ domain: customDomains.domain });
      if (kind === "widget" && row?.domain) clearWidgetHostCache(row.domain);
      return { removed: Boolean(row), domain: row?.domain ?? null };
    },
  });
  const verify = defineQuillsRoute({
    method: "post",
    path: `${path}/verify`,
    operationId: `verifyQuills${title}Domain`,
    summary: `Check the ${label} custom domain's TXT record`,
    description: `Queues a DNS check of the stored ${label} domain's TXT record. A background job looks the record up and updates \`active\`, \`checkedAt\` and \`checkResult\`; list the domains to read the result. The response is the domain as stored before the check. Returns 402 when the workspace's cloud plan is not active. Requires the \`manage_settings\` permission. Records a \`custom_domain.verification_requested\` event, which starts the check.`,
    action: "manage_settings",
    load: entitlement,
    response: domainOut,
    responseDescription: "The domain as stored before the check",
    errors: { 404: `No ${label} custom domain is set` },
    event: (_input, result) => ({
      type: "custom_domain.verification_requested",
      entityType: "custom_domain",
      entityId: result.domain,
      payload: { kind },
    }),
    handler: async ({ db }) => {
      const [row] = await db
        .select()
        .from(customDomains)
        .where(eq(customDomains.kind, kind));
      if (!row) throw new HTTPException(404, { message: "No domain is set" });
      return present(row);
    },
  });
  return apiRouter<BaseVariables & { workspaceId: string }>()
    .openapi(...set)
    .openapi(...remove)
    .openapi(...verify);
}

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...list)
  .route("/", kindRoutes("portal", "Portal", "portal", "portal"))
  .route(
    "/",
    kindRoutes("help_center", "HelpCenter", "help-center", "help center"),
  )
  .route("/", kindRoutes("widget", "Widget", "widget", "widget"));
