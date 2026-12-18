import { boards } from "../../database/quills/schema/boards";
import { boardProjects } from "../../database/quills/schema/platform-links";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { z } from "../../openapi";
import {
  supportProducts as products,
  productBoards,
} from "../../database/quills/schema/support-products";
import { brands } from "../../database/quills/schema/brands";
import { helpCenterCategories as categories } from "../../database/quills/schema/kb";
import { teams } from "../../database/quills/schema/teams";
import type { Database } from "../framework/define-route";
import { resolveTeam } from "../support/conversation-ops";

export const slug = z
  .string()
  .min(1)
  .max(48)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .openapi({
    description:
      "Stable product slug within this workspace, in lowercase with optional hyphens.",
    example: "shots",
  });
export const productSelector = slug.optional().openapi({
  description:
    "The product to open in this workspace. Omit for the original workspace experience.",
  example: "shots",
});
export const productId = flexibleToTypeIdSchema("support_product").openapi({
  description: "Support product ID in this workspace.",
  example: "support_product_01m8rxv9wze05sk3nqtd18s18g",
});
export const productFilter = z
  .union([productId, z.literal("unassigned")])
  .optional()
  .openapi({
    description:
      "Show one support product or unassigned conversations. Omit for all.",
  });
export const appearance = {
  name: z.string().trim().min(1).max(70).openapi({
    description: "Customer-facing product name.",
    example: "Shots",
  }),
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .openapi({
      description: "Product accent color in hexadecimal.",
      example: "#1166aa",
    }),
};
export const details = z.object({
  ...appearance,
  teamId: flexibleToTypeIdSchema("team").nullable().openapi({
    description: "Team for new conversations, or null for the general inbox.",
  }),
  brandId: flexibleToTypeIdSchema("brand").nullable().openapi({
    description: "Optional email brand and fallback visual identity.",
  }),
  helpCategoryId: flexibleToTypeIdSchema("kb_category").nullable().openapi({
    description: "Optional published help collection for this product.",
  }),
});
export const active = z.boolean().openapi({
  description:
    "Whether new product requests are accepted. Existing conversations are retained.",
});
export const productOutput = details.extend({
  id: productId,
  slug,
  active,
  publicBoardId: z.string().nullable().openapi({
    description: "Product's public feedback board ID, or null if removed.",
  }),
  memberBoardId: z.string().nullable().openapi({
    description: "Product's signed-in feedback board ID, or null if removed.",
  }),
});
export const missing = () =>
  new HTTPException(404, { message: "Support product not found" });
export const conflict = () =>
  new HTTPException(409, {
    message: "Product slug or feedback board is already in use",
  });

export async function validateDetails(
  db: Database,
  input: z.output<typeof details>,
) {
  await resolveTeam(db, input.teamId);
  if (input.brandId) {
    const [brand] = await db
      .select({ id: brands.id })
      .from(brands)
      .where(eq(brands.id, input.brandId))
      .limit(1);
    if (!brand) throw missing();
  }
  if (input.helpCategoryId) {
    const [category] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(
        and(
          eq(categories.id, input.helpCategoryId),
          isNull(categories.deletedAt),
          eq(categories.isPublic, true),
          sql`jsonb_array_length(${categories.segmentIds})=0`,
          isNull(categories.parentId),
        ),
      )
      .limit(1);
    if (!category) throw missing();
  }
  return {
    name: input.name,
    color: input.color,
    teamId: input.teamId,
    brandId: input.brandId,
    helpCategoryId: input.helpCategoryId,
  };
}

export const maxProducts = 100;
export async function listProducts(
  db: Database,
  id?: typeof products.$inferSelect.id,
) {
  const rows = await db
    .select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      active: products.active,
      color: products.color,
      brandId: products.brandId,
      teamId: products.teamId,
      helpCategoryId: products.helpCategoryId,
    })
    .from(products)
    .where(id ? eq(products.id, id) : undefined)
    .orderBy(asc(products.name), asc(products.id))
    .limit(maxProducts);
  if (!rows.length) return [];
  const links = await db
    .select({
      productId: productBoards.productId,
      boardId: productBoards.boardId,
      membersOnly: productBoards.membersOnly,
    })
    .from(productBoards)
    .innerJoin(boards, eq(boards.id, productBoards.boardId))
    .where(
      and(
        inArray(
          productBoards.productId,
          rows.map((r) => r.id),
        ),
        isNull(boards.deletedAt),
        sql`not exists (select 1 from ${boardProjects} where ${eq(boardProjects.boardId, boards.id)})`,
      ),
    )
    .limit(2 * maxProducts);
  const slots = new Map(
    links.map((l) => [l.productId + String(l.membersOnly), l.boardId]),
  );
  return rows.map((row) => ({
    ...row,
    publicBoardId: slots.get(row.id + "false") ?? null,
    memberBoardId: slots.get(row.id + "true") ?? null,
  }));
}

// A slug selects a destination, never a principal or a permission. Resolve team membership
// independently from the installation so a retired team cannot strand new work.
export function productRoute(db: Database, selector: string) {
  return resolveRoute(db, eq(products.slug, selector));
}
export function productById(db: Database, id: typeof products.$inferSelect.id) {
  return resolveRoute(db, eq(products.id, id));
}
async function resolveRoute(db: Database, selector: ReturnType<typeof eq>) {
  const [row] = await db
    .select({
      id: products.id,
      teamId: teams.id,
      helpCategoryId: products.helpCategoryId,
    })
    .from(products)
    .leftJoin(
      teams,
      and(eq(teams.id, products.teamId), isNull(teams.deletedAt)),
    )
    .where(and(selector, eq(products.active, true)))
    .limit(1);
  if (!row) throw missing();
  return row;
}

export const productOptionsSchema = z
  .array(productOutput.pick({ id: true, name: true }))
  .optional()
  .openapi({
    description:
      "Product filters available to teammates, including products with historical conversations.",
  });
export function productOptions(db: Database) {
  return db
    .select({ id: products.id, name: products.name })
    .from(products)
    .orderBy(asc(products.name), asc(products.id))
    .limit(maxProducts);
}
