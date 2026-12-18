import { eq } from "drizzle-orm";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { supportProducts } from "../../database/quills/schema/support-products";
import { defineQuillsRoute } from "../framework/define-route";
import {
  details,
  active,
  productId,
  productOutput,
  validateDetails,
  listProducts,
  missing,
} from "./model";
import { createInput, provisionProduct } from "./provision";

const list = defineQuillsRoute({
  method: "get",
  path: "/settings/products",
  operationId: "listQuillsSupportProducts",
  summary: "List support products",
  description:
    "Lists up to 100 products, including disabled products, for the shared support inbox. Requires read access.",
  action: "read",
  response: z.object({
    products: z
      .array(productOutput)
      .openapi({ description: "Products in name order." }),
  }),
  responseDescription: "Workspace support products",
  handler: async ({ db }) => ({ products: await listProducts(db) }),
});

const create = defineQuillsRoute({
  method: "post",
  path: "/settings/products",
  operationId: "createQuillsSupportProduct",
  summary: "Provision a support product",
  description:
    "Creates a product and two feedback boards or adopts the specified pair. A board can belong to one product. The installation uses the stable workspace and product slugs. Requires manage_settings.",
  action: "manage_settings",
  body: createInput,
  response: productOutput,
  responseDescription: "Created product with feedback destinations",
  errors: {
    404: "A linked resource is unavailable or has the wrong visibility",
    409: "Product limit reached, or a slug or board is already in use",
  },
  event: ({ body }, result) => [
    {
      type: "support_product.created",
      entityType: "support_product",
      entityId: result.id,
    },
    ...(!body.existingBoards
      ? [result.publicBoardId, result.memberBoardId].map((id) => ({
          type: "board.created" as const,
          entityType: "board" as const,
          entityId: id!,
        }))
      : []),
  ],
  handler: ({ db, workspaceId, body }) =>
    provisionProduct(db, workspaceId, body),
});

const update = defineQuillsRoute({
  method: "patch",
  path: "/settings/products/{productId}",
  operationId: "updateQuillsSupportProduct",
  summary: "Edit or pause a support product",
  description:
    "Updates the product name, accent, optional brand, team, help collection and active state. The slug, boards and previous conversations are retained. Requires manage_settings.",
  action: "manage_settings",
  params: z.object({ productId }),
  body: details.extend({ active }),
  response: productOutput,
  responseDescription: "Updated support product",
  errors: { 404: "The product or a linked resource is unavailable" },
  event: (_input, result) => ({
    type: "support_product.updated",
    entityType: "support_product",
    entityId: result.id,
  }),
  handler: async ({ db, params, body }) => {
    const fields = await validateDetails(db, body);
    const [saved] = await db
      .update(supportProducts)
      .set({ ...fields, active: body.active, updatedAt: new Date() })
      .where(eq(supportProducts.id, params.productId))
      .returning({ id: supportProducts.id });
    if (!saved) throw missing();
    const [item] = await listProducts(db, saved.id);
    if (!item) throw missing();
    return item;
  },
});
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...list)
  .openapi(...create)
  .openapi(...update);
