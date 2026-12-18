import { eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import {
  settings,
  type StoredAssistantConfig,
} from "../../database/quills/schema/auth";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { TOOL_POLICY_MODES } from "./ai/tool";
import { channels, schedule, maxTurns, handoffTeamId } from "./widget-settings";
import { widgetPatch } from "./widget-settings";
import { resolveWorkspaceAiConfig } from "./budget";
import { TOOL_NAMES } from "./tools";

// The assistant's identity, voice, knowledge sources and tool rules, in settings.assistant_config.
// One read and one update replace the source's seven per-section update functions.

const MODES = TOOL_POLICY_MODES;
const toolRules = z
  .array(
    z.object({
      tool: z.enum(TOOL_NAMES).openapi({
        description: "The built-in assistant tool that the rule applies to",
        example: "set_conversation_status",
      }),
      mode: z.enum(MODES).openapi({
        description:
          "How the tool may be used. lookup: a read tool runs freely. ask: a write tool proposes a pending action that a teammate approves. auto_write: a write tool applies its change without approval. disabled: the tool is never offered. propose and off are legacy names for ask and disabled.",
        example: "ask",
      }),
    }),
  )
  .max(TOOL_NAMES.length)
  .openapi({
    description:
      "Per-tool usage rules. A tool without a rule uses its default: read tools run as lookup, write tools as ask. A disabled rule always wins.",
  });
const voice = z
  .object({
    tone: z.enum(["friendly", "balanced", "formal"]).openapi({
      description: "Tone that the customer agent writes in",
      example: "friendly",
    }),
    responseLength: z.enum(["concise", "balanced", "detailed"]).openapi({
      description: "How long the customer agent's replies are",
      example: "concise",
    }),
    additionalInstructions: z.string().max(2000).openapi({
      description:
        "Extra instructions added to the customer agent's prompt. Empty string: none.",
      example: "Always greet the customer by first name.",
    }),
  })
  .openapi({
    description:
      "The customer agent's writing style. Unset values read as balanced, balanced and an empty string.",
  });
const agentKnowledge = z
  .object({
    helpCenter: z.boolean().openapi({
      description: "Whether answers may draw on published help center articles",
      example: true,
    }),
    posts: z.boolean().openapi({
      description: "Whether answers may draw on feedback posts",
      example: false,
    }),
    changelog: z.boolean().openapi({
      description: "Whether answers may draw on changelog entries",
      example: false,
    }),
    documents: z.boolean().openapi({
      description:
        "Whether answers may draw on the assistant's documents and snippets",
      example: true,
    }),
    status: z.boolean().openapi({
      description: "Whether answers may draw on the status page",
      example: false,
    }),
  })
  .openapi({
    description:
      "Knowledge sources the customer agent may use. A missing or invalid stored flag reads as false.",
  });
const copilotKnowledge = agentKnowledge
  .extend({
    pastConversations: z.boolean().openapi({
      description: "Whether answers may draw on past conversations",
      example: false,
    }),
    internalNotes: z.boolean().openapi({
      description:
        "Whether the conversation transcript given to the copilot includes internal notes",
      example: true,
    }),
    tickets: z.boolean().openapi({
      description: "Whether answers may draw on tickets",
      example: false,
    }),
  })
  .openapi({
    description:
      "Knowledge sources the teammate copilot may use. A missing or invalid stored flag reads as false.",
  });
const response = z.object({
  revision: z.number().openapi({
    description:
      "Settings revision, increased by one on every update. Send it back on update.",
    example: 7,
  }),
  aiConfigured: z.boolean().openapi({
    description:
      "Whether the instance has an AI provider configured. False: AI features do not run.",
    example: true,
  }),
  embeddingsConfigured: z.boolean().openapi({
    description:
      "Whether the AI provider has an embedding model, which semantic search over knowledge needs",
    example: true,
  }),
  identity: z
    .object({
      name: z.string().openapi({
        description: "Name that the assistant uses for itself. Default: Quinn.",
        example: "Quinn",
      }),
    })
    .openapi({ description: "The assistant's identity" }),
  agent: z
    .object({
      enabled: z.boolean().openapi({
        description:
          "The customer agent answers widget and portal conversations",
        example: true,
      }),
      channels,
      schedule,
      maxTurns,
      handoffTeamId: z.string().nullable().openapi({
        description:
          "Configured escalation team ID or null for automatic routing.",
        example: null,
      }),
      productDescription: z.string().openapi({
        description:
          "Short description of the product, added to the customer agent's prompt. Empty string: none.",
        example: "Acme Cloud is a hosted backup service for small teams.",
      }),
      voice,
      knowledge: agentKnowledge,
      toolRules,
    })
    .openapi({ description: "The customer-facing agent's settings" }),
  copilot: z
    .object({
      qa: z.boolean().openapi({
        description:
          "Whether teammates may ask the copilot questions about a conversation or ticket. Default: true.",
        example: true,
      }),
      knowledge: copilotKnowledge,
      toolRules,
    })
    .openapi({ description: "The teammate copilot's settings" }),
});

type Config = StoredAssistantConfig;
const rules = (stored: Record<string, string> | undefined) =>
  Object.entries(stored ?? {}).flatMap(([tool, mode]) =>
    (TOOL_NAMES as readonly string[]).includes(tool) &&
    (MODES as readonly string[]).includes(mode)
      ? [{ tool, mode }]
      : [],
  ) as z.input<typeof toolRules>;
const pick = <T extends z.ZodObject>(schema: T, value: unknown) =>
  Object.fromEntries(
    Object.entries(schema.shape).map(([name, field]) => [
      name,
      (field as z.ZodType).safeParse((value as Record<string, unknown>)?.[name])
        .data ?? false,
    ]),
  ) as z.output<T>;

/** The stored configuration with defaults for anything missing or invalid. */
export function readConfig(config: Config) {
  const stored = voice.partial().safeParse(config?.agents?.agent?.voice).data;
  return {
    identity: { name: config?.identity?.name || "Quinn" },
    agent: {
      enabled: config?.agents?.agent?.enabled === true,
      channels: channels.safeParse(config?.agents?.agent?.enabledChannels)
        .data ?? ["widget" as const],
      schedule:
        schedule.safeParse(config?.agents?.agent?.schedule).data ?? "always",
      maxTurns: maxTurns.safeParse(config?.agents?.agent?.maxTurns).data ?? 5,
      handoffTeamId:
        handoffTeamId.safeParse(config?.agents?.agent?.handoffTeamId).data ??
        null,
      productDescription:
        typeof config?.agents?.agent?.productDescription === "string"
          ? config.agents.agent.productDescription.slice(0, 1000)
          : "",
      voice: {
        tone: stored?.tone ?? "balanced",
        responseLength: stored?.responseLength ?? "balanced",
        additionalInstructions: stored?.additionalInstructions ?? "",
      },
      knowledge: pick(agentKnowledge, config?.agents?.agent?.knowledge),
      toolRules: rules(config?.agents?.agent?.toolRules),
    },
    copilot: {
      qa: config?.agents?.copilot?.capabilities?.qa !== false,
      knowledge: pick(copilotKnowledge, config?.agents?.copilot?.knowledge),
      toolRules: rules(config?.agents?.copilot?.toolRules),
    },
  };
}

async function load(db: Database) {
  const [row] = await db
    .select({
      config: settings.assistantConfig,
      revision: settings.assistantConfigRevision,
    })
    .from(settings)
    .limit(1);
  if (!row) throw new Error("Albus workspace was not initialized");
  return row;
}
const view = async (
  db: Database,
  row: { config: Config; revision: number },
) => {
  const ai = await resolveWorkspaceAiConfig(db);
  return {
    revision: row.revision,
    aiConfigured: Boolean(ai),
    embeddingsConfigured: Boolean(ai?.embeddingModel),
    ...readConfig(row.config),
  };
};

const getSettings = defineQuillsRoute({
  method: "get",
  path: "/assistant/settings",
  operationId: "getQuillsAssistantSettings",
  summary: "Get the assistant settings",
  description:
    "Returns the assistant's identity, customer-agent voice and knowledge, copilot Q&A and knowledge, and tool rules, with defaults filled in for anything not stored. `aiConfigured` is false when the instance has no AI provider. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response,
  responseDescription: "The assistant settings and their revision",
  handler: async ({ db }) => view(db, await load(db)),
});

const settingsPatch = z.object({
  revision: z.number().int().min(1).max(2147483647).openapi({
    description:
      "The revision from your last read. A different current revision returns 409.",
    example: 7,
  }),
  name: z.string().trim().min(1).max(60).optional().openapi({
    description: "New assistant name. Omit to keep the current name.",
    example: "Quinn",
  }),
  agentEnabled: z.boolean().optional().openapi({
    description:
      "Turns the customer agent on or off for widget and portal conversations. Omit to keep.",
    example: true,
  }),
  agentChannels: channels.optional(),
  agentSchedule: schedule.optional(),
  agentMaxTurns: maxTurns.optional(),
  agentHandoffTeamId: handoffTeamId.optional(),
  agentProductDescription: z.string().trim().max(1000).optional().openapi({
    description:
      "New product description for the customer agent's prompt. Empty string clears it; omit to keep.",
    example: "Acme Cloud is a hosted backup service for small teams.",
  }),
  agentVoice: voice.optional().openapi({
    description: "Replaces the customer agent's voice. Omit to keep.",
  }),
  agentKnowledge: agentKnowledge.optional().openapi({
    description:
      "Replaces the customer agent's knowledge sources. Omit to keep.",
  }),
  agentToolRules: toolRules.optional().openapi({
    description:
      "Replaces all of the customer agent's tool rules. Omit to keep.",
  }),
  copilotQa: z.boolean().optional().openapi({
    description: "Turns copilot Q&A on or off. Omit to keep.",
    example: true,
  }),
  copilotKnowledge: copilotKnowledge.optional().openapi({
    description: "Replaces the copilot's knowledge sources. Omit to keep.",
  }),
  copilotToolRules: toolRules.optional().openapi({
    description: "Replaces all of the copilot's tool rules. Omit to keep.",
  }),
});

function applyPatch(
  row: Awaited<ReturnType<typeof load>>,
  body: z.output<typeof settingsPatch>,
  routing: Awaited<ReturnType<typeof widgetPatch>>,
): Config {
  const current = readConfig(row.config);
  const toMap = (list: z.output<typeof toolRules>) =>
    Object.fromEntries(list.map((rule) => [rule.tool, rule.mode]));
  const agents = row.config?.agents ?? ({} as Config["agents"]);
  return {
    ...row.config,
    identity: {
      avatarUrl: row.config?.identity?.avatarUrl ?? null,
      name: body.name ?? current.identity.name,
    },
    agents: {
      ...agents,
      agent: {
        ...agents.agent,
        ...routing,
        productDescription:
          body.agentProductDescription ?? current.agent.productDescription,
        voice: body.agentVoice ?? current.agent.voice,
        knowledge: body.agentKnowledge ?? current.agent.knowledge,
        toolRules: toMap(body.agentToolRules ?? current.agent.toolRules),
      },
      copilot: {
        ...agents.copilot,
        capabilities: { qa: body.copilotQa ?? current.copilot.qa },
        knowledge: body.copilotKnowledge ?? current.copilot.knowledge,
        toolRules: toMap(body.copilotToolRules ?? current.copilot.toolRules),
      },
    },
  };
}

const updateSettings = defineQuillsRoute({
  method: "patch",
  path: "/assistant/settings",
  operationId: "updateQuillsAssistantSettings",
  summary: "Update the assistant settings",
  description:
    "Updates the assistant settings. Send the revision you read; another writer's change since then returns 409, and a successful update increases the revision by one. Each section you send replaces that section; omitted sections keep their current value. Records a `settings.assistant_updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  body: settingsPatch,
  response,
  responseDescription: "The updated assistant settings",
  errors: {
    404: "The selected handoff team does not exist in this workspace",
    409: "The settings revision changed since you read it; reload and retry",
  },
  event: () => ({
    type: "settings.assistant_updated",
    entityType: "settings",
    entityId: "assistant",
  }),
  handler: async ({ db, body }) => {
    const row = await load(db);
    if (row.revision !== body.revision)
      throw new HTTPException(409, {
        message: "The settings changed since you read them. Reload them.",
      });
    const config = applyPatch(row, body, await widgetPatch(db, body));
    const [updated] = await db
      .update(settings)
      .set({
        assistantConfig: config,
        assistantConfigRevision: sql`${settings.assistantConfigRevision} + 1`,
      })
      .where(eq(settings.assistantConfigRevision, body.revision))
      .returning({
        config: settings.assistantConfig,
        revision: settings.assistantConfigRevision,
      });
    if (!updated)
      throw new HTTPException(409, {
        message: "The settings changed since you read them. Reload them.",
      });
    return view(db, updated);
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getSettings)
  .openapi(...updateSettings);
