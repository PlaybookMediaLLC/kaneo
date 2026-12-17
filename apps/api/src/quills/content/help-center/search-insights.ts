import { windowStart } from "./performance-window";
import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import {
  apiRouter,
  pagingNumber,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../../openapi";
import {
  helpCenterSearchQueries,
  kbSearchSynonyms,
} from "../../../database/quills/schema/kb";
import { defineQuillsRoute } from "../../framework/define-route";

const synonymSchema = z.object({
  id: z.string().openapi({
    description: "Synonym group ID (a UUID)",
    example: "3f9a1c2e-7b4d-4e6f-8a1b-5c3d2e9f0a7b",
  }),
  term: z.string().openapi({
    description: "The group's main term, lower-cased",
    example: "invoice",
  }),
  synonyms: z.array(z.string()).openapi({
    description:
      "Other words or phrases, lower-cased, that mean the same as the term in help-center search",
    example: ["bill", "receipt"],
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the group was first created; an update keeps it",
    example: "2026-11-18T14:32:05.000Z",
  }),
});

const searchInsights = defineQuillsRoute({
  method: "get",
  path: "/help-center/search-insights",
  operationId: "getQuillsHelpCenterSearchInsights",
  summary: "Get help-center search insights: zero-result, zero-click and CTR",
  description:
    "Summarizes recorded visitor searches from the last `days` days: totals, click-through rate, and three lists of queries grouped by their lower-cased form, each sorted by search count and cut at `limit`. Searches made with `record: false` are not counted, and rows past the search log retention period are gone. Requires the `quills:read` permission.",
  action: "read",
  query: z.object({
    days: pagingNumber(1, 366, 30).openapi({
      description:
        "Trailing days counted back from now, capped by log retention",
      example: 30,
    }),
    limit: pagingNumber(1, 100, 25).openapi({
      description: "Maximum number of queries in each list",
      example: 25,
    }),
  }),
  response: z.object({
    totalSearches: z.number().openapi({
      description: "Number of recorded searches in the window",
      example: 1240,
    }),
    zeroResultCount: z.number().openapi({
      description: "Number of those searches that returned no article",
      example: 96,
    }),
    clickedCount: z.number().openapi({
      description:
        "Number of those searches after which the visitor opened a result",
      example: 610,
    }),
    clickThroughRate: z.number().openapi({
      description:
        "`clickedCount` divided by `totalSearches`, from 0 to 1, rounded to three decimals; 0 when there were no searches",
      example: 0.492,
    }),
    zeroResultQueries: z
      .array(
        z.object({
          query: z.string().openapi({
            description: "One spelling of the query as a visitor typed it",
            example: "export to csv",
          }),
          searches: z.number().openapi({
            description:
              "Number of searches for the query that returned nothing",
            example: 14,
          }),
          lastSearchedAt: responseTimestamp.openapi({
            description: "When the query last returned nothing",
            example: "2026-11-30T16:04:11.000Z",
          }),
        }),
      )
      .openapi({
        description:
          "Queries that returned no article, most searched first: content gaps",
      }),
    zeroClickQueries: z
      .array(
        z.object({
          query: z.string().openapi({
            description: "One spelling of the query as a visitor typed it",
            example: "change plan",
          }),
          searches: z.number().openapi({
            description: "Number of searches for the query in the window",
            example: 9,
          }),
          avgResults: z.number().openapi({
            description: "Average number of results, rounded to a whole number",
            example: 4,
          }),
          lastSearchedAt: responseTimestamp.openapi({
            description: "When the query was last searched",
            example: "2026-11-29T11:20:00.000Z",
          }),
        }),
      )
      .openapi({
        description:
          "Queries that returned results at least once but never led to a click, most searched first",
      }),
    topQueries: z
      .array(
        z.object({
          query: z.string().openapi({
            description: "One spelling of the query as a visitor typed it",
            example: "reset password",
          }),
          searches: z.number().openapi({
            description: "Number of searches for the query in the window",
            example: 41,
          }),
          clicks: z.number().openapi({
            description: "Number of those searches that led to a click",
            example: 30,
          }),
          clickThroughRate: z.number().openapi({
            description:
              "`clicks` divided by `searches`, from 0 to 1, rounded to three decimals",
            example: 0.732,
          }),
        }),
      )
      .openapi({ description: "The most searched queries" }),
  }),
  responseDescription: "Help-center search analytics",
  handler: async ({ db, query }) => {
    const since = windowStart(query.days);
    const [totals] = await db
      .select({
        total: sql<number>`count(*)::int`,
        zeroResults: sql<number>`count(*) filter (where ${helpCenterSearchQueries.resultsCount} = 0)::int`,
        clicked: sql<number>`count(*) filter (where ${helpCenterSearchQueries.clickedArticleId} is not null)::int`,
      })
      .from(helpCenterSearchQueries)
      .where(gte(helpCenterSearchQueries.createdAt, since));

    const totalSearches = totals?.total ?? 0;
    const zeroResultCount = totals?.zeroResults ?? 0;
    const clickedCount = totals?.clicked ?? 0;

    const zeroResultRows = await db
      .select({
        query: sql<string>`min(${helpCenterSearchQueries.query})`,
        searches: sql<number>`count(*)::int`,
        lastSearchedAt: sql<Date>`max(${helpCenterSearchQueries.createdAt})`,
      })
      .from(helpCenterSearchQueries)
      .where(
        and(
          gte(helpCenterSearchQueries.createdAt, since),
          eq(helpCenterSearchQueries.resultsCount, 0),
        ),
      )
      .groupBy(helpCenterSearchQueries.normalizedQuery)
      .orderBy(desc(sql`count(*)`))
      .limit(query.limit);

    const zeroClickRows = await db
      .select({
        query: sql<string>`min(${helpCenterSearchQueries.query})`,
        searches: sql<number>`count(*)::int`,
        avgResults: sql<number>`round(avg(${helpCenterSearchQueries.resultsCount}))::int`,
        lastSearchedAt: sql<Date>`max(${helpCenterSearchQueries.createdAt})`,
      })
      .from(helpCenterSearchQueries)
      .where(gte(helpCenterSearchQueries.createdAt, since))
      .groupBy(helpCenterSearchQueries.normalizedQuery)
      .having(
        sql`sum(case when ${helpCenterSearchQueries.resultsCount} > 0 then 1 else 0 end) > 0 and count(${helpCenterSearchQueries.clickedArticleId}) = 0`,
      )
      .orderBy(desc(sql`count(*)`))
      .limit(query.limit);

    const topRows = await db
      .select({
        query: sql<string>`min(${helpCenterSearchQueries.query})`,
        searches: sql<number>`count(*)::int`,
        clicks: sql<number>`count(${helpCenterSearchQueries.clickedArticleId})::int`,
      })
      .from(helpCenterSearchQueries)
      .where(gte(helpCenterSearchQueries.createdAt, since))
      .groupBy(helpCenterSearchQueries.normalizedQuery)
      .orderBy(desc(sql`count(*)`))
      .limit(query.limit);

    return {
      totalSearches,
      zeroResultCount,
      clickedCount,
      clickThroughRate: totalSearches
        ? Math.round((clickedCount / totalSearches) * 1000) / 1000
        : 0,
      zeroResultQueries: zeroResultRows.map((row) => ({
        query: row.query,
        searches: row.searches,
        lastSearchedAt: new Date(row.lastSearchedAt),
      })),
      zeroClickQueries: zeroClickRows.map((row) => ({
        query: row.query,
        searches: row.searches,
        avgResults: row.avgResults,
        lastSearchedAt: new Date(row.lastSearchedAt),
      })),
      topQueries: topRows.map((row) => ({
        query: row.query,
        searches: row.searches,
        clicks: row.clicks,
        clickThroughRate: row.searches
          ? Math.round((row.clicks / row.searches) * 1000) / 1000
          : 0,
      })),
    };
  },
});

const listSynonyms = defineQuillsRoute({
  method: "get",
  path: "/help-center/search-synonyms",
  operationId: "listQuillsHelpCenterSearchSynonyms",
  summary: "List help-center search synonyms",
  description:
    "Lists every synonym group, sorted by term. Public help-center search expands a query that contains a group's term or one of its synonyms, as whole words, with the rest of the group. Requires the `quills:read` permission.",
  action: "read",
  response: z.object({
    items: z.array(synonymSchema).openapi({
      description: "Synonym groups, sorted by term",
    }),
  }),
  responseDescription: "Configured synonym groups",
  handler: async ({ db }) => {
    const rows = await db
      .select({
        id: kbSearchSynonyms.id,
        term: kbSearchSynonyms.term,
        synonyms: kbSearchSynonyms.synonyms,
        createdAt: kbSearchSynonyms.createdAt,
      })
      .from(kbSearchSynonyms)
      .orderBy(asc(kbSearchSynonyms.term));
    return { items: rows };
  },
});

const createSynonym = defineQuillsRoute({
  method: "post",
  path: "/help-center/search-synonyms",
  operationId: "createQuillsHelpCenterSearchSynonym",
  summary: "Create or update a help-center search synonym group",
  description:
    "Saves a synonym group, keyed by its lower-cased term: a group with the same term gets its synonym list replaced, so the call can be repeated safely. The term and synonyms are lower-cased; duplicate synonyms and ones equal to the term are dropped, and when none is left the request fails with 400. Records a `help_center.search_synonym_created` event, also for an update. Requires the `quills:update` permission.",
  action: "update",
  body: z.object({
    term: z.string().trim().min(1).max(100).openapi({
      description: "The main term, up to 100 characters; saved lower-cased",
      example: "invoice",
    }),
    synonyms: z
      .array(z.string().trim().min(1).max(100))
      .min(1)
      .max(20)
      .openapi({
        description:
          "1 to 20 words or phrases of up to 100 characters each that mean the same as the term; they replace any earlier list",
        example: ["bill", "receipt"],
      }),
  }),
  response: synonymSchema,
  responseDescription: "Saved synonym group",
  event: (_input, result) => ({
    type: "help_center.search_synonym_created",
    entityType: "kb_synonym",
    entityId: result.id,
    payload: { term: result.term },
  }),
  handler: async ({ db, body }) => {
    const normalizedTerm = body.term.toLowerCase();
    const cleaned = [
      ...new Set(
        body.synonyms
          .map((s) => s.trim().toLowerCase())
          .filter((s) => s.length > 0 && s !== normalizedTerm),
      ),
    ];
    if (!cleaned.length) {
      throw new HTTPException(400, {
        message: "Provide at least one synonym distinct from the term",
      });
    }
    const res = await db.execute<{
      id: string;
      term: string;
      synonyms: string[];
      created_at: Date;
    }>(
      sql`INSERT INTO quills.kb_search_synonyms (term, synonyms)
          VALUES (${normalizedTerm}, ${JSON.stringify(cleaned)}::jsonb)
          ON CONFLICT (workspace_id, lower(term))
          DO UPDATE SET synonyms = EXCLUDED.synonyms
          RETURNING id, term, synonyms, created_at`,
    );
    const saved = res.rows[0]!;
    return {
      id: saved.id,
      term: saved.term,
      synonyms: saved.synonyms,
      createdAt: new Date(saved.created_at),
    };
  },
});

const deleteSynonym = defineQuillsRoute({
  method: "delete",
  path: "/help-center/search-synonyms/{synonymId}",
  operationId: "deleteQuillsHelpCenterSearchSynonym",
  summary: "Delete a help-center search synonym group",
  description:
    "Deletes a synonym group for good; searches stop expanding its words. Records a `help_center.search_synonym_deleted` event. Requires the `quills:update` permission.",
  action: "update",
  params: z.object({
    synonymId: z.uuid().openapi({
      description: "Synonym group ID (a UUID)",
      example: "3f9a1c2e-7b4d-4e6f-8a1b-5c3d2e9f0a7b",
    }),
  }),
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted synonym group",
      example: "3f9a1c2e-7b4d-4e6f-8a1b-5c3d2e9f0a7b",
    }),
  }),
  responseDescription: "Deleted synonym group ID",
  errors: { 404: "Synonym group not found" },
  event: ({ params }) => ({
    type: "help_center.search_synonym_deleted",
    entityType: "kb_synonym",
    entityId: params.synonymId,
  }),
  handler: async ({ db, params }) => {
    const [deleted] = await db
      .delete(kbSearchSynonyms)
      .where(eq(kbSearchSynonyms.id, params.synonymId))
      .returning({ id: kbSearchSynonyms.id });
    if (!deleted)
      throw new HTTPException(404, { message: "Synonym group not found" });
    return deleted;
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...searchInsights)
  .openapi(...listSynonyms)
  .openapi(...createSynonym)
  .openapi(...deleteSynonym);
