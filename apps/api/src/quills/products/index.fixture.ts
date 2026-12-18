import { teams } from "../../database/quills/schema/teams";
import { brands } from "../../database/quills/schema/brands";
import { helpCenterCategories } from "../../database/quills/schema/kb";
import { callerOf } from "../support/customer/seed.fixture";
import { supportProducts } from "../../database/quills/schema/support-products";
import { empty, fixture, type ContractEnv } from "../framework/contract";
const fields = {
  name: "Example",
  color: "#123456",
  teamId: null,
  brandId: null,
  helpCategoryId: null,
};
const slug = (env: ContractEnv) =>
  "app-" +
  env
    .id("brand")
    .replace(/[^a-z0-9]/g, "")
    .slice(-24);
export async function seedProduct(env: ContractEnv, workspace: string) {
  return env.scoped(workspace, async (db) => {
    const [row] = await db
      .insert(supportProducts)
      .values({ ...fields, slug: slug(env) })
      .returning();
    return row!;
  });
}
async function foreignResources(env: ContractEnv) {
  return env.scoped(env.b, async (db) => {
    const [team] = await db
      .insert(teams)
      .values({ name: env.id("team") })
      .returning();
    const [brand] = await db
      .insert(brands)
      .values({ name: "Brand", slug: slug(env) })
      .returning();
    const [cat] = await db
      .insert(helpCenterCategories)
      .values({ name: "Help", slug: slug(env) })
      .returning();
    return { teamId: team!.id, brandId: brand!.id, helpCategoryId: cat!.id };
  });
}
const seed = async (env: ContractEnv) => ({
  a: await seedProduct(env, env.a),
  b: await seedProduct(env, env.b),
});
export const listQuillsSupportProducts = empty;
export const createQuillsSupportProduct = fixture({
  seed: async (env) => ({
    slug: slug(env),
    foreign: await foreignResources(env),
  }),
  valid: ({ slug }) => ({ body: { ...fields, slug } }),
  foreign: ({ foreign }) => foreign,
});
export const updateQuillsSupportProduct = fixture({
  seed: async (env) => ({
    ...(await seed(env)),
    foreign: await foreignResources(env),
  }),
  valid: ({ a }) => ({
    params: { productId: a.id },
    body: { ...fields, active: false },
  }),
  foreign: ({ b, foreign }) => ({ productId: b.id, ...foreign }),
});
export const getQuillsPortalProduct = fixture({
  seed: async (env) => {
    const caller = await callerOf(env, "portal");
    return { ...(await seed(env)), ...caller };
  },
  valid: ({ a }) => ({ params: { product: a.slug } }),
  foreign: ({ b }) => ({ product: b.slug }),
  own: ({ principalId }) => [principalId],
  hidden: ({ b }) => [b.slug, b.id],
});
export const getQuillsWidgetProduct = fixture({
  seed: async (env) => ({
    ...(await seed(env)),
    ...(await callerOf(env, "widget")),
  }),
  valid: ({ a, bearer }) => ({ params: { product: a.slug }, bearer }),
  foreign: ({ b }) => ({ product: b.slug }),
  hidden: ({ b }) => [b.slug, b.id],
});
