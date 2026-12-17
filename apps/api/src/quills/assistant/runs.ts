// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { and, eq, gt, sql } from "drizzle-orm";
import { costOf } from "./ai/pricing";
import { aiUsageLog } from "../../database/quills/schema/ai-usage-log";
import { kvStore } from "../../database/quills/schema/kv";
import type { Database } from "../framework/define-route";
import { z } from "../../openapi";
import type { AiErrorCode, Usage } from "./provider";

// An assistant run is one AI request that a worker answers: a copilot question, a translation,
// a preview or a widget answer. The route stores it in kv_store for a day; the worker reads it,
// calls the provider outside any transaction, and writes the answer back in a new one.

export const RUN_KINDS = [
  "copilot",
  "translate_message",
  "attribute_preview",
  "ticket_fields",
  "kb_ask",
  "reply_suggestion",
] as const;
export type RunKind = (typeof RUN_KINDS)[number];
const RUN_TTL_MS = 24 * 60 * 60 * 1000;
const key = (id: string) => `assistant:run:${id}`;

const citation = z.object({
  type: z
    .enum(["article", "snippet", "document", "webpage", "post", "changelog"])
    .openapi({
      description:
        "The source's kind: a help center article, an assistant snippet, an assistant document, a web source page or a feedback post",
      example: "article",
    }),
  id: z.string().openapi({
    description: "The source's ID",
    example: "article_01m8rxfrbhfzr9r837k90wcggm",
  }),
  title: z.string().openapi({
    description: "The source's title",
    example: "How refunds work",
  }),
});
const suggestion = z.object({
  key: z.string().openapi({
    description: "The attribute or ticket field key that the value is for",
    example: "plan",
  }),
  value: z.union([z.string(), z.number(), z.boolean()]).nullable().openapi({
    description: "The suggested value. Null: the AI found no value.",
    example: "enterprise",
  }),
  reason: z.string().nullable().openapi({
    description:
      "The AI's short reason for the value. Null when none was given.",
    example: "The customer mentions their enterprise contract.",
  }),
});
export const runOutput = z
  .object({
    text: z.string().nullable().openapi({
      description:
        "The answer, translation or draft reply text. Null for runs that return values instead.",
      example:
        "You can request a refund within 30 days from Billing > Invoices.",
    }),
    citations: z.array(citation).openapi({
      description:
        "The knowledge sources that the answer used. Empty when none.",
    }),
    proposedActionIds: z.array(z.string()).openapi({
      description:
        "Pending actions that a copilot run proposed for a teammate's approval. Empty for other kinds.",
      example: ["assistant_action_01m8rxfrbhfzr9r837k90wcggm"],
    }),
    values: z.array(suggestion).openapi({
      description:
        "Detected attribute values (attribute_preview) or suggested ticket field values (ticket_fields). Empty for other kinds.",
    }),
  })
  .openapi({ description: "The run's result. Null until the run succeeds." });
export type RunOutput = z.infer<typeof runOutput>;
const stored = z.object({
  kind: z.enum(RUN_KINDS),
  principalId: z.string(),
  status: z.enum(["pending", "succeeded", "failed"]),
  input: z.record(z.string(), z.unknown()),
  output: runOutput.nullable(),
  error: z.string().nullable(),
  createdAt: z.string(),
  finishedAt: z.string().nullable(),
});
export type Run = z.infer<typeof stored>;

/** The public shape of a run. The input stays on the server. */
export const runSchema = z.object({
  id: z.string().openapi({
    description:
      "The run's ID, a UUID. A run is kept for 24 hours; read it again by this ID until it finishes.",
    example: "8c1f4b2e-5d7a-4e93-b6c0-2a9f7e1d3b58",
  }),
  kind: z.enum(RUN_KINDS).openapi({
    description:
      "What the run does. copilot: a teammate's copilot question. translate_message: a message translation. attribute_preview: an attribute detection preview. ticket_fields: ticket field suggestions. kb_ask: a help center question from the widget. reply_suggestion: a draft reply to the customer.",
    example: "reply_suggestion",
  }),
  status: z.enum(["pending", "succeeded", "failed"]).openapi({
    description:
      "pending: a worker has not answered yet. succeeded: output is set. failed: error is set; a run still pending after 30 minutes reads as failed.",
    example: "pending",
  }),
  output: runOutput.nullable(),
  error: z.string().nullable().openapi({
    description: "Why the run failed. Null unless status is failed.",
    example: null,
  }),
  createdAt: z.string().openapi({
    description: "When the run was created, as an ISO 8601 timestamp",
    example: "2026-11-30T14:05:00.000Z",
  }),
  finishedAt: z.string().nullable().openapi({
    description:
      "When the worker finished the run, as an ISO 8601 timestamp. Null while pending.",
    example: null,
  }),
});
/** A run still pending after this long has failed: its job was lost or ran out of attempts. */
const STALE_MS = 30 * 60 * 1000;
export const runView = (id: string, run: Run): z.input<typeof runSchema> => {
  const stale =
    run.status === "pending" &&
    Date.now() - Date.parse(run.createdAt) > STALE_MS;
  return {
    id,
    kind: run.kind,
    status: stale ? "failed" : run.status,
    output: run.output,
    error: stale
      ? "The assistant did not answer in time. Ask again."
      : run.error,
    createdAt: run.createdAt,
    finishedAt: run.finishedAt,
  };
};

export async function createRun(
  db: Database,
  principalId: string,
  kind: RunKind,
  input: Record<string, unknown>,
) {
  const id = crypto.randomUUID();
  const run: Run = {
    kind,
    principalId,
    status: "pending",
    input,
    output: null,
    error: null,
    createdAt: new Date().toISOString(),
    finishedAt: null,
  };
  await db.insert(kvStore).values({
    workspaceKey: "_",
    key: key(id),
    value: run,
    expiresAt: new Date(Date.now() + RUN_TTL_MS),
  });
  return { id, run };
}

/** A live run, or undefined when it expired or never existed. `lock` holds it for an update. */
export async function readRun(db: Database, id: string, lock = false) {
  const query = db
    .select({ value: kvStore.value })
    .from(kvStore)
    .where(
      and(
        eq(kvStore.workspaceKey, "_"),
        eq(kvStore.key, key(id)),
        gt(kvStore.expiresAt, sql`now()`),
      ),
    );
  const [row] = await (lock ? query.for("update") : query);
  const run = stored.safeParse(row?.value);
  return run.success ? run.data : undefined;
}

/** Stores a run's outcome. Only a pending run changes; a repeat returns false. */
export async function finishRun(
  db: Database,
  id: string,
  outcome:
    | { status: "succeeded"; output: RunOutput }
    | { status: "failed"; error: string },
) {
  const run = await readRun(db, id, true);
  if (!run || run.status !== "pending") return false;
  await db
    .update(kvStore)
    .set({
      value: {
        ...run,
        status: outcome.status,
        output: outcome.status === "succeeded" ? outcome.output : null,
        error: outcome.status === "failed" ? outcome.error : null,
        finishedAt: new Date().toISOString(),
      } satisfies Run,
    })
    .where(and(eq(kvStore.workspaceKey, "_"), eq(kvStore.key, key(id))));
  return true;
}

/** One ai_usage_log row per provider call. `error` is the fixed failure code, never provider text. */
export type UsageEntry = {
  step: string;
  callType: "chat_completion" | "embedding";
  usage?: Usage;
  error?: AiErrorCode;
  postId?: string;
  conversationId?: string;
  metadata?: Record<string, string | number | boolean | string[]>;
};
export async function logUsage(db: Database, entries: UsageEntry[]) {
  if (!entries.length) return;
  const { estimateCallCostUsd } = await import("./budget");
  await db.insert(aiUsageLog).values(
    entries.map((entry) => ({
      pipelineStep: entry.step.slice(0, 30),
      callType: entry.callType,
      model: (entry.usage?.model ?? "unknown").slice(0, 100),
      postId: entry.postId as never,
      conversationId: entry.conversationId as never,
      inputTokens: entry.usage?.inputTokens ?? 0,
      outputTokens: entry.usage?.outputTokens ?? 0,
      totalTokens: entry.usage?.totalTokens ?? 0,
      costUsd: costOf(entry.usage),
      estimatedCostUsd: estimateCallCostUsd(entry.usage),
      durationMs: entry.usage?.durationMs ?? 0,
      status: entry.error ? "error" : "success",
      error: entry.error ?? null,
      metadata: entry.metadata ?? null,
    })),
  );
}
