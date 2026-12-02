import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import type { SendingIdentity } from "@kaneo/email/quills";
import type { Database } from "../../../database/quills/client";
import { settings } from "../../../database/quills/schema/auth";
import {
  channelAccounts,
  emailSendingDomains,
} from "../../../database/quills/schema/channel-accounts";
import type { conversations } from "../../../database/quills/schema/conversation";
import { durableBrandingImageUrl } from "../../framework/files";

export interface WorkspaceMailContext {
  from?: SendingIdentity;
  showPoweredBy: boolean;
  logoUrl?: string;
  brandName: string;
}

type MailModule = "support" | "feedback" | "changelog";

function ownVerifiedAddress(
  rows: Array<{ address: string | null; domain: string }>,
): SendingIdentity | undefined {
  const own = rows.find(
    (row) =>
      row.address &&
      row.address.slice(row.address.lastIndexOf("@") + 1).toLowerCase() ===
        row.domain.toLowerCase(),
  );
  return own?.address ? (own.address as SendingIdentity) : undefined;
}

async function queryVerifiedSendingAccounts(db: Database) {
  return db
    .select({
      id: channelAccounts.id,
      owningTeamId: channelAccounts.owningTeamId,
      module: channelAccounts.module,
      address: channelAccounts.address,
      domain: emailSendingDomains.domain,
    })
    .from(channelAccounts)
    .innerJoin(
      emailSendingDomains,
      eq(emailSendingDomains.id, channelAccounts.sendingDomainId),
    )
    .where(
      and(
        eq(channelAccounts.role, "sending"),
        isNull(channelAccounts.deletedAt),
        eq(emailSendingDomains.status, "verified"),
        isNotNull(emailSendingDomains.verifiedAt),
      ),
    )
    .orderBy(desc(emailSendingDomains.verifiedAt))
    .limit(20);
}

/**
 * Resolve the verified custom sender identity for a workspace module (or undefined for default
 * platform EMAIL_FROM), plus white-label showPoweredBy and durable workspace logoUrl.
 */
export async function resolveWorkspaceMailContext(
  db: Database,
  workspaceId: string,
  module: MailModule,
  conversation?: Pick<
    typeof conversations.$inferSelect,
    "channelAccountId" | "assignedTeamId"
  >,
): Promise<WorkspaceMailContext> {
  const [[ws], verifiedAccounts] = await Promise.all([
    db
      .select({
        name: settings.name,
        headerDisplayName: settings.headerDisplayName,
        logoKey: settings.logoKey,
        showPoweredBy: settings.showPoweredBy,
      })
      .from(settings)
      .limit(1),
    queryVerifiedSendingAccounts(db),
  ]);

  const candidates = [
    ...(conversation?.channelAccountId
      ? verifiedAccounts.filter((r) => r.id === conversation.channelAccountId)
      : []),
    ...(conversation?.assignedTeamId
      ? verifiedAccounts.filter(
          (r) =>
            r.module === "support" &&
            r.owningTeamId === conversation.assignedTeamId,
        )
      : []),
    ...verifiedAccounts.filter((r) => r.module === module),
    ...verifiedAccounts,
  ];

  const logoUrl =
    durableBrandingImageUrl(workspaceId, "logo", ws?.logoKey, {
      absolute: true,
    }) ?? undefined;

  return {
    from: ownVerifiedAddress(candidates),
    showPoweredBy: ws?.showPoweredBy !== false,
    logoUrl,
    brandName: ws?.headerDisplayName?.trim() || ws?.name || "",
  };
}
