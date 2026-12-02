import { HTTPException } from "hono/http-exception";
import { apiRouter, z } from "../../openapi";
import { defineQuillsRoute } from "../framework/define-route";
import { requireAi } from "../assistant/provider";
import { createRun, readRun, runSchema, runView } from "../assistant/runs";

// Ask the help center from the widget. The request stores a run for the visitor; a worker answers
// it after commit from published articles that no segment gates and from public snippets only.

const ask = defineQuillsRoute({
  audience: "widget",
  method: "post",
  path: "/widget/kb-ask",
  operationId: "createQuillsWidgetKbAsk",
  summary: "Ask the help center a question from the widget",
  description:
    "Asks the help center a question with AI and returns a pending run; poll getQuillsWidgetKbAsk. A background job answers after commit from published articles that no segment gates and from public snippets only, and the answer cites only that content. The AI call's token usage is logged. Send the widget session token from identifyQuillsWidgetVisitor or createQuillsWidgetAnonymousSession as `Authorization: Bearer <token>`. Records an `assistant_run.requested` event. 409 when AI is not configured. Limited to 10 attempts per client IP and workspace per 10 minutes.",
  action: "create",
  rateLimit: { limit: 10, windowSeconds: 600 },
  body: z.object({
    question: z.string().trim().min(3).max(1000).openapi({
      description: "The visitor's question",
      example: "How do I reset my password?",
    }),
  }),
  response: runSchema,
  responseDescription: "The pending run",
  errors: { 409: "AI is not configured" },
  event: (_input, run) => ({
    type: "assistant_run.requested",
    entityType: "assistant_run",
    entityId: run.id,
    payload: { kind: run.kind },
  }),
  handler: async ({ db, caller, body }) => {
    requireAi();
    const { id, run } = await createRun(db, caller.principalId!, "kb_ask", {
      question: body.question,
    });
    return runView(id, run);
  },
});

const answer = defineQuillsRoute({
  audience: "widget",
  method: "get",
  path: "/widget/kb-ask/{runId}",
  operationId: "getQuillsWidgetKbAsk",
  summary: "Get the answer to a widget question",
  description:
    "Returns a help-center question run and, once finished, its answer. Only the visitor who asked can read it. A run lasts a day. Send the widget session token from identifyQuillsWidgetVisitor or createQuillsWidgetAnonymousSession as `Authorization: Bearer <token>`.",
  action: "read",
  params: z.object({
    runId: z.uuid().openapi({
      description: "The run ID from createQuillsWidgetKbAsk",
      example: "7c1e4b2a-3d5f-4a6b-9c8d-0e1f2a3b4c5d",
    }),
  }),
  response: runSchema,
  responseDescription: "The run and, once finished, its answer",
  errors: {
    404: "No help-center run with this ID asked by the visitor, or it expired",
  },
  handler: async ({ db, caller, params }) => {
    const run = await readRun(db, params.runId);
    if (!run || run.kind !== "kb_ask" || run.principalId !== caller.principalId)
      throw new HTTPException(404, { message: "Run not found" });
    return runView(params.runId, run);
  },
});

export default apiRouter()
  .openapi(...ask)
  .openapi(...answer);
