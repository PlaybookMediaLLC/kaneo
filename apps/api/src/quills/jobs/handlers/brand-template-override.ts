import { and, eq } from "drizzle-orm";
import type { Database } from "../../../database/quills/client";
import { brands, emailTemplates } from "../../../database/quills/schema/brands";
import { renderBrandedEmailTemplate } from "../../framework/brand-mail";
import type { WorkspaceMailContext } from "./mail-sender";

function resolveBrandForTemplate(
  brand: typeof brands.$inferSelect | undefined,
  ctx: WorkspaceMailContext,
) {
  return {
    name: brand?.name ?? ctx.brandName ?? "Support",
    primaryColor: brand?.primaryColor ?? ctx.primaryColor,
    accentColor: brand?.accentColor ?? ctx.accentColor,
    logoUrl: ctx.logoUrl ?? null,
    footerText: brand?.footerText ?? ctx.footerText ?? null,
    hidePoweredBy: !ctx.showPoweredBy || Boolean(brand?.hidePoweredBy),
  };
}

/**
 * Checks whether a workspace brand has a saved custom email template for `templateKey` (#332).
 * When present, renders it through the exact same `renderBrandedEmailTemplate` renderer used
 * by preview and Send Test so outbound mail matches the editor preview byte-for-byte.
 */
export async function applyBrandEmailTemplate<
  T extends { subject: string; html: string; text: string },
>(args: {
  db: Database;
  ctx: WorkspaceMailContext;
  templateKey: string;
  variables: Record<string, string>;
  fallback: T;
  locale?: string;
}): Promise<T> {
  const { db, ctx, templateKey, variables, fallback, locale = "en" } = args;
  if (!ctx.brandId) return fallback;
  const [tpl] = await db
    .select()
    .from(emailTemplates)
    .where(
      and(
        eq(emailTemplates.brandId, ctx.brandId),
        eq(emailTemplates.templateKey, templateKey),
        eq(emailTemplates.locale, locale),
      ),
    )
    .limit(1);
  if (!tpl) return fallback;
  const [brand] = await db
    .select()
    .from(brands)
    .where(eq(brands.id, ctx.brandId))
    .limit(1);
  const rendered = renderBrandedEmailTemplate({
    brand: resolveBrandForTemplate(brand, ctx),
    subject: tpl.subject,
    mode: tpl.mode === "html" ? "html" : "blocks",
    blocks: Array.isArray(tpl.blocksJson) ? tpl.blocksJson : undefined,
    htmlBody: tpl.htmlBody ?? null,
    variables,
  });
  return {
    ...fallback,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  };
}
