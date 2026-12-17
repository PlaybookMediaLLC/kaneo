import { sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { settings } from "../../database/quills/schema/auth";
import {
  channelAccounts,
  emailSendingDomains,
} from "../../database/quills/schema/channel-accounts";
import { emailLog } from "../../database/quills/schema/email-log";
import { emailMailboxes } from "../../database/quills/schema/email-mailboxes";
import { parseBag } from "../feedback/settings-json";
import { emailDomainOf, normalizeEmailDomain } from "../framework/anti-spam";
import type { Database } from "../framework/define-route";

export function readBlockedDomains(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  return [
    ...new Set(
      values
        .slice(0, 500)
        .flatMap((value) =>
          typeof value === "string" ? (normalizeEmailDomain(value) ?? []) : [],
        ),
    ),
  ];
}

export function matchesEmailDomain(domain: string, blocks: readonly string[]) {
  return blocks.some(
    (block) => domain === block || domain.endsWith(`.${block}`),
  );
}

// Return only a boolean. A settings administrator must not receive private mailbox names.
async function coversSender(db: Database, domains: string[]) {
  if (!domains.length) return false;
  const [row] = await db
    .select({
      found: sql<boolean>`exists (
  select 1 from (
    select lower(${emailSendingDomains.domain}) as domain from ${emailSendingDomains}
    union all select lower(split_part(${emailMailboxes.emailAddress},'@',2)) from ${emailMailboxes}
      where ${emailMailboxes.accountKind} = 'shared' and ${emailMailboxes.status} <> 'disconnected'
    union all select lower(split_part(${channelAccounts.address},'@',2)) from ${channelAccounts}
      where ${channelAccounts.channel} = 'email' and ${channelAccounts.role} = 'sending'
  ) senders cross join jsonb_array_elements_text(${JSON.stringify(domains)}::jsonb) as blocked(name)
  where senders.domain = blocked.name
    or right(senders.domain, length(blocked.name)+1) = '.' || blocked.name
    or right(blocked.name, length(senders.domain)+1) = '.' || senders.domain
 )`,
    })
    .from(settings)
    .limit(1);
  return row?.found ?? false;
}

export async function updateDomains(
  db: Database,
  current: string[],
  patch: { blockedDomains?: string[]; blockDomain?: string },
) {
  if (patch.blockedDomains === undefined && !patch.blockDomain) return current;
  const domains = readBlockedDomains(
    patch.blockedDomains ?? [patch.blockDomain, ...current],
  );
  if (
    patch.blockDomain &&
    current.length >= 500 &&
    !current.includes(normalizeEmailDomain(patch.blockDomain)!)
  )
    throw new HTTPException(400, {
      message: "At most 500 domains can be blocked",
    });
  if (await coversSender(db, domains))
    throw new HTTPException(400, {
      message: "A sending domain cannot be blocked",
    });
  return domains;
}

export async function dropBlockedEmail(
  db: Database,
  address: string,
  provider: string,
) {
  const domain = emailDomainOf(address);
  if (!domain) return false;
  const [row] = await db
    .select({ config: settings.spamFilterConfig })
    .from(settings)
    .limit(1);
  const blocked = readBlockedDomains(
    parseBag(row?.config ?? null)?.blockedDomains,
  );
  if (
    !matchesEmailDomain(domain, blocked) ||
    (await coversSender(db, [domain]))
  )
    return false;
  await db.insert(emailLog).values({
    direction: "inbound",
    emailType: "InboundEmail",
    provider,
    address,
    status: "blocked",
    error: "blocked_domain",
  });
  return true;
}
