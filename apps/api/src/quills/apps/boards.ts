import { asc } from "drizzle-orm";
import { apiRouter, pagingNumber, z, type BaseVariables } from "../../openapi";
import { boards } from "../../database/quills/schema/boards";
import { defineQuillsRoute } from "../framework/define-route";
import { boardVisible, loadProjects } from "../feedback/visibility";

const listBoards = defineQuillsRoute({
  audience: "app",
  capability: "read:feedback",
  method: "get",
  path: "/boards",
  operationId: "listQuillsAppBoards",
  summary: "List the boards that a sidebar app can file posts on",
  description:
    "Lists the live boards that the API key's owner can see, by name, one page at a time. Pass `nextOffset` as `offset` for the next page.",
  action: "read",
  query: z.object({
    offset: pagingNumber(0, 1000000, 0).openapi({
      description: "How many boards to skip. Default 0.",
      example: 0,
    }),
    limit: pagingNumber(1, 100, 100).openapi({
      description: "The maximum number of boards to return. Default 100.",
      example: 100,
    }),
  }),
  response: z.object({
    items: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "The board ID. Pass it as `boardId` to create a post.",
            example: "board_01m8rxfrbhfzr9r83a29m5ke14",
          }),
          name: z.string().openapi({
            description: "The board name.",
            example: "Feature requests",
          }),
          slug: z.string().openapi({
            description: "The board's URL slug.",
            example: "feature-requests",
          }),
        }),
      )
      .openapi({ description: "The boards, by name." }),
    nextOffset: z.number().nullable().openapi({
      description: "The `offset` of the next page. Null on the last page.",
      example: null,
    }),
  }),
  responseDescription: "One page of boards",
  load: loadProjects,
  handler: async ({ db, query, loaded: projects }) => {
    const rows = await db
      .select({ id: boards.id, name: boards.name, slug: boards.slug })
      .from(boards)
      .where(boardVisible(projects))
      .orderBy(asc(boards.name), asc(boards.id))
      .offset(query.offset)
      .limit(query.limit + 1);
    return {
      items: rows.slice(0, query.limit),
      nextOffset: rows.length > query.limit ? query.offset + query.limit : null,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...listBoards,
);
