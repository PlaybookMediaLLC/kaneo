import { and, asc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import {
  brands,
  emailTemplates,
  type EmailTemplateBlock,
} from "../../database/quills/schema/brands";
import { emailSendingDomains } from "../../database/quills/schema/channel-accounts";
import { files } from "../../database/quills/schema/files";
import { rateBucket } from "../../database/quills/schema/kv";
import {
  renderBrandedEmailTemplate,
  sendBrandedTestEmail,
} from "../framework/brand-mail";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { imageUrl } from "../framework/files";
import { requireWorkspaceEntitlement } from "../framework/platform-reads";

// Multi-brand settings and visual email template editor (#332).

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
const MAX_BRANDS = 20;

async function assertOwnedLogoKey(
  db: Database,
  workspaceId: string,
  key: string | null | undefined,
) {
  if (!key) return;
  const trimmed = key.trim();
  if (trimmed.includes("..")) {
    throw new HTTPException(400, { message: "Invalid logo storage key" });
  }
  const [owned] = await db
    .select({ id: files.id })
    .from(files)
    .where(and(eq(files.storageKey, trimmed), isNull(files.deletedAt)))
    .limit(1);
  if (owned) return;
  if (trimmed.startsWith(`quills/${workspaceId}/`)) return;
  throw new HTTPException(400, {
    message: "Logo key must belong to this workspace",
  });
}

async function assertVerifiedFromEmail(
  db: Database,
  fromEmail: string | null | undefined,
) {
  if (!fromEmail) return;
  const domain = fromEmail.trim().toLowerCase().split("@")[1];
  if (!domain) {
    throw new HTTPException(400, { message: "Invalid sender email" });
  }
  const [verified] = await db
    .select({ id: emailSendingDomains.id })
    .from(emailSendingDomains)
    .where(
      and(
        eq(emailSendingDomains.domain, domain),
        eq(emailSendingDomains.status, "verified"),
        isNotNull(emailSendingDomains.verifiedAt),
      ),
    )
    .limit(1);
  if (!verified) {
    throw new HTTPException(400, {
      message: "Sender email domain must be verified before use on a brand",
    });
  }
}

const brandParams = z.object({
  brandId: flexibleToTypeIdSchema("brand").openapi({
    description: "The brand's ID",
    example: "brand_01m8rxxee8esga9vdmcy42kw02",
  }),
});

const placeholders =
  "{{key}} placeholders are replaced with the matching variable, HTML-escaped; an unknown key becomes empty.";
const blockSchema = z.object({
  id: z.string().min(1).max(64).openapi({
    description: "A client-chosen ID of the block, unique in the template",
    example: "intro",
  }),
  type: z.enum(["header", "text", "button", "divider", "footer"]).openapi({
    description:
      "The block kind. header: a heading under the brand logo (content defaults to the brand name). text: a paragraph; line breaks are kept. button: a link button in the primary color. divider: a horizontal rule. footer: small print.",
    example: "text",
  }),
  content: z
    .string()
    .max(5000)
    .optional()
    .openapi({
      description: `The text of a header, text or footer block. ${placeholders}`,
      example: "Hi {{name}}, we replied to your request.",
    }),
  label: z
    .string()
    .max(120)
    .optional()
    .openapi({
      description: `The label of a button block. Absent: Open. ${placeholders}`,
      example: "View the reply",
    }),
  url: z.string().max(2048).optional().openapi({
    description:
      "The link of a button block. Placeholders are replaced first; a link that is not http, https or mailto renders as #.",
    example: "https://help.example.com/requests/{{ticketNumber}}",
  }),
  align: z.enum(["left", "center", "right"]).optional().openapi({
    description: "The block's alignment. Absent: left. Dividers ignore it.",
    example: "left",
  }),
});

const brandDoc = {
  name: "The brand's display name. Branded emails use it as the default heading and the logo's alt text, and as the sender name when fromName is null.",
  slug: "The brand's URL-safe identifier: lowercase letters, digits and hyphens, unique in the workspace",
  primaryColor: "The #rrggbb color of buttons in branded emails",
  accentColor: "The #rrggbb color of headings in branded emails",
  logoKey:
    "The storage key of the logo, an image uploaded to this workspace. Null: no logo.",
  darkLogoKey:
    "The storage key of the logo for dark mode, an image uploaded to this workspace. Null: the light logo only.",
  fromName: "The sender name of the brand's emails. Null: the brand name.",
  fromEmail:
    "The sender address of the brand's emails; its domain must be a verified sending domain. Null: the instance's default sender.",
  replyTo: "The Reply-To address of the brand's emails. Null: none.",
  footerText: "Text in the footer of the brand's emails. Null: none.",
  hidePoweredBy:
    'Whether the brand\'s emails leave out the "Powered by" footer line',
};

const brandOut = z
  .object({
    id: z.string().openapi({
      description: "The brand's ID",
      example: "brand_01m8rxxee8esga9vdmcy42kw02",
    }),
    name: z
      .string()
      .openapi({ description: brandDoc.name, example: "Acme Support" }),
    slug: z
      .string()
      .openapi({ description: brandDoc.slug, example: "acme-support" }),
    isDefault: z.boolean().openapi({
      description:
        "Whether this is the workspace's default brand. At most one brand is the default.",
      example: true,
    }),
    primaryColor: z
      .string()
      .openapi({ description: brandDoc.primaryColor, example: "#4f46e5" }),
    accentColor: z
      .string()
      .openapi({ description: brandDoc.accentColor, example: "#111827" }),
    logoKey: z.string().nullable().openapi({
      description: brandDoc.logoKey,
    }),
    darkLogoKey: z
      .string()
      .nullable()
      .openapi({ description: brandDoc.darkLogoKey, example: null }),
    fromName: z
      .string()
      .nullable()
      .openapi({ description: brandDoc.fromName, example: "Acme Support" }),
    fromEmail: z.string().nullable().openapi({
      description: brandDoc.fromEmail,
      example: "support@example.com",
    }),
    replyTo: z.string().nullable().openapi({
      description: brandDoc.replyTo,
      example: "help@example.com",
    }),
    footerText: z.string().nullable().openapi({
      description: brandDoc.footerText,
      example: "Acme Inc., 1 Example Street, Springfield",
    }),
    hidePoweredBy: z
      .boolean()
      .openapi({ description: brandDoc.hidePoweredBy, example: false }),
    createdAt: z.string().openapi({
      description: "When the brand was created (ISO 8601)",
      example: "2026-11-30T14:05:00.000Z",
    }),
    updatedAt: z.string().openapi({
      description: "When the brand last changed (ISO 8601)",
      example: "2026-11-30T14:05:00.000Z",
    }),
  })
  .openapi("QuillsBrand", {
    description: "A brand: colors, logos and sender identity for branded email",
  });

const templateKeyDoc =
  "The template's key: lowercase letters, digits, dots, underscores and hyphens. One template exists per brand, key and locale.";
const subjectDoc = `The subject line. ${placeholders}`;
const modeDoc =
  "blocks: the email is built from blocksJson. html: the email body is htmlBody, cleaned against an allowlist of tags and attributes.";
const htmlBodyDoc = `The HTML body in html mode. ${placeholders} Null when none is set.`;

const templateOut = z
  .object({
    id: z.string().openapi({
      description: "The template's ID",
      example: "email_template_01m8rxxee8esga9vdwhjg6dy5h",
    }),
    brandId: z.string().openapi({
      description: "The brand the template belongs to",
      example: "brand_01m8rxxee8esga9vdmcy42kw02",
    }),
    templateKey: z
      .string()
      .openapi({ description: templateKeyDoc, example: "ticket.reply" }),
    locale: z.string().openapi({
      description: "The template's language tag",
      example: "en",
    }),
    subject: z.string().openapi({
      description: subjectDoc,
      example: "We replied to your request",
    }),
    mode: z
      .enum(["blocks", "html"])
      .openapi({ description: modeDoc, example: "blocks" }),
    blocksJson: z.array(blockSchema).openapi({
      description: "The blocks of a blocks-mode template, in order",
    }),
    htmlBody: z
      .string()
      .nullable()
      .openapi({ description: htmlBodyDoc, example: null }),
    updatedAt: z.string().openapi({
      description: "When the template last changed (ISO 8601)",
      example: "2026-11-30T14:05:00.000Z",
    }),
  })
  .openapi("QuillsEmailTemplate", {
    description: "A brand's email template",
  });

const presentBrand = (row: typeof brands.$inferSelect) => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  isDefault: row.isDefault,
  primaryColor: row.primaryColor,
  accentColor: row.accentColor,
  logoKey: row.logoKey,
  darkLogoKey: row.darkLogoKey,
  fromName: row.fromName,
  fromEmail: row.fromEmail,
  replyTo: row.replyTo,
  footerText: row.footerText,
  hidePoweredBy: row.hidePoweredBy,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const presentTemplate = (row: typeof emailTemplates.$inferSelect) => ({
  id: row.id,
  brandId: row.brandId,
  templateKey: row.templateKey,
  locale: row.locale,
  subject: row.subject,
  mode: row.mode,
  blocksJson: (row.blocksJson ?? []) as EmailTemplateBlock[],
  htmlBody: row.htmlBody,
  updatedAt: row.updatedAt.toISOString(),
});

const errors = {
  403: "The caller lacks the permission, or the API key lacks the scope",
  404: "No brand of this workspace has the given ID",
};

const listBrands = defineQuillsRoute({
  method: "get",
  path: "/settings/brands",
  operationId: "listQuillsBrands",
  summary: "List the workspace's email brands",
  description:
    "Lists the brands that branded emails can use, oldest first, at most 20. Requires the `read` permission.",
  action: "read",
  response: z.object({
    brands: z
      .array(brandOut)
      .openapi({ description: "The brands, oldest first" }),
  }),
  responseDescription: "Workspace brands",
  handler: async ({ db }) => ({
    brands: (
      await db
        .select()
        .from(brands)
        .orderBy(asc(brands.createdAt))
        .limit(MAX_BRANDS)
    ).map(presentBrand),
  }),
});

const createBrand = defineQuillsRoute({
  method: "post",
  path: "/settings/brands",
  operationId: "createQuillsBrand",
  summary: "Create an email brand",
  description:
    "Creates a brand with its own colors, logos and sender for branded emails. A workspace has at most 20 brands. The first brand is always the default; a new default brand takes the default from the others. The logo keys must name images uploaded to this workspace, and the domain of fromEmail must be a verified sending domain (400 otherwise). Requires the `manage_settings` permission. Records a `brand.created` event.",
  action: "manage_settings",
  body: z.object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .openapi({ description: brandDoc.name, example: "Acme Support" }),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(SLUG, "Invalid brand slug")
      .openapi({
        description: `${brandDoc.slug}. Lowercased before it is checked.`,
        example: "acme-support",
      }),
    isDefault: z.boolean().default(false).openapi({
      description:
        "Whether the brand becomes the workspace's default, taking the default from the others",
      example: false,
    }),
    primaryColor: z
      .string()
      .regex(HEX_COLOR)
      .default("#4f46e5")
      .openapi({ description: brandDoc.primaryColor, example: "#4f46e5" }),
    accentColor: z
      .string()
      .regex(HEX_COLOR)
      .default("#111827")
      .openapi({ description: brandDoc.accentColor, example: "#111827" }),
    logoKey: z.string().max(500).nullable().optional().openapi({
      description: brandDoc.logoKey,
    }),
    darkLogoKey: z
      .string()
      .max(500)
      .nullable()
      .optional()
      .openapi({ description: brandDoc.darkLogoKey, example: null }),
    fromName: z
      .string()
      .trim()
      .max(120)
      .nullable()
      .optional()
      .openapi({ description: brandDoc.fromName, example: "Acme Support" }),
    fromEmail: z.email().max(320).nullable().optional().openapi({
      description: brandDoc.fromEmail,
      example: "support@example.com",
    }),
    replyTo: z
      .email()
      .max(320)
      .nullable()
      .optional()
      .openapi({ description: brandDoc.replyTo, example: "help@example.com" }),
    footerText: z.string().trim().max(500).nullable().optional().openapi({
      description: brandDoc.footerText,
      example: "Acme Inc., 1 Example Street, Springfield",
    }),
    hidePoweredBy: z
      .boolean()
      .default(false)
      .openapi({ description: brandDoc.hidePoweredBy, example: false }),
  }),
  response: z.object({
    brand: brandOut.openapi({ description: "The created brand" }),
  }),
  responseDescription: "The created brand",
  errors: {
    ...errors,
    409: "Another brand has this slug, the workspace has 20 brands, or another default brand was saved at the same time",
  },
  load: async ({ body, workspaceId }) => {
    if (body.hidePoweredBy) await requireWorkspaceEntitlement(workspaceId);
  },
  event: (_input, result) => ({
    type: "brand.created",
    entityType: "brand",
    entityId: result.brand.id,
  }),
  handler: async ({ db, workspaceId, body }) => {
    await assertOwnedLogoKey(db, workspaceId, body.logoKey);
    await assertOwnedLogoKey(db, workspaceId, body.darkLogoKey);
    await assertVerifiedFromEmail(db, body.fromEmail);
    const existing = await db.select({ id: brands.id }).from(brands);
    if (existing.length >= MAX_BRANDS) {
      throw new HTTPException(409, {
        message: `A workspace can have at most ${MAX_BRANDS} brands`,
      });
    }
    if (body.isDefault) {
      await db.update(brands).set({ isDefault: false });
    }
    const [row] = await db
      .insert(brands)
      .values({
        name: body.name,
        slug: body.slug,
        isDefault: body.isDefault || existing.length === 0,
        primaryColor: body.primaryColor,
        accentColor: body.accentColor,
        logoKey: body.logoKey ?? null,
        darkLogoKey: body.darkLogoKey ?? null,
        fromName: body.fromName ?? null,
        fromEmail: body.fromEmail ?? null,
        replyTo: body.replyTo ?? null,
        footerText: body.footerText ?? null,
        hidePoweredBy: body.hidePoweredBy,
      })
      .returning()
      .catch((err) => {
        const pgErr = err as {
          code?: string;
          constraint?: string;
          cause?: { code?: string; constraint?: string };
        };
        if ((pgErr.cause?.code ?? pgErr.code) === "23505") {
          const constraint = pgErr.cause?.constraint ?? pgErr.constraint;
          throw new HTTPException(409, {
            message:
              constraint === "brands_workspace_default_idx"
                ? "Another default brand was saved concurrently. Please retry."
                : "Brand slug already exists",
          });
        }
        throw err;
      });
    return { brand: presentBrand(row!) };
  },
});

const updateBrand = defineQuillsRoute({
  method: "patch",
  path: "/settings/brands/{brandId}",
  operationId: "updateQuillsBrand",
  summary: "Update an email brand",
  description:
    "Changes only the fields that the body sends; send at least one. The slug cannot change. isDefault true takes the default from the other brands. The logo keys must name images uploaded to this workspace, and the domain of fromEmail must be a verified sending domain (400 otherwise). Requires the `manage_settings` permission. Records a `brand.updated` event.",
  action: "manage_settings",
  params: brandParams,
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(1)
        .max(120)
        .optional()
        .openapi({ description: brandDoc.name, example: "Acme Support" }),
      isDefault: z.boolean().optional().openapi({
        description:
          "true makes the brand the workspace's default, taking the default from the others",
        example: true,
      }),
      primaryColor: z
        .string()
        .regex(HEX_COLOR)
        .optional()
        .openapi({ description: brandDoc.primaryColor, example: "#4f46e5" }),
      accentColor: z
        .string()
        .regex(HEX_COLOR)
        .optional()
        .openapi({ description: brandDoc.accentColor, example: "#111827" }),
      logoKey: z
        .string()
        .max(500)
        .nullable()
        .optional()
        .openapi({
          description: `${brandDoc.logoKey} Send null to remove it.`,
        }),
      darkLogoKey: z
        .string()
        .max(500)
        .nullable()
        .optional()
        .openapi({
          description: `${brandDoc.darkLogoKey} Send null to remove it.`,
          example: null,
        }),
      fromName: z
        .string()
        .trim()
        .max(120)
        .nullable()
        .optional()
        .openapi({ description: brandDoc.fromName, example: "Acme Support" }),
      fromEmail: z.email().max(320).nullable().optional().openapi({
        description: brandDoc.fromEmail,
        example: "support@example.com",
      }),
      replyTo: z.email().max(320).nullable().optional().openapi({
        description: brandDoc.replyTo,
        example: "help@example.com",
      }),
      footerText: z.string().trim().max(500).nullable().optional().openapi({
        description: brandDoc.footerText,
        example: "Acme Inc., 1 Example Street, Springfield",
      }),
      hidePoweredBy: z
        .boolean()
        .optional()
        .openapi({ description: brandDoc.hidePoweredBy, example: false }),
    })
    .refine((v) => Object.keys(v).length > 0, "Nothing to update"),
  response: z.object({
    brand: brandOut.openapi({ description: "The updated brand" }),
  }),
  responseDescription: "The updated brand",
  errors,
  load: async ({ body, workspaceId }) => {
    if (body.hidePoweredBy) await requireWorkspaceEntitlement(workspaceId);
  },
  event: ({ params }) => ({
    type: "brand.updated",
    entityType: "brand",
    entityId: params.brandId,
  }),
  handler: async ({ db, workspaceId, params, body }) => {
    await assertOwnedLogoKey(db, workspaceId, body.logoKey);
    await assertOwnedLogoKey(db, workspaceId, body.darkLogoKey);
    await assertVerifiedFromEmail(db, body.fromEmail);
    if (body.isDefault) {
      await db.update(brands).set({ isDefault: false });
    }
    const [row] = await db
      .update(brands)
      .set({
        ...(body.name !== undefined && { name: body.name }),
        ...(body.isDefault !== undefined && { isDefault: body.isDefault }),
        ...(body.primaryColor !== undefined && {
          primaryColor: body.primaryColor,
        }),
        ...(body.accentColor !== undefined && {
          accentColor: body.accentColor,
        }),
        ...(body.logoKey !== undefined && { logoKey: body.logoKey }),
        ...(body.darkLogoKey !== undefined && {
          darkLogoKey: body.darkLogoKey,
        }),
        ...(body.fromName !== undefined && { fromName: body.fromName }),
        ...(body.fromEmail !== undefined && { fromEmail: body.fromEmail }),
        ...(body.replyTo !== undefined && { replyTo: body.replyTo }),
        ...(body.footerText !== undefined && { footerText: body.footerText }),
        ...(body.hidePoweredBy !== undefined && {
          hidePoweredBy: body.hidePoweredBy,
        }),
        updatedAt: new Date(),
      })
      .where(eq(brands.id, params.brandId))
      .returning();
    if (!row) throw new HTTPException(404, { message: "Brand not found" });
    return { brand: presentBrand(row) };
  },
});

const deleteBrand = defineQuillsRoute({
  method: "delete",
  path: "/settings/brands/{brandId}",
  operationId: "deleteQuillsBrand",
  summary: "Delete an email brand",
  description:
    "Deletes the brand. Requires the `manage_settings` permission. Records a `brand.deleted` event.",
  action: "manage_settings",
  params: brandParams,
  response: z.object({
    deleted: z.boolean().openapi({
      description: "Always true: the brand was deleted",
      example: true,
    }),
  }),
  responseDescription: "Brand deleted",
  errors,
  event: ({ params }) => ({
    type: "brand.deleted",
    entityType: "brand",
    entityId: params.brandId,
  }),
  handler: async ({ db, params }) => {
    const rows = await db
      .delete(brands)
      .where(eq(brands.id, params.brandId))
      .returning({ id: brands.id });
    if (!rows.length)
      throw new HTTPException(404, { message: "Brand not found" });
    return { deleted: true };
  },
});

const listTemplates = defineQuillsRoute({
  method: "get",
  path: "/settings/brands/{brandId}/email-templates",
  operationId: "listQuillsEmailTemplates",
  summary: "List a brand's email templates",
  description:
    "Lists the brand's email templates, ordered by template key, then locale. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: brandParams,
  response: z.object({
    templates: z.array(templateOut).openapi({
      description: "The brand's templates, by template key, then locale",
    }),
  }),
  responseDescription: "Brand email templates",
  errors,
  handler: async ({ db, params }) => {
    const [brand] = await db
      .select({ id: brands.id })
      .from(brands)
      .where(eq(brands.id, params.brandId));
    if (!brand) throw new HTTPException(404, { message: "Brand not found" });
    const rows = await db
      .select()
      .from(emailTemplates)
      .where(eq(emailTemplates.brandId, params.brandId))
      .orderBy(asc(emailTemplates.templateKey), asc(emailTemplates.locale));
    return { templates: rows.map(presentTemplate) };
  },
});

const upsertTemplate = defineQuillsRoute({
  method: "put",
  path: "/settings/brands/{brandId}/email-templates/{templateKey}",
  operationId: "upsertQuillsEmailTemplate",
  summary: "Create or replace a brand's email template",
  description:
    "Saves the template for the brand, key and locale: creates it, or replaces the subject, mode, blocks and HTML of the existing one. Idempotent. Requires the `manage_settings` permission. Records an `email_template.updated` event.",
  action: "manage_settings",
  params: brandParams.extend({
    templateKey: z
      .string()
      .min(1)
      .max(80)
      .regex(/^[a-z0-9._-]+$/)
      .openapi({ description: templateKeyDoc, example: "ticket.reply" }),
  }),
  body: z.object({
    locale: z.string().min(2).max(16).default("en").openapi({
      description: "The template's language tag",
      example: "en",
    }),
    subject: z.string().trim().min(1).max(500).openapi({
      description: subjectDoc,
      example: "We replied to your request",
    }),
    mode: z
      .enum(["blocks", "html"])
      .default("blocks")
      .openapi({ description: modeDoc, example: "blocks" }),
    blocksJson: z.array(blockSchema).max(40).default([]).openapi({
      description: "The blocks of a blocks-mode template, in order",
    }),
    htmlBody: z
      .string()
      .max(100_000)
      .nullable()
      .optional()
      .openapi({
        description: `The HTML body in html mode. ${placeholders} Absent or null: none.`,
        example: "<p>Hi {{name}},</p><p>We replied to your request.</p>",
      }),
  }),
  response: z.object({
    template: templateOut.openapi({ description: "The saved template" }),
  }),
  responseDescription: "The saved email template",
  errors,
  event: (_input, result) => ({
    type: "email_template.updated",
    entityType: "email_template",
    entityId: result.template.id,
  }),
  handler: async ({ db, params, body }) => {
    const [brand] = await db
      .select({ id: brands.id })
      .from(brands)
      .where(eq(brands.id, params.brandId));
    if (!brand) throw new HTTPException(404, { message: "Brand not found" });
    const now = new Date();
    const [row] = await db
      .insert(emailTemplates)
      .values({
        brandId: params.brandId,
        templateKey: params.templateKey,
        locale: body.locale,
        subject: body.subject,
        mode: body.mode,
        blocksJson: body.blocksJson,
        htmlBody: body.htmlBody ?? null,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [
          emailTemplates.workspaceId,
          emailTemplates.brandId,
          emailTemplates.templateKey,
          emailTemplates.locale,
        ],
        set: {
          subject: body.subject,
          mode: body.mode,
          blocksJson: body.blocksJson,
          htmlBody: body.htmlBody ?? null,
          updatedAt: now,
        },
      })
      .returning();
    return { template: presentTemplate(row!) };
  },
});

const renderInputSchema = z.object({
  brandId: flexibleToTypeIdSchema("brand").optional().openapi({
    description:
      "A stored brand to render with. When set, `brand` is ignored, and a test email also uses the brand's sender.",
    example: "brand_01m8rxxee8esga9vdmcy42kw02",
  }),
  brand: z
    .object({
      name: z
        .string()
        .min(1)
        .max(120)
        .openapi({ description: "The brand name", example: "Acme Support" }),
      primaryColor: z
        .string()
        .regex(HEX_COLOR)
        .optional()
        .openapi({
          description: `${brandDoc.primaryColor}. Absent: #4f46e5.`,
          example: "#4f46e5",
        }),
      accentColor: z
        .string()
        .regex(HEX_COLOR)
        .optional()
        .openapi({
          description: `${brandDoc.accentColor}. Absent: #111827.`,
          example: "#111827",
        }),
      logoUrl: z.string().max(2048).nullable().optional().openapi({
        description:
          "An http(s) URL of the logo. Other URLs are left out of the email.",
        example: "https://cdn.example.com/logo.png",
      }),
      darkLogoUrl: z.string().max(2048).nullable().optional().openapi({
        description:
          "An http(s) URL of the logo for dark mode. Other URLs are left out of the email.",
        example: null,
      }),
      footerText: z.string().max(500).nullable().optional().openapi({
        description: "Text in the email footer",
        example: "Acme Inc., 1 Example Street, Springfield",
      }),
      hidePoweredBy: z.boolean().optional().openapi({
        description:
          'Whether the email leaves out the "Powered by" footer line',
        example: false,
      }),
    })
    .optional()
    .openapi({
      description:
        "An unsaved brand style to render with when brandId is absent. Without both, the brand name is Support and the default colors apply.",
    }),
  subject: z.string().trim().min(1).max(500).openapi({
    description: subjectDoc,
    example: "We replied to your request",
  }),
  mode: z
    .enum(["blocks", "html"])
    .default("blocks")
    .openapi({ description: modeDoc, example: "blocks" }),
  blocksJson: z.array(blockSchema).max(40).default([]).openapi({
    description: "The blocks to render in blocks mode, in order",
  }),
  htmlBody: z
    .string()
    .max(100_000)
    .nullable()
    .optional()
    .openapi({
      description: `The HTML body to render in html mode. ${placeholders}`,
      example: "<p>Hi {{name}},</p><p>We replied to your request.</p>",
    }),
  variables: z
    .record(z.string().min(1).max(100), z.string().max(1000))
    .refine(
      (value) => Object.keys(value).length <= 100,
      "At most 100 template variables",
    )
    .default({})
    .openapi({
      description:
        "The values of the {{key}} placeholders, by key. At most 100 entries.",
      example: { name: "Jane", ticketNumber: "1042" },
    }),
});

const previewTemplate = defineQuillsRoute({
  method: "post",
  path: "/settings/email-templates/preview",
  operationId: "previewQuillsEmailTemplate",
  summary: "Preview a branded email",
  description:
    "Renders a subject and body with a brand's style and returns the result; nothing is saved or sent. It uses the same renderer as branded emails, so the preview HTML matches what POST /settings/email-templates/send-test sends. Requires the `manage_settings` permission.",
  action: "manage_settings",
  body: renderInputSchema,
  response: z.object({
    subject: z.string().openapi({
      description:
        "The rendered subject: placeholders replaced, line breaks removed, at most 500 characters",
      example: "We replied to your request",
    }),
    html: z.string().openapi({
      description: "The complete HTML document of the email",
      example: "<!doctype html><html>…</html>",
    }),
    text: z.string().openapi({
      description: "The plain-text version of the email",
      example: "Hi Jane, we replied to your request.",
    }),
  }),
  responseDescription: "Rendered email subject, HTML, and plain text",
  errors,
  load: async ({ body, workspaceId }) => {
    if (body.brand?.hidePoweredBy)
      await requireWorkspaceEntitlement(workspaceId);
  },
  event: { none: "Read-only template preview; writes nothing." },
  handler: async ({ db, body }) => {
    let brandStyle = body.brand ?? { name: "Support" };
    if (body.brandId) {
      const [row] = await db
        .select()
        .from(brands)
        .where(eq(brands.id, body.brandId));
      if (!row) throw new HTTPException(404, { message: "Brand not found" });
      brandStyle = {
        name: row.name,
        primaryColor: row.primaryColor,
        accentColor: row.accentColor,
        logoUrl: row.logoKey ? await imageUrl(row.logoKey) : null,
        darkLogoUrl: row.darkLogoKey ? await imageUrl(row.darkLogoKey) : null,
        footerText: row.footerText,
        hidePoweredBy: row.hidePoweredBy,
      };
    }
    return renderBrandedEmailTemplate({
      brand: brandStyle,
      subject: body.subject,
      mode: body.mode,
      blocks: body.blocksJson,
      htmlBody: body.htmlBody,
      variables: body.variables,
    });
  },
});

const sendTestEmail = defineQuillsRoute({
  method: "post",
  path: "/settings/email-templates/send-test",
  operationId: "sendQuillsTestEmail",
  summary: "Send a branded test email",
  description:
    "Renders the email as the preview route does and sends it to one address, from the brand's sender (fromEmail, fromName, replyTo) when brandId is set, else from the instance's default sender. Limited to 10 sends per hour per workspace. Without a configured email provider nothing is sent and sent is false. Requires the `manage_settings` permission.",
  action: "manage_settings",
  body: renderInputSchema.extend({
    to: z.email().max(320).openapi({
      description: "The address that receives the test email",
      example: "jane@example.com",
    }),
  }),
  load: async ({ body, workspaceId }) => {
    if (body.brand?.hidePoweredBy)
      await requireWorkspaceEntitlement(workspaceId);
  },
  prepare: async ({ db, body }) => {
    let brandStyle = body.brand ?? { name: "Support" };
    let fromEmail: string | null = null;
    let replyTo: string | null = null;
    let fromDisplayName: string | null = null;
    if (body.brandId) {
      const [row] = await db
        .select()
        .from(brands)
        .where(eq(brands.id, body.brandId));
      if (!row) throw new HTTPException(404, { message: "Brand not found" });
      brandStyle = {
        name: row.name,
        primaryColor: row.primaryColor,
        accentColor: row.accentColor,
        logoUrl: row.logoKey ? await imageUrl(row.logoKey) : null,
        darkLogoUrl: row.darkLogoKey ? await imageUrl(row.darkLogoKey) : null,
        footerText: row.footerText,
        hidePoweredBy: row.hidePoweredBy,
      };
      fromEmail = row.fromEmail;
      replyTo = row.replyTo;
      fromDisplayName = row.fromName ?? row.name;
    }
    // Atomically reserve a rate-limit slot before dispatching outbound email (closes TOCTOU race).
    const [bucket] = await db
      .insert(rateBucket)
      .values({
        workspaceKey: "_",
        key: "email-template:send-test",
        count: 1,
        windowExpiresAt: sql`now() + interval '1 hour'`,
      })
      .onConflictDoUpdate({
        target: [
          rateBucket.workspaceId,
          rateBucket.workspaceKey,
          rateBucket.key,
        ],
        set: {
          count: sql`CASE WHEN ${rateBucket.windowExpiresAt} <= now() THEN 1 ELSE ${rateBucket.count} + 1 END`,
          windowExpiresAt: sql`CASE WHEN ${rateBucket.windowExpiresAt} <= now() THEN excluded.window_expires_at ELSE ${rateBucket.windowExpiresAt} END`,
        },
      })
      .returning({ count: rateBucket.count });
    if ((bucket?.count ?? 0) > 10) {
      throw new HTTPException(429, {
        message: "Test email limit reached (10 per hour). Try again later.",
      });
    }
    const rendered = renderBrandedEmailTemplate({
      brand: brandStyle,
      subject: body.subject,
      mode: body.mode,
      blocks: body.blocksJson,
      htmlBody: body.htmlBody,
      variables: body.variables,
    });
    return { to: body.to, fromEmail, replyTo, fromDisplayName, rendered };
  },
  call: async (prepared) => ({
    rendered: prepared.rendered,
    result: await sendBrandedTestEmail(prepared),
  }),
  response: z.object({
    sent: z.boolean().openapi({
      description: "Whether the email provider accepted the email",
      example: true,
    }),
    reason: z.string().optional().openapi({
      description:
        "Why the email was not sent, for example no_provider when no email provider is configured. Absent when it was sent.",
      example: "no_provider",
    }),
    subject: z.string().openapi({
      description: "The rendered subject",
      example: "We replied to your request",
    }),
    html: z.string().openapi({
      description: "The complete HTML document that was sent",
      example: "<!doctype html><html>…</html>",
    }),
  }),
  responseDescription: "Test email dispatch outcome and exact rendered HTML",
  errors: {
    ...errors,
    429: "The workspace already sent 10 test emails in the last hour",
  },
  event: { none: "Test email send; rate-limit budget reserved in prepare." },
  handler: async ({ called }) => ({
    sent: called.result.sent,
    ...(called.result.reason ? { reason: called.result.reason } : {}),
    subject: called.rendered.subject,
    html: called.rendered.html,
  }),
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listBrands)
  .openapi(...createBrand)
  .openapi(...updateBrand)
  .openapi(...deleteBrand)
  .openapi(...listTemplates)
  .openapi(...upsertTemplate)
  .openapi(...previewTemplate)
  .openapi(...sendTestEmail);
