import { apiRouter, z, type BaseVariables } from "../../openapi";
import { defineQuillsRoute } from "../framework/define-route";
import { runRead, type BatchedRead } from "../framework/read-batch";

// Several teammate reads in one request (readTogetherFn). It holds no authority of its own: each
// element runs through framework/read-batch.ts#runRead, the route's own schema, action check,
// handler and response schema, for the same caller in the same transaction.

const MAX_READS = 20;

const batch = defineQuillsRoute({
  method: "post",
  path: "/read-batch",
  operationId: "readQuillsTogether",
  summary: "Run up to 20 teammate reads in one request",
  description:
    "Runs up to 20 teammate reads in one request and returns each one's result. Each read names a teammate GET route by operationId, with its query values. The reads run one after another in the request's transaction, and each is validated, permission-checked and answered as its own route would answer the caller. A route with path parameters, native permissions, a project check, a step outside its handler, or extra checks on the caller's other permissions is not batchable and answers 404; this route can't batch itself. One refused read doesn't fail the others; an unexpected server error fails the whole batch. Requires the `read` permission, and each read also needs its own route's permission. An API key spends one request of its rate limit and quota on the whole batch.",
  action: "read",
  callerActions: true,
  body: z.object({
    reads: z
      .array(
        z.object({
          operationId: z.string().min(1).max(100).openapi({
            description:
              "operationId of the teammate GET route to run, as listed in this API reference. 1 to 100 characters.",
          }),
          query: z
            .record(z.string().max(100), z.string().max(2000))
            .refine((query) => Object.keys(query).length <= 30, {
              message: "At most 30 query values",
            })
            .optional()
            .openapi({
              description:
                "Query parameters for the read, as string values keyed by parameter name. Up to 30 values; names up to 100 characters, values up to 2,000. Omit for none.",
              example: { limit: "20" },
            }),
        }),
      )
      .min(1)
      .max(MAX_READS)
      .openapi({ description: "Reads to run, 1 to 20, in order." }),
  }),
  response: z.object({
    results: z
      .array(
        z.object({
          operationId: z.string().openapi({
            description: "operationId of the read, as sent.",
          }),
          status: z.number().openapi({
            description:
              "HTTP status that the route itself answers this caller: `200` on success, `400` when the query fails the route's validation, `403` when the caller lacks the route's permission, `404` for an unknown or unbatchable route or the route's own not-found, or another error status that the route returns, such as `409`.",
            example: 200,
          }),
          body: z.string().nullable().openapi({
            description:
              "The route's JSON response, serialized as a string. Null unless `status` is `200`.",
            example: '{"items":[],"nextCursor":null,"hasMore":false}',
          }),
        }),
      )
      .openapi({ description: "One result for each read, in request order." }),
  }),
  responseDescription: "One result for each read, in order",
  event: { none: "Read only: every element is a GET route" },
  handler: async ({ db, actor, actions, workspaceId, body }) => {
    const results: BatchedRead[] = [];
    // One at a time: the reads share the request's transaction.
    for (const read of body.reads)
      results.push(await runRead(db, { actor, actions, workspaceId }, read));
    return { results };
  },
});

/** Teammate route. */
export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...batch,
);
