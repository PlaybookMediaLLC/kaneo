import { and, eq, isNull, sql } from "drizzle-orm";
import { apiRouter, z } from "../../openapi";
import {
  supportProducts as products,
  productBoards,
} from "../../database/quills/schema/support-products";
import { brands } from "../../database/quills/schema/brands";
import { helpCenterCategories as categories } from "../../database/quills/schema/kb";
import { type Database, defineQuillsRoute } from "../framework/define-route";
import { viewerFor, visibleBoards } from "../portal/feedback/viewer";
import { slug, appearance, missing } from "./model";

async function readProfile(db: Database, product: string) {
  const [profile] = await db
    .select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      color: products.color,
      brandColor: brands.primaryColor,
      helpId: categories.urlId,
      helpSlug: categories.slug,
    })
    .from(products)
    .leftJoin(brands, eq(brands.id, products.brandId))
    .leftJoin(
      categories,
      and(
        eq(categories.id, products.helpCategoryId),
        isNull(categories.deletedAt),
        isNull(categories.parentId),
        eq(categories.isPublic, true),
        sql`jsonb_array_length(${categories.segmentIds})=0`,
      ),
    )
    .where(and(eq(products.slug, product), eq(products.active, true)))
    .limit(1);
  if (!profile) throw missing();
  return profile;
}

const profileSchema = z.object({
  ...appearance,
  slug,
  publicBoardId: z
    .string()
    .nullable()
    .openapi({ description: "Visible public feedback board, or null." }),
  memberBoardId: z.string().nullable().openapi({
    description:
      "Visible signed-in board, or null if the viewer cannot see it.",
  }),
  collection: z.string().nullable().openapi({
    description: "Public help collection URL identifier, or null.",
  }),
});
const config = (audience: "portal" | "widget") =>
  defineQuillsRoute({
    audience,
    signIn: audience === "widget",
    method: "get",
    path: `/${audience}/products/{product}`,
    operationId:
      audience === "portal"
        ? "getQuillsPortalProduct"
        : "getQuillsWidgetProduct",
    summary: "Read the active support product",
    description:
      "Returns customer-facing identity and only feedback boards visible to this caller. Uses the same workspace access and segment rules as the feedback list. No team or sender details are included.",
    action: "read",
    params: z.object({ product: slug }),
    response: profileSchema,
    responseDescription: "Product destinations for this viewer",
    errors: {
      403: "Access to this workspace portal is restricted",
      404: "The product or surface is unavailable",
    },
    handler: async ({ db, params, caller }) => {
      const viewer = await viewerFor(db, audience, caller);
      const profile = await readProfile(db, params.product);
      const links = await db
        .select({
          id: productBoards.boardId,
          members: productBoards.membersOnly,
        })
        .from(productBoards)
        .where(eq(productBoards.productId, profile.id))
        .limit(2);
      const allowed = await visibleBoards(db, viewer);
      const board = (members: boolean) =>
        links.find(
          (link) =>
            link.members === members && allowed.some((b) => b.id === link.id),
        )?.id ?? null;
      return {
        slug: profile.slug,
        name: profile.name,
        color: profile.brandColor ?? profile.color,
        publicBoardId: board(false),
        memberBoardId: viewer.signedIn ? board(true) : null,
        collection:
          profile.helpId && profile.helpSlug
            ? `${profile.helpId}-${profile.helpSlug}`
            : null,
      };
    },
  });
export default apiRouter()
  .openapi(...config("portal"))
  .openapi(...config("widget"));
