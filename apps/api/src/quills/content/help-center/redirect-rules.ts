import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import type { KbArticleId, KbCategoryId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../../openapi";
import {
  helpCenterArticles,
  helpCenterCategories,
  helpCenterRedirectRules,
} from "../../../database/quills/schema/kb";
import { defineQuillsRoute } from "../../framework/define-route";
import { page, pageQuery } from "../../feedback/schemas";
import { conflict, notFound, type Db } from "./shared";

const rule = z
  .object({
    id: z.string().openapi({
      description: "Redirect rule ID",
      example: "hc_redirect_rule_01jd3z5a7b9c1d3e5f7g9h1j3k",
    }),
    path: z.string().openapi({
      description:
        "The old help-center path that redirects, normalized: repeated slashes collapsed and no trailing slash",
      example: "/kb/old-password-guide",
    }),
    targetType: z.enum(["article", "category"]).openapi({
      description:
        "`article`: redirects to an article. `category`: redirects to a category.",
    }),
    targetId: z.string().openapi({
      description: "ID of the target article or category",
      example: "article_01jd3t2v4w6x8y0z2a4b6c8d0e",
    }),
    targetLabel: z.string().nullable().openapi({
      description: "The target's title or name; null when the target is gone",
      example: "Reset your password",
    }),
    createdAt: responseTimestamp.openapi({
      description: "When the rule was created",
      example: "2026-11-18T14:32:05.000Z",
    }),
  })
  .openapi("QuillsHelpCenterRedirectRule");
const columns = {
  id: helpCenterRedirectRules.id,
  path: helpCenterRedirectRules.path,
  targetType: helpCenterRedirectRules.targetType,
  targetId: helpCenterRedirectRules.targetId,
  createdAt: helpCenterRedirectRules.createdAt,
};
const path = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine((value) => value.startsWith("/"), "Path must start with /")
  .openapi({
    description:
      "The old help-center path to redirect, starting with `/`, up to 500 characters. Repeated slashes collapse and a trailing slash is dropped before saving, so `/kb//guide/` and `/kb/guide` are the same rule.",
    example: "/kb/old-password-guide",
  });

/** `/foo//bar/` and `/foo/bar` are the same rule. */
export const normalize = (value: string) => {
  const collapsed = value.replace(/\/+/g, "/");
  return collapsed.length > 1 ? collapsed.replace(/\/$/, "") : collapsed;
};

/** Titles and names of the rules' targets in this workspace. */
async function labels(
  db: Db,
  rows: { targetType: string; targetId: string }[],
) {
  const ids = (type: string) =>
    rows.filter((row) => row.targetType === type).map((row) => row.targetId);
  const articleIds = ids("article") as KbArticleId[];
  const categoryIds = ids("category") as KbCategoryId[];
  const found = [
    ...(articleIds.length
      ? await db
          .select({
            id: helpCenterArticles.id,
            label: helpCenterArticles.title,
          })
          .from(helpCenterArticles)
          .where(inArray(helpCenterArticles.id, articleIds))
      : []),
    ...(categoryIds.length
      ? await db
          .select({
            id: helpCenterCategories.id,
            label: helpCenterCategories.name,
          })
          .from(helpCenterCategories)
          .where(inArray(helpCenterCategories.id, categoryIds))
      : []),
  ];
  return new Map(found.map((row) => [String(row.id), row.label]));
}

const listRules = defineQuillsRoute({
  method: "get",
  path: "/help-center/redirect-rules",
  operationId: "listQuillsHelpCenterRedirectRules",
  summary: "List help-center redirect rules",
  description:
    "Lists redirect rules, newest first, with offset paging. Each rule names its target's current title or name. Requires the `quills:read` permission.",
  action: "read",
  query: z.object(pageQuery),
  response: z.object({
    rules: z.array(rule).openapi({ description: "Rules on this page" }),
    nextOffset: z.number().nullable().openapi({
      description: "Offset of the next page; null when this is the last page",
      example: 50,
    }),
  }),
  responseDescription: "Rules, newest first",
  handler: async ({ db, query }) => {
    const { items, nextOffset } = page(
      await db
        .select(columns)
        .from(helpCenterRedirectRules)
        .orderBy(
          desc(helpCenterRedirectRules.createdAt),
          desc(helpCenterRedirectRules.id),
        )
        .offset(query.offset)
        .limit(query.limit + 1),
      query,
    );
    const names = await labels(db, items);
    return {
      rules: items.map((row) => ({
        ...row,
        targetLabel: names.get(row.targetId) ?? null,
      })),
      nextOffset,
    };
  },
});

const createRule = defineQuillsRoute({
  method: "post",
  path: "/help-center/redirect-rules",
  operationId: "createQuillsHelpCenterRedirectRule",
  summary:
    "Redirect a help-center path to a published article or public category",
  description:
    "Creates a rule that sends visitors from an old help-center path to an article or category. The target must be a live article that is not a draft, or a live public category. Each normalized path has at most one rule. Deleting the target later removes the rule. Records a `help_center.redirect_rule_created` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  body: z
    .discriminatedUnion("targetType", [
      z.object({
        path,
        targetType: z.literal("article").openapi({
          description: "`article`: redirect to the article in `targetId`",
        }),
        targetId: flexibleToTypeIdSchema("article").openapi({
          description: "ID of a live, non-draft article",
          example: "article_01jd3t2v4w6x8y0z2a4b6c8d0e",
        }),
      }),
      z.object({
        path,
        targetType: z.literal("category").openapi({
          description: "`category`: redirect to the category in `targetId`",
        }),
        targetId: flexibleToTypeIdSchema("kb_category").openapi({
          description: "ID of a live public category",
          example: "kb_category_01jd3k8m2q5r7t9v1w3x5y7z9a",
        }),
      }),
    ])
    .openapi({
      description:
        "The path and its target. `targetType` is `article` (redirect to an article) or `category` (redirect to a category), and names the kind of ID in `targetId`.",
    }),
  response: rule,
  responseDescription: "The created rule",
  errors: {
    404: "Target article or category not found or deleted",
    409: "The path already has a rule, the article is a draft, or the category is not public",
  },
  event: (_input, result) => ({
    type: "help_center.redirect_rule_created",
    entityType: "redirect_rule",
    entityId: result.id,
    payload: { targetType: result.targetType, targetId: result.targetId },
  }),
  handler: async ({ db, body }) => {
    let label: string;
    if (body.targetType === "article") {
      const [target] = await db
        .select({
          title: helpCenterArticles.title,
          publishedAt: helpCenterArticles.publishedAt,
        })
        .from(helpCenterArticles)
        .where(
          and(
            eq(helpCenterArticles.id, body.targetId),
            isNull(helpCenterArticles.deletedAt),
          ),
        );
      if (!target) throw notFound("Article");
      if (!target.publishedAt)
        throw conflict("Redirect target must be a published article");
      label = target.title;
    } else {
      const [target] = await db
        .select({
          name: helpCenterCategories.name,
          isPublic: helpCenterCategories.isPublic,
        })
        .from(helpCenterCategories)
        .where(
          and(
            eq(helpCenterCategories.id, body.targetId),
            isNull(helpCenterCategories.deletedAt),
          ),
        );
      if (!target) throw notFound("Category");
      if (!target.isPublic)
        throw conflict("Redirect target must be a public category");
      label = target.name;
    }
    const value = normalize(body.path);
    const [row] = await db
      .insert(helpCenterRedirectRules)
      .values({
        path: value,
        targetType: body.targetType,
        targetId: body.targetId,
      })
      .onConflictDoNothing()
      .returning(columns);
    if (!row) throw conflict(`A redirect rule for "${value}" already exists`);
    return { ...row, targetLabel: label };
  },
});

const deleteRule = defineQuillsRoute({
  method: "delete",
  path: "/help-center/redirect-rules/{ruleId}",
  operationId: "deleteQuillsHelpCenterRedirectRule",
  summary: "Delete a help-center redirect rule",
  description:
    "Deletes a redirect rule for good; the old path stops redirecting. Records a `help_center.redirect_rule_deleted` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  params: z.object({
    ruleId: flexibleToTypeIdSchema("hc_redirect_rule").openapi({
      description:
        "Redirect rule ID: an `hc_redirect_rule_` TypeID or its UUID",
      example: "hc_redirect_rule_01jd3z5a7b9c1d3e5f7g9h1j3k",
    }),
  }),
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted rule",
      example: "hc_redirect_rule_01jd3z5a7b9c1d3e5f7g9h1j3k",
    }),
  }),
  responseDescription: "The deleted rule",
  errors: { 404: "Redirect rule not found" },
  event: ({ params }) => ({
    type: "help_center.redirect_rule_deleted",
    entityType: "redirect_rule",
    entityId: params.ruleId,
  }),
  handler: async ({ db, params }) => {
    const [row] = await db
      .delete(helpCenterRedirectRules)
      .where(eq(helpCenterRedirectRules.id, params.ruleId))
      .returning({ id: helpCenterRedirectRules.id });
    if (!row) throw notFound("Redirect rule");
    return row;
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listRules)
  .openapi(...createRule)
  .openapi(...deleteRule);
