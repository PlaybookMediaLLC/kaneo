import { supportProducts } from "../../../database/quills/schema/support-products";
import { brands } from "../../../database/quills/schema/brands";
import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import type { SendingIdentity } from "@kaneo/email/quills";
import type { Database } from "../../../database/quills/client";
import { settings } from "../../../database/quills/schema/auth";
import {
  channelAccounts,
  emailSendingDomains,
} from "../../../database/quills/schema/channel-accounts";
import type { conversations } from "../../../database/quills/schema/conversation";
import { imageUrl, durableBrandingImageUrl } from "../../framework/files";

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

async function productMail(
  db: Database,
  productId: typeof conversations.$inferSelect.productId,
) {
  if (!productId) return;
  const [product] = await db
    .select({
      name: supportProducts.name,
      brand: brands.name,
      logo: brands.logoKey,
      address: brands.fromEmail,
    })
    .from(supportProducts)
    .leftJoin(brands, eq(brands.id, supportProducts.brandId))
    .where(eq(supportProducts.id, productId))
    .limit(1);
  if (!product) return;
  const domain = product.address?.split("@").at(-1)?.toLowerCase();
  const [verified] = domain
    ? await db
        .select({ domain: emailSendingDomains.domain })
        .from(emailSendingDomains)
        .where(
          and(
            eq(emailSendingDomains.domain, domain),
            eq(emailSendingDomains.status, "verified"),
            isNotNull(emailSendingDomains.verifiedAt),
          ),
        )
        .limit(1)
    : [];
  return {
    ...product,
    from: verified
      ? ownVerifiedAddress([
          { address: product.address, domain: verified.domain },
        ])
      : undefined,
  };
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
  > &
    Partial<Pick<typeof conversations.$inferSelect, "productId">>,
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

  const product = await productMail(db, conversation?.productId ?? null);
  const defaults = product ? [] : verifiedAccounts;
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
    ...defaults.filter((r) => r.module === module),
    ...defaults,
  ];

  const logoUrl = await productLogo(workspaceId, product?.logo, ws?.logoKey);

  return {
    from: product?.from ?? ownVerifiedAddress(candidates),
    showPoweredBy: ws?.showPoweredBy !== false,
    logoUrl,
    brandName:
      product?.brand ||
      product?.name ||
      ws?.headerDisplayName?.trim() ||
      ws?.name ||
      "",
  };
}

async function productLogo(
  workspaceId: string,
  logo: string | null | undefined,
  workspaceLogo: string | null | undefined,
) {
  const branded = logo ? await imageUrl(logo) : undefined;
  return (
    branded ??
    durableBrandingImageUrl(workspaceId, "logo", workspaceLogo) ??
    undefined
  );
}
