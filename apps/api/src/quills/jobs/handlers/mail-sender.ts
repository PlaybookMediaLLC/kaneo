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
  brandId?: typeof brands.$inferSelect.id;
  primaryColor?: string;
  accentColor?: string;
  footerText?: string;
}

type MailModule = "support" | "feedback" | "changelog";
type MailConversationRef = Pick<
  typeof conversations.$inferSelect,
  "channelAccountId" | "assignedTeamId"
> &
  Partial<Pick<typeof conversations.$inferSelect, "productId">>;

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
      brandId: brands.id,
      brand: brands.name,
      logo: brands.logoKey,
      address: brands.fromEmail,
      primaryColor: brands.primaryColor,
      accentColor: brands.accentColor,
      footerText: brands.footerText,
      hidePoweredBy: brands.hidePoweredBy,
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

async function defaultBrandRow(db: Database) {
  const [row] = await db
    .select({
      id: brands.id,
      name: brands.name,
      logoKey: brands.logoKey,
      primaryColor: brands.primaryColor,
      accentColor: brands.accentColor,
      footerText: brands.footerText,
      hidePoweredBy: brands.hidePoweredBy,
    })
    .from(brands)
    .where(eq(brands.isDefault, true))
    .limit(1);
  return row;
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

type VerifiedAccount = Awaited<
  ReturnType<typeof queryVerifiedSendingAccounts>
>[number];

function rankSenderCandidates(
  verifiedAccounts: VerifiedAccount[],
  module: MailModule,
  hasProduct: boolean,
  conversation?: MailConversationRef,
) {
  const defaults = hasProduct ? [] : verifiedAccounts;
  const byAccount = conversation?.channelAccountId
    ? verifiedAccounts.filter((r) => r.id === conversation.channelAccountId)
    : [];
  const byTeam = conversation?.assignedTeamId
    ? verifiedAccounts.filter(
        (r) =>
          r.module === "support" &&
          r.owningTeamId === conversation.assignedTeamId,
      )
    : [];
  return [
    ...byAccount,
    ...byTeam,
    ...defaults.filter((r) => r.module === module),
    ...defaults,
  ];
}

function firstDefined<T>(
  ...values: Array<T | null | undefined>
): T | undefined {
  return values.find((v): v is T => v !== null && v !== undefined);
}

function firstText(...values: Array<string | null | undefined>): string {
  return (
    values.map((v) => v?.trim()).find((v): v is string => Boolean(v)) ?? ""
  );
}

function resolveBrandDisplay(args: {
  product: Awaited<ReturnType<typeof productMail>>;
  defaultBrand: Awaited<ReturnType<typeof defaultBrandRow>>;
  ws:
    | {
        name: string;
        headerDisplayName: string | null;
        logoKey: string | null;
        showPoweredBy: boolean;
      }
    | undefined;
}) {
  const { product, defaultBrand, ws } = args;
  const hidePoweredBy =
    firstDefined(product?.hidePoweredBy, defaultBrand?.hidePoweredBy) ?? false;
  return {
    showPoweredBy: ws?.showPoweredBy !== false && !hidePoweredBy,
    brandId: firstDefined(product?.brandId, defaultBrand?.id),
    primaryColor: firstDefined(
      product?.primaryColor,
      defaultBrand?.primaryColor,
    ),
    accentColor: firstDefined(product?.accentColor, defaultBrand?.accentColor),
    footerText: firstDefined(product?.footerText, defaultBrand?.footerText),
    brandName: firstText(
      product?.brand,
      product?.name,
      defaultBrand?.name,
      ws?.headerDisplayName,
      ws?.name,
    ),
  };
}

/**
 * Resolve the verified custom sender identity for a workspace module (or undefined for default
 * platform EMAIL_FROM), plus white-label showPoweredBy, durable workspace logoUrl, and brand styling.
 */
export async function resolveWorkspaceMailContext(
  db: Database,
  workspaceId: string,
  module: MailModule,
  conversation?: MailConversationRef,
): Promise<WorkspaceMailContext> {
  const [ws] = await db
    .select({
      name: settings.name,
      headerDisplayName: settings.headerDisplayName,
      logoKey: settings.logoKey,
      showPoweredBy: settings.showPoweredBy,
    })
    .from(settings)
    .limit(1);
  const verifiedAccounts = await queryVerifiedSendingAccounts(db);
  const defaultBrand = await defaultBrandRow(db);
  const product = await productMail(db, conversation?.productId ?? null);
  const candidates = rankSenderCandidates(
    verifiedAccounts,
    module,
    Boolean(product),
    conversation,
  );
  const logoUrl = await productLogo(
    workspaceId,
    product?.logo ?? defaultBrand?.logoKey,
    ws?.logoKey,
  );
  return {
    from: product?.from ?? ownVerifiedAddress(candidates),
    logoUrl,
    ...resolveBrandDisplay({ product, defaultBrand, ws }),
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
