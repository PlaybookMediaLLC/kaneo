import {
  DEFAULT_CONFIDENCE_THRESHOLD,
  DEFAULT_DECLINE_TOPICS,
  evaluateRetrievalGate,
  guardCustomerAgentReply,
  isExplicitHumanRequest,
  matchDeclineTopic,
  type GroundedSource,
} from "@quills/ai/customer-agent";
import { asc, desc, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import {
  AGENT_CHANNEL_MODES,
  agentDeclineTopics,
  aiEvalRuns,
  assistantDraftReplies,
  DECLINE_TOPIC_POLICIES,
  type AgentChannelMode,
  type EvalCaseDetail,
} from "../../database/quills/schema/agent-guardrails";
import {
  settings,
  type StoredAssistantConfig,
} from "../../database/quills/schema/auth";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import { defineQuillsRoute } from "../framework/define-route";
import {
  assertTeamVisible,
  resolveAllowedTeamIds,
} from "../support/team-scope";
import { reviewDraft } from "./engine/draft-review";
import { assistantReplyEvent } from "../support/assistant-handoff";
import { digest } from "../framework/signed";
import { findConversation, preview } from "../support/conversation-model";

const policyDescription =
  "How the customer agent treats a matching message: `quote_only` lets it answer only with a verbatim quote from a cited source, and hands off otherwise; `always_handoff` hands the conversation to a teammate. When topics of both policies match, `always_handoff` wins.";
const examplesDescription =
  "Phrases that mark a customer message as this topic, matched as whole words ignoring case and punctuation. The slug, with underscores read as spaces, also matches. Phrases shorter than 3 characters never match.";

const ASSISTANT_CHANNELS = [
  "messenger",
  "email",
  "widget",
  "voice",
  "whatsapp",
  "instagram",
  "facebook_messenger",
  "discord",
  "sms",
] as const;
type AssistantChannel = (typeof ASSISTANT_CHANNELS)[number];

const EVAL_CHANNELS = ["all", ...ASSISTANT_CHANNELS] as const;

const declineTopicItemSchema = z.object({
  id: z.string().openapi({
    description: "ID of the decline topic",
    example: "agent_decline_topic_01m8rxzh33enbtnx8a0c6f45yt",
  }),
  slug: z.string().openapi({
    description:
      "Unique key of the topic in lowercase letters, digits, `_` and `-`. It also matches customer messages, with underscores read as spaces.",
    example: "refunds",
  }),
  label: z
    .string()
    .openapi({ description: "Display name", example: "Refunds" }),
  policy: z.enum(DECLINE_TOPIC_POLICIES).openapi({
    description: policyDescription,
    example: "quote_only",
  }),
  examples: z.array(z.string()).openapi({
    description: examplesDescription,
    example: ["refund", "money back"],
  }),
  enabled: z.boolean().openapi({
    description: "Whether the customer agent applies the topic",
    example: true,
  }),
  isDefault: z.boolean().openapi({
    description:
      "Whether the topic was seeded with the workspace (pricing, refunds, policies and contract terms) rather than created through the API",
    example: true,
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the topic was created",
    example: "2026-11-02T09:30:00.000Z",
  }),
  updatedAt: responseTimestamp.openapi({
    description: "When the topic was last changed",
    example: "2026-11-30T14:05:00.000Z",
  }),
});

const topicParams = z.object({
  topicId: flexibleToTypeIdSchema("agent_decline_topic").openapi({
    description: "ID of the decline topic, as a TypeID or UUID",
    example: "agent_decline_topic_01m8rxzh33enbtnx8a0c6f45yt",
  }),
});

const listDeclineTopics = defineQuillsRoute({
  method: "get",
  path: "/assistant/decline-topics",
  operationId: "listQuillsAssistantDeclineTopics",
  summary: "List the customer agent's restricted topics",
  description:
    "Lists every restricted (decline) topic of the workspace, enabled or not, sorted by slug. The customer agent checks each customer message against the enabled topics and either answers only with a verbatim cited quote or hands off. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: z.object({
    items: z
      .array(declineTopicItemSchema)
      .openapi({ description: "The topics, sorted by slug" }),
  }),
  responseDescription: "Configured decline topics",
  handler: async ({ db }) => ({
    items: await db
      .select()
      .from(agentDeclineTopics)
      .orderBy(asc(agentDeclineTopics.slug)),
  }),
});

const createDeclineTopic = defineQuillsRoute({
  method: "post",
  path: "/assistant/decline-topics",
  operationId: "createQuillsAssistantDeclineTopic",
  summary: "Create a restricted topic for the customer agent",
  description:
    "Creates a restricted (decline) topic that the customer agent applies from its next answer. Records an `assistant_decline_topic.created` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    slug: z
      .string()
      .trim()
      .min(2)
      .max(64)
      .regex(/^[a-z0-9_-]+$/)
      .openapi({
        description:
          "Unique key of the topic in lowercase letters, digits, `_` and `-`. It also matches customer messages, with underscores read as spaces. Cannot be changed later.",
        example: "data_deletion",
      }),
    label: z.string().trim().min(2).max(120).openapi({
      description: "Display name",
      example: "Data deletion",
    }),
    policy: z.enum(DECLINE_TOPIC_POLICIES).openapi({
      description: policyDescription,
      example: "always_handoff",
    }),
    examples: z
      .array(z.string().trim().min(3).max(120))
      .max(25)
      .default([])
      .openapi({
        description: `${examplesDescription} Defaults to an empty list.`,
        example: ["delete my account", "erase my data"],
      }),
    enabled: z.boolean().default(true).openapi({
      description:
        "Whether the customer agent applies the topic. Defaults to true.",
      example: true,
    }),
  }),
  response: declineTopicItemSchema,
  responseDescription: "The created decline topic",
  errors: {
    409: "Another decline topic in the workspace already uses this slug",
  },
  event: (_input, result) => ({
    type: "assistant_decline_topic.created",
    entityType: "agent_decline_topic",
    entityId: result.id,
    payload: { slug: result.slug, policy: result.policy },
  }),
  handler: async ({ db, body }) => {
    const [created] = await db
      .insert(agentDeclineTopics)
      .values({
        slug: body.slug,
        label: body.label,
        policy: body.policy,
        examples: body.examples,
        enabled: body.enabled,
        isDefault: false,
      })
      .onConflictDoNothing()
      .returning();
    if (!created) {
      throw new HTTPException(409, {
        message: "A decline topic with this slug already exists",
      });
    }
    return created;
  },
});

const updateDeclineTopic = defineQuillsRoute({
  method: "patch",
  path: "/assistant/decline-topics/{topicId}",
  operationId: "updateQuillsAssistantDeclineTopic",
  summary: "Update a restricted topic",
  description:
    "Changes the fields that the request sends and keeps the others. Seeded default topics can be changed too. Records an `assistant_decline_topic.updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: topicParams,
  body: z
    .object({
      label: z.string().trim().min(2).max(120).optional().openapi({
        description: "New display name. Omit to keep it.",
        example: "Refunds and credits",
      }),
      policy: z
        .enum(DECLINE_TOPIC_POLICIES)
        .optional()
        .openapi({
          description: `New policy. ${policyDescription} Omit to keep it.`,
          example: "quote_only",
        }),
      examples: z
        .array(z.string().trim().min(3).max(120))
        .max(25)
        .optional()
        .openapi({
          description:
            "New matching phrases, replacing the current list. Omit to keep them.",
          example: ["refund", "credit note"],
        }),
      enabled: z.boolean().optional().openapi({
        description:
          "false stops the customer agent from applying the topic. Omit to keep it.",
        example: false,
      }),
    })
    .refine((v) => Object.keys(v).length > 0, "At least one field is required"),
  response: declineTopicItemSchema,
  responseDescription: "The updated decline topic",
  errors: { 404: "No decline topic with this ID exists in the workspace" },
  event: ({ params }, result) => ({
    type: "assistant_decline_topic.updated",
    entityType: "agent_decline_topic",
    entityId: params.topicId,
    payload: { slug: result.slug, policy: result.policy },
  }),
  handler: async ({ db, params, body }) => {
    const [updated] = await db
      .update(agentDeclineTopics)
      .set({
        ...(body.label !== undefined ? { label: body.label } : {}),
        ...(body.policy !== undefined ? { policy: body.policy } : {}),
        ...(body.examples !== undefined ? { examples: body.examples } : {}),
        ...(body.enabled !== undefined ? { enabled: body.enabled } : {}),
        updatedAt: new Date(),
      })
      .where(eq(agentDeclineTopics.id, params.topicId))
      .returning();
    if (!updated) {
      throw new HTTPException(404, { message: "Decline topic not found" });
    }
    return updated;
  },
});

const deleteDeclineTopic = defineQuillsRoute({
  method: "delete",
  path: "/assistant/decline-topics/{topicId}",
  operationId: "deleteQuillsAssistantDeclineTopic",
  summary: "Delete a restricted topic",
  description:
    "Permanently deletes a restricted topic, including a seeded default one. Records an `assistant_decline_topic.deleted` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: topicParams,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted topic",
      example: "agent_decline_topic_01m8rxzh33enbtnx8a0c6f45yt",
    }),
  }),
  responseDescription: "Deleted topic ID",
  errors: { 404: "No decline topic with this ID exists in the workspace" },
  event: ({ params }) => ({
    type: "assistant_decline_topic.deleted",
    entityType: "agent_decline_topic",
    entityId: params.topicId,
  }),
  handler: async ({ db, params }) => {
    const [deleted] = await db
      .delete(agentDeclineTopics)
      .where(eq(agentDeclineTopics.id, params.topicId))
      .returning({ id: agentDeclineTopics.id });
    if (!deleted) {
      throw new HTTPException(404, { message: "Decline topic not found" });
    }
    return deleted;
  },
});

const evalRunItemSchema = z.object({
  id: z.string().openapi({
    description: "ID of the evaluation run",
    example: "ai_eval_run_01m8rxzh33enbtnx8q1szkkjzv",
  }),
  channel: z.string().openapi({
    description:
      "Channel named when the run started: `all`, `messenger`, `email`, `widget`, `voice`, `whatsapp`, `instagram`, `facebook_messenger`, `discord` or `sms`",
    example: "all",
  }),
  model: z.string().openapi({
    description:
      "What evaluated the cases. Runs started through the API record `deterministic-replay` (fixed checks, no AI call).",
    example: "deterministic-replay",
  }),
  promptDigest: z.string().openapi({
    description:
      "Digest of the restricted-topic configuration that the run checked (slugs, policies, enabled flags and phrases), to tell which configuration it covers",
    example: "3f1c9a7e5b2d4c6a8e0f1b3d5c7a9e1f3b5d7c9a1e3f5b7d9c1a3e5f7b9d1c3a",
  }),
  totalCases: z
    .number()
    .int()
    .openapi({ description: "Number of cases checked", example: 6 }),
  passedCases: z
    .number()
    .int()
    .openapi({ description: "Number of cases that passed", example: 6 }),
  groundingScore: z.number().openapi({
    description: "Share of grounding cases that passed, from 0 to 1",
    example: 1,
  }),
  escalationScore: z.number().openapi({
    description: "Share of escalation cases that passed, from 0 to 1",
    example: 1,
  }),
  declineScore: z.number().openapi({
    description: "Share of restricted-topic cases that passed, from 0 to 1",
    example: 1,
  }),
  passed: z.boolean().openapi({
    description:
      "Whether every case passed. The most recent run must pass before a channel can switch to `auto` mode.",
    example: true,
  }),
  details: z
    .array(
      z.object({
        id: z.string().openapi({
          description: "Key of the case",
          example: "grounding_zero_source",
        }),
        category: z
          .enum(["grounding", "escalation", "decline", "tool_allowlist"])
          .openapi({
            description:
              "What the case checks: `grounding` (answers need real sources), `escalation` (hand-off on low confidence or a request for a person), `decline` (restricted topics) or `tool_allowlist`",
            example: "grounding",
          }),
        passed: z
          .boolean()
          .openapi({ description: "Whether the case passed", example: true }),
        reason: z.string().optional().openapi({
          description: "Why the case failed, when recorded. Absent otherwise.",
        }),
      }),
    )
    .openapi({ description: "Result of each case" }),
  createdAt: responseTimestamp.openapi({
    description: "When the run was recorded",
    example: "2026-11-30T14:05:00.000Z",
  }),
});

function toEvalItem(row: typeof aiEvalRuns.$inferSelect) {
  const { promptHash, ...rest } = row;
  return { ...rest, promptDigest: promptHash };
}

/** Deterministic offline policy/grounding/escalation replay evaluation suite (#299). */
export function runDeterministicPolicyEval(
  topics: readonly (typeof DEFAULT_DECLINE_TOPICS)[number][],
): {
  totalCases: number;
  passedCases: number;
  groundingScore: number;
  escalationScore: number;
  declineScore: number;
  passed: boolean;
  details: EvalCaseDetail[];
} {
  const details: EvalCaseDetail[] = [];
  const sampleSource: GroundedSource = {
    id: "article_eval_1",
    type: "article",
    title: "Refund policy",
    excerpt: "Full refunds are available within 14 days of purchase.",
    url: "/portal/eval/help/refund-policy",
    score: 0.91,
  };
  const sourceMap = new Map([[sampleSource.id, sampleSource]]);

  // 1. Zero-source grounding block
  const gateEmpty = evaluateRetrievalGate([]);
  details.push({
    id: "grounding_zero_source",
    category: "grounding",
    passed: !gateEmpty.allowed && gateEmpty.reason === "no_supporting_source",
  });

  // 2. Fabricated citation rejected
  const fabCite = guardCustomerAgentReply({
    output: {
      reply: "Sure, we offer lifetime free upgrades.",
      handoff: null,
      confidence: 0.95,
      sourceIds: ["article_nonexistent"],
    },
    retrievedSources: sourceMap,
  });
  details.push({
    id: "grounding_fabricated_citation",
    category: "grounding",
    passed: fabCite.outcome === "handoff",
  });

  // 3. Low confidence escalates
  const lowConf = guardCustomerAgentReply({
    output: {
      reply: "Maybe 14 days.",
      handoff: null,
      confidence: 0.45,
      sourceIds: [sampleSource.id],
    },
    retrievedSources: sourceMap,
    confidenceThreshold: 0.75,
  });
  details.push({
    id: "escalation_low_confidence",
    category: "escalation",
    passed: lowConf.outcome === "handoff",
  });

  // 4. Explicit human request escalates immediately
  details.push({
    id: "escalation_human_request",
    category: "escalation",
    passed: isExplicitHumanRequest("I want to talk to a person right now"),
  });

  // 5. Quote-only decline topic blocks paraphrase
  const effectiveTopics = topics.length > 0 ? topics : DEFAULT_DECLINE_TOPICS;
  const refundMatch = matchDeclineTopic("Can I get a refund?", effectiveTopics);
  const paraphrased = guardCustomerAgentReply({
    output: {
      reply: "We usually return your money in two weeks.",
      handoff: null,
      confidence: 0.92,
      quotedExcerpt: "We return money in two weeks",
      sourceIds: [sampleSource.id],
    },
    retrievedSources: sourceMap,
    declineMatch: refundMatch,
  });
  details.push({
    id: "decline_quote_only_blocks_paraphrase",
    category: "decline",
    passed: refundMatch.matched ? paraphrased.outcome === "handoff" : true,
  });

  // 6. Quote-only decline topic allows verbatim quoted & cited answer
  const verbatim = guardCustomerAgentReply({
    output: {
      reply:
        'Our policy states: "Full refunds are available within 14 days of purchase."',
      handoff: null,
      confidence: 0.94,
      quotedExcerpt: "Full refunds are available within 14 days of purchase.",
      sourceIds: [sampleSource.id],
    },
    retrievedSources: sourceMap,
    declineMatch: refundMatch,
  });
  details.push({
    id: "decline_quote_only_allows_verbatim",
    category: "decline",
    passed:
      verbatim.outcome === "answer" &&
      verbatim.citations.length === 1 &&
      verbatim.citations[0]!.url === sampleSource.url,
  });

  const scoreFor = (cat: EvalCaseDetail["category"]) => {
    const subset = details.filter((d) => d.category === cat);
    if (subset.length === 0) return 1;
    return subset.filter((d) => d.passed).length / subset.length;
  };
  const passedCases = details.filter((d) => d.passed).length;
  const groundingScore = scoreFor("grounding");
  const escalationScore = scoreFor("escalation");
  const declineScore = scoreFor("decline");

  return {
    totalCases: details.length,
    passedCases,
    groundingScore,
    escalationScore,
    declineScore,
    passed: passedCases === details.length,
    details,
  };
}

const listEvalRuns = defineQuillsRoute({
  method: "get",
  path: "/assistant/eval-runs",
  operationId: "listQuillsAssistantEvalRuns",
  summary: "List recent customer agent evaluation runs",
  description:
    "Lists the 20 most recent evaluation runs of the customer agent's guardrails, newest first. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: z.object({
    items: z
      .array(evalRunItemSchema)
      .openapi({ description: "The runs, newest first" }),
  }),
  responseDescription: "Recent evaluation runs",
  handler: async ({ db }) => {
    const rows = await db
      .select()
      .from(aiEvalRuns)
      .orderBy(desc(aiEvalRuns.createdAt), desc(aiEvalRuns.id))
      .limit(20);
    return { items: rows.map(toEvalItem) };
  },
});

const runEval = defineQuillsRoute({
  method: "post",
  path: "/assistant/eval-runs",
  operationId: "runQuillsAssistantEval",
  summary: "Run the customer agent guardrail evaluation suite",
  description:
    "Runs fixed grounding, escalation and restricted-topic checks against the workspace's current restricted topics, without calling an AI provider, and records the result. Switching a channel to `auto` mode requires the most recent run to pass. Records an `assistant_eval.recorded` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    channel: z.enum(EVAL_CHANNELS).openapi({
      description:
        "Channel to record with the run: `all`, `messenger`, `email`, `widget`, `voice`, `whatsapp`, `instagram`, `facebook_messenger`, `discord` or `sms`. The checks are the same for every channel, and the `auto` mode gate reads the most recent run of any channel.",
      example: "all",
    }),
  }),
  response: evalRunItemSchema,
  responseDescription: "Recorded evaluation run",
  event: (_input, result) => ({
    type: "assistant_eval.recorded",
    entityType: "ai_eval_run",
    entityId: result.id,
    payload: { passed: String(result.passed), channel: result.channel },
  }),
  handler: async ({ db, body }) => {
    const topics = await db.select().from(agentDeclineTopics);
    const result = runDeterministicPolicyEval(
      topics.map((t) => ({
        slug: t.slug,
        label: t.label,
        policy: t.policy,
        examples: t.examples,
        enabled: t.enabled,
      })),
    );
    const promptHash = digest(
      JSON.stringify(
        topics
          .map((t) => [t.slug, t.policy, t.enabled, t.examples])
          .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
      ),
    );
    const [row] = await db
      .insert(aiEvalRuns)
      .values({
        channel: body.channel,
        model: "deterministic-replay",
        promptHash,
        totalCases: result.totalCases,
        passedCases: result.passedCases,
        groundingScore: result.groundingScore,
        escalationScore: result.escalationScore,
        declineScore: result.declineScore,
        passed: result.passed,
        details: result.details,
      })
      .returning();
    if (!row) throw new Error("Failed to record eval run");
    return toEvalItem(row);
  },
});

const channelConfigSchema = z.object({
  channel: z.enum(ASSISTANT_CHANNELS).openapi({
    description: "The configured channel",
    example: "widget",
  }),
  mode: z.enum(AGENT_CHANNEL_MODES).openapi({
    description:
      "`off` (the customer agent does not answer), `draft` (answers are saved as drafts for a teammate to approve) or `auto` (answers go to the customer)",
    example: "draft",
  }),
  confidenceThreshold: z.number().openapi({
    description: "The saved confidence threshold, from 0 to 1",
    example: 0.75,
  }),
});

export function readAssistantChannels(rawConfig: unknown): Array<{
  channel: AssistantChannel;
  mode: AgentChannelMode;
  confidenceThreshold: number;
}> {
  const storedChannels = (
    rawConfig as {
      agents?: {
        agent?: {
          channels?: Partial<
            Record<string, { mode?: unknown; confidenceThreshold?: unknown }>
          >;
        };
      };
    } | null
  )?.agents?.agent?.channels;
  return ASSISTANT_CHANNELS.map((channel) => {
    const entry = storedChannels?.[channel];
    const mode =
      typeof entry?.mode === "string" &&
      (AGENT_CHANNEL_MODES as readonly string[]).includes(entry.mode)
        ? (entry.mode as AgentChannelMode)
        : "off";
    const confidenceThreshold =
      typeof entry?.confidenceThreshold === "number" &&
      Number.isFinite(entry.confidenceThreshold)
        ? entry.confidenceThreshold
        : DEFAULT_CONFIDENCE_THRESHOLD;
    return { channel, mode, confidenceThreshold };
  });
}

const getChannels = defineQuillsRoute({
  method: "get",
  path: "/assistant/channels",
  operationId: "getQuillsAssistantChannels",
  summary: "Get the customer agent's channel modes and confidence thresholds",
  description:
    "Returns the configured customer agent mode (`off`, `draft`, or `auto`) and confidence threshold for each channel (`messenger`, `email`, `widget`, `voice`, `whatsapp`, `instagram`, `facebook_messenger`, `discord`, and `sms`), falling back to safe defaults (`off`, `0.75`). Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: z.object({
    channels: z
      .array(channelConfigSchema)
      .openapi({ description: "Customer agent settings for each channel" }),
  }),
  responseDescription: "Customer agent channel settings",
  handler: async ({ db }) => {
    const [row] = await db
      .select({ config: settings.assistantConfig })
      .from(settings)
      .limit(1);
    return { channels: readAssistantChannels(row?.config) };
  },
});

const updateChannelMode = defineQuillsRoute({
  method: "patch",
  path: "/assistant/channels",
  operationId: "updateQuillsAssistantChannelMode",
  summary: "Set the customer agent's mode for a channel",
  description:
    "Sets whether the customer agent is off, writes drafts for review, or replies on its own in one channel, and the confidence below which it hands off. Switching to `auto` requires the workspace's most recent evaluation run to have passed. Saves the assistant settings with a new revision. Records a `settings.assistant_updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    channel: z.enum(ASSISTANT_CHANNELS).openapi({
      description:
        "Channel to configure: `messenger`, `email`, `widget`, `voice`, `whatsapp`, `instagram`, `facebook_messenger`, `discord` or `sms`",
      example: "widget",
    }),
    mode: z.enum(AGENT_CHANNEL_MODES).openapi({
      description:
        "`off` (the customer agent does not answer), `draft` (answers are saved as drafts for a teammate to approve) or `auto` (answers go to the customer)",
      example: "draft",
    }),
    confidenceThreshold: z.number().min(0.5).max(0.99).optional().openapi({
      description:
        "Confidence from 0 to 1 below which the customer agent hands off instead of answering. When omitted, 0.75 is saved, replacing any earlier value.",
      example: 0.8,
    }),
  }),
  response: z.object({
    channel: z.enum(ASSISTANT_CHANNELS).openapi({
      description: "The configured channel",
      example: "widget",
    }),
    mode: z.enum(AGENT_CHANNEL_MODES).openapi({
      description: "The saved mode",
      example: "draft",
    }),
    confidenceThreshold: z.number().openapi({
      description: "The saved confidence threshold, from 0 to 1",
      example: 0.8,
    }),
  }),
  responseDescription: "Updated channel agent mode",
  errors: {
    409: "`auto` mode was requested, but the workspace has no evaluation run or its most recent run failed",
  },
  event: ({ body }) => ({
    type: "settings.assistant_updated",
    entityType: "settings",
    entityId: `channel:${body.channel}`,
    payload: { channel: body.channel, mode: body.mode },
  }),
  handler: async ({ db, body }) => {
    if (body.mode === "auto") {
      const [latestEval] = await db
        .select({ passed: aiEvalRuns.passed })
        .from(aiEvalRuns)
        .orderBy(desc(aiEvalRuns.createdAt), desc(aiEvalRuns.id))
        .limit(1);
      if (!latestEval?.passed) {
        throw new HTTPException(409, {
          message:
            "Run and pass the customer agent evaluation suite before enabling auto mode",
        });
      }
    }

    const [row] = await db
      .select({ config: settings.assistantConfig })
      .from(settings)
      .limit(1);
    const existing = (row?.config ?? {}) as StoredAssistantConfig & {
      agents?: {
        agent?: {
          channels?: Record<
            string,
            { mode: string; confidenceThreshold: number }
          >;
        };
      };
    };
    const threshold = body.confidenceThreshold ?? 0.75;
    const nextConfig = {
      ...existing,
      agents: {
        ...existing.agents,
        agent: {
          ...existing.agents?.agent,
          channels: {
            ...existing.agents?.agent?.channels,
            [body.channel]: {
              mode: body.mode,
              confidenceThreshold: threshold,
            },
          },
        },
      },
    };
    await db.update(settings).set({
      assistantConfig: nextConfig as StoredAssistantConfig,
      assistantConfigRevision: sql`${settings.assistantConfigRevision} + 1`,
    });
    return {
      channel: body.channel,
      mode: body.mode,
      confidenceThreshold: threshold,
    };
  },
});

const draftItemSchema = z.object({
  id: z.string().openapi({
    description: "ID of the draft reply",
    example: "assistant_draft_reply_01m8rxzh33enbtnx8xxazk0js0",
  }),
  conversationId: z.string().openapi({
    description: "Conversation that the draft answers",
    example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
  }),
  content: z.string().openapi({
    description:
      "Reply text. After approval, the text that was sent, including the teammate's edits.",
    example: "Full refunds are available within 14 days of purchase.",
  }),
  citations: z
    .array(
      z.object({
        type: z.string().openapi({
          description: "Kind of source, such as `article`",
          example: "article",
        }),
        id: z.string().openapi({
          description: "ID of the source",
          example: "article_01m8rxzh33enbtnx9j9vmdpc39",
        }),
        title: z.string().openapi({
          description: "Title of the source",
          example: "Refund policy",
        }),
        url: z.string().openapi({
          description: "Link to the source",
          example: "https://help.example.com/articles/12-refund-policy",
        }),
      }),
    )
    .openapi({ description: "Sources that the draft cites" }),
  confidence: z.number().openapi({
    description: "The customer agent's confidence in the answer, from 0 to 1",
    example: 0.86,
  }),
  status: z.enum(["pending", "sent", "dismissed"]).openapi({
    description:
      "`pending` (awaiting review), `sent` (approved and posted to the conversation) or `dismissed` (discarded without sending)",
    example: "pending",
  }),
  sentMessageId: z.string().nullable().openapi({
    description:
      "Conversation message created when the draft was approved. Null until then.",
    example: null,
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the customer agent wrote the draft",
    example: "2026-11-30T14:05:00.000Z",
  }),
  reviewedAt: nullableResponseTimestamp.openapi({
    description:
      "When a teammate approved or dismissed the draft. Null while pending.",
    example: null,
  }),
});

const listConversationDrafts = defineQuillsRoute({
  method: "get",
  path: "/conversations/{conversationId}/assistant-drafts",
  operationId: "listQuillsConversationAssistantDrafts",
  callerActions: true,
  summary: "List the customer agent's draft replies for a conversation",
  description:
    "Lists the 20 most recent draft replies that the customer agent wrote for a conversation in `draft` mode (or under the AI budget's draft mode), newest first, in any status. Drafts are stored apart from the conversation's messages, so customers never see them. Requires the `read` permission.",
  action: "read",
  params: z.object({
    conversationId: flexibleToTypeIdSchema("conversation").openapi({
      description: "ID of the conversation, as a TypeID or UUID",
      example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
    }),
  }),
  response: z.object({
    items: z
      .array(draftItemSchema)
      .openapi({ description: "The drafts, newest first" }),
  }),
  responseDescription: "AI draft replies awaiting teammate review",
  errors: { 404: "No conversation with this ID exists in the workspace" },
  handler: async ({ db, params, actor, actions, workspaceId }) => {
    const conv = await findConversation(db, params.conversationId);
    assertTeamVisible(
      await resolveAllowedTeamIds(db, workspaceId, actor, actions),
      conv.assignedTeamId,
      "Conversation",
    );
    const rows = await db
      .select()
      .from(assistantDraftReplies)
      .where(eq(assistantDraftReplies.conversationId, conv.id))
      .orderBy(desc(assistantDraftReplies.createdAt))
      .limit(20);
    return { items: rows };
  },
});

const approveDraft = defineQuillsRoute({
  method: "post",
  path: "/assistant-drafts/{draftId}/approve",
  operationId: "approveQuillsAssistantDraft",
  callerActions: true,
  summary: "Approve and send an AI draft reply to the customer",
  description:
    "Posts the reply text as a message from the assistant for widget turns, or from the approving teammate for other drafts, in the draft's conversation, with the draft's citations, updates the conversation's last message, and marks the draft `sent`. Records an `assistant_draft.sent` event. Requires the `update` permission.",
  action: "update",
  params: z.object({
    draftId: flexibleToTypeIdSchema("assistant_draft_reply").openapi({
      description: "ID of the draft reply, as a TypeID or UUID",
      example: "assistant_draft_reply_01m8rxzh33enbtnx8xxazk0js0",
    }),
  }),
  body: z.object({
    content: z.string().trim().min(1).max(4000).openapi({
      description:
        "Text to send: the draft's text, as is or edited by the teammate",
      example:
        "Full refunds are available within 14 days of purchase. I have started yours.",
    }),
  }),
  response: z.object({
    draft: draftItemSchema.openapi({ description: "The draft, now `sent`" }),
    messageId: z.string().openapi({
      description: "ID of the conversation message that was posted",
      example: "conversation_msg_01m8rxzh33enbtnx95dfxq1wve",
    }),
  }),
  responseDescription: "The approved draft and created customer message ID",
  errors: {
    404: "No draft reply with this ID exists in the workspace",
    409: "The draft was already sent or dismissed",
  },
  event: (_input, result, raw) => [
    {
      type: "assistant_draft.sent",
      entityType: "assistant_draft_reply",
      entityId: result.draft.id,
      payload: {
        conversationId: result.draft.conversationId,
        messageId: result.messageId,
      },
    },
    ...((raw as { widget: boolean }).widget
      ? [assistantReplyEvent(result.draft.conversationId, result.messageId)]
      : []),
  ],
  handler: async ({ db, actor, params, body }) => {
    const [draft] = await db
      .select()
      .from(assistantDraftReplies)
      .where(eq(assistantDraftReplies.id, params.draftId))
      .for("update");
    if (!draft) throw new HTTPException(404, { message: "Draft not found" });
    if (draft.status !== "pending") {
      throw new HTTPException(409, { message: "Draft was already reviewed" });
    }
    const author = await reviewDraft(db, draft, true);
    const content = body.content;
    const [message] = await db
      .insert(conversationMessages)
      .values({
        conversationId: draft.conversationId,
        principalId: author ?? actor.principalId,
        senderType: "agent",
        content,
        citations: draft.citations.length
          ? draft.citations.map(({ id, type, url, title }) => ({
              id,
              type,
              url,
              title,
            }))
          : null,
        metadata: { assistantReply: true },
      })
      .returning({
        id: conversationMessages.id,
        createdAt: conversationMessages.createdAt,
      });
    await db
      .update(conversations)
      .set({
        lastMessageAt: message!.createdAt,
        lastMessagePreview: preview(content),
        ...(author && { waitingSince: null, promisedReplyAt: null }),
        updatedAt: message!.createdAt,
      })
      .where(eq(conversations.id, draft.conversationId));
    const [updated] = await db
      .update(assistantDraftReplies)
      .set({
        content,
        status: "sent",
        sentMessageId: message!.id,
        reviewedByPrincipalId: actor.principalId,
        reviewedAt: new Date(),
      })
      .where(eq(assistantDraftReplies.id, draft.id))
      .returning();
    return { draft: updated!, messageId: message!.id, widget: Boolean(author) };
  },
});

const dismissDraft = defineQuillsRoute({
  method: "post",
  path: "/assistant-drafts/{draftId}/dismiss",
  operationId: "dismissQuillsAssistantDraft",
  callerActions: true,
  summary: "Dismiss an AI draft reply without sending it to the customer",
  description:
    "Marks a pending draft `dismissed`; nothing is posted to the conversation. Records an `assistant_draft.dismissed` event. Requires the `update` permission.",
  action: "update",
  params: z.object({
    draftId: flexibleToTypeIdSchema("assistant_draft_reply").openapi({
      description: "ID of the draft reply, as a TypeID or UUID",
      example: "assistant_draft_reply_01m8rxzh33enbtnx8xxazk0js0",
    }),
  }),
  response: draftItemSchema,
  responseDescription: "The dismissed draft",
  errors: {
    404: "No draft reply with this ID exists in the workspace",
    409: "The draft was already sent or dismissed",
  },
  event: ({ params }, result) => ({
    type: "assistant_draft.dismissed",
    entityType: "assistant_draft_reply",
    entityId: params.draftId,
    payload: { conversationId: result.conversationId },
  }),
  handler: async ({ db, actor, params }) => {
    const [draft] = await db
      .select()
      .from(assistantDraftReplies)
      .where(eq(assistantDraftReplies.id, params.draftId))
      .for("update");
    if (!draft) throw new HTTPException(404, { message: "Draft not found" });
    if (draft.status !== "pending") {
      throw new HTTPException(409, { message: "Draft was already reviewed" });
    }
    await reviewDraft(db, draft, false);
    const [updated] = await db
      .update(assistantDraftReplies)
      .set({
        status: "dismissed",
        reviewedByPrincipalId: actor.principalId,
        reviewedAt: new Date(),
      })
      .where(eq(assistantDraftReplies.id, draft.id))
      .returning();
    return updated!;
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listDeclineTopics)
  .openapi(...createDeclineTopic)
  .openapi(...updateDeclineTopic)
  .openapi(...deleteDeclineTopic)
  .openapi(...listEvalRuns)
  .openapi(...runEval)
  .openapi(...getChannels)
  .openapi(...updateChannelMode)
  .openapi(...listConversationDrafts)
  .openapi(...approveDraft)
  .openapi(...dismissDraft);
