import { eq, sql } from "drizzle-orm";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import {
  settings,
  type StoredAssistantConfig,
} from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import { normalizeOriginPattern } from "../framework/anti-spam";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { parseJson, record, str } from "./area";

const DEFAULT_BOARDS = [
  {
    slug: "feature-requests",
    name: "Feature Requests",
    description: "Suggest new features and vote on ideas.",
  },
  {
    slug: "bug-reports",
    name: "Bug Reports",
    description: "Report issues so we can fix them quickly.",
  },
] as const;

const DEFAULT_HOME_CARDS = [
  {
    id: "card-chat",
    type: "new_conversation",
    enabled: true,
    audience: "everyone",
    title: "Ask Support",
    subtitle: "Chat with our AI assistant or team",
  },
  {
    id: "card-feedback",
    type: "feedback",
    enabled: true,
    audience: "everyone",
    title: "Share Feedback",
    subtitle: "Request features or vote on ideas",
  },
  {
    id: "card-help",
    type: "article_search",
    enabled: true,
    audience: "everyone",
    title: "Search Help Center",
    subtitle: "Find instant answers in our guides",
  },
];

const DEFAULT_KNOWLEDGE = {
  helpCenter: true,
  posts: true,
  changelog: true,
  documents: true,
  status: true,
};

const randomSecret = () =>
  `wgt_${Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("")}`;

function originFromUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.origin.toLowerCase()
      : null;
  } catch {
    return null;
  }
}

function mergeOrigins(
  existing: unknown,
  websiteUrl: string | undefined,
  extra: readonly string[] | undefined,
): string[] {
  const fromExisting = Array.isArray(existing)
    ? existing.filter((v): v is string => typeof v === "string")
    : [];
  const siteOrigin = originFromUrl(websiteUrl);
  const rawList = [
    ...fromExisting,
    ...(siteOrigin ? [siteOrigin] : []),
    ...(extra ?? []),
  ];
  return Array.from(
    new Set(
      rawList
        .map(normalizeOriginPattern)
        .filter((v): v is string => v !== null),
    ),
  ).slice(0, 50);
}

async function ensureStarterBoards(db: Database): Promise<string[]> {
  const rows = await db
    .insert(boards)
    .values(
      DEFAULT_BOARDS.map((item) => ({
        slug: item.slug,
        name: item.name,
        description: item.description,
      })),
    )
    .onConflictDoNothing()
    .returning({ slug: boards.slug });
  return rows.map((r) => r.slug);
}

function buildQuickAssistantConfig(
  current: StoredAssistantConfig | null,
  assistantName: string | undefined,
  productDescription: string | undefined,
): StoredAssistantConfig {
  const prevAgent = current?.agents?.agent;
  const fallbackKnowledge = {
    ...DEFAULT_KNOWLEDGE,
    pastConversations: false,
    internalNotes: true,
    tickets: false,
  };
  return {
    version: current?.version ?? 1,
    identity: {
      name: assistantName ?? current?.identity?.name ?? "Albus AI",
      avatarUrl: current?.identity?.avatarUrl ?? null,
    },
    agents: {
      workspace: current?.agents?.workspace ?? {
        capabilities: { qa: true },
        knowledge: fallbackKnowledge,
        toolRules: {},
        instructions: "",
        slack: {
          enabled: false,
          respondTo: "mentions",
          allowUnlinkedPublicQa: false,
        },
      },
      agent: {
        enabled: true,
        productDescription:
          productDescription ?? prevAgent?.productDescription ?? "",
        voice: prevAgent?.voice ?? {
          tone: "balanced",
          responseLength: "balanced",
          additionalInstructions: "",
        },
        knowledge: DEFAULT_KNOWLEDGE,
        toolRules: prevAgent?.toolRules ?? {},
      },
      copilot: current?.agents?.copilot ?? {
        capabilities: { qa: true },
        knowledge: fallbackKnowledge,
        toolRules: {},
      },
    },
  };
}

function buildQuickWidgetConfig(
  rawWidgetConfig: string | null,
  input: {
    websiteUrl?: string;
    allowedOrigins?: readonly string[];
    autoRegisterTraits?: boolean;
  },
) {
  const stored = parseJson(rawWidgetConfig);
  const storedHome = record(stored.home);
  const existingCards = Array.isArray(storedHome.cards) ? storedHome.cards : [];
  const defaultBoard = str(stored.defaultBoard) ?? "feature-requests";
  const allowedOrigins = mergeOrigins(
    stored.allowedOrigins,
    input.websiteUrl,
    input.allowedOrigins,
  );
  const autoRegisterTraits = input.autoRegisterTraits ?? true;
  return {
    defaultBoard,
    allowedOrigins,
    autoRegisterTraits,
    json: JSON.stringify({
      ...stored,
      enabled: true,
      defaultBoard,
      replyTime: str(stored.replyTime) ?? "hours",
      allowedOrigins,
      autoRegisterTraits,
      home: {
        ...storedHome,
        cards: existingCards.length > 0 ? existingCards : DEFAULT_HOME_CARDS,
      },
    }),
  };
}

const quickSetupBody = z.object({
  websiteUrl: z
    .string()
    .trim()
    .url()
    .max(500)
    .refine((u) => /^https?:\/\//i.test(u), "URL must be http(s)")
    .optional()
    .openapi({
      description:
        "Your app or marketing site URL; its origin is added to widget allowedOrigins.",
      example: "https://app.example.com",
    }),
  productDescription: z.string().trim().max(1000).optional().openapi({
    description: "Short description of your product for the AI support agent.",
    example: "Acme Cloud is a hosted analytics platform for SaaS teams.",
  }),
  assistantName: z.string().trim().min(1).max(60).optional().openapi({
    description: "Display name for the AI support agent.",
    example: "Acme AI",
  }),
  allowedOrigins: z
    .array(
      z
        .string()
        .min(1)
        .max(253)
        .refine(
          (v) => normalizeOriginPattern(v) !== null,
          "Invalid origin pattern",
        ),
    )
    .max(50)
    .optional()
    .openapi({
      description: "Additional allowed host origins to merge into the widget.",
      example: ["https://*.example.com"],
    }),
  autoRegisterTraits: z.boolean().optional().openapi({
    description:
      "Auto-register unknown verified JWT traits as user attribute definitions (default true in quick setup).",
    example: true,
  }),
});

const quickSetup = defineQuillsRoute({
  method: "post",
  path: "/settings/widget/quick-setup",
  operationId: "quickSetupQuillsWidget",
  summary: "Configure widget, starter boards, and AI support agent in one call",
  description:
    "Turns the widget on with sensible defaults in a single request: ensures a signing secret exists, creates starter feedback boards (`feature-requests`, `bug-reports`) if absent, configures Home cards and reply time, adds the host origin from `websiteUrl`, enables `autoRegisterTraits`, and turns on the customer AI support agent with all knowledge sources enabled. Requires `manage_settings`. Records a `settings.widget_updated` event.",
  action: "manage_settings",
  body: quickSetupBody,
  response: z.object({
    widgetEnabled: z.boolean().openapi({ example: true }),
    secretReady: z.boolean().openapi({ example: true }),
    boardsCreated: z.array(z.string()).openapi({
      description: "Starter board slugs created by this call",
      example: ["feature-requests", "bug-reports"],
    }),
    defaultBoard: z.string().openapi({ example: "feature-requests" }),
    allowedOrigins: z.array(z.string()).openapi({
      example: ["https://app.example.com"],
    }),
    aiAgentEnabled: z.boolean().openapi({ example: true }),
    autoRegisterTraits: z.boolean().openapi({ example: true }),
  }),
  responseDescription: "Summary of the quick-setup configuration applied",
  allowKeys: ["secretReady"],
  event: ({ workspaceId }) => ({
    type: "settings.widget_updated",
    entityType: "settings",
    entityId: workspaceId,
  }),
  handler: async ({ db, body }) => {
    const [row] = await db
      .select({
        id: settings.id,
        widgetConfig: settings.widgetConfig,
        widgetSecret: settings.widgetSecret,
        assistantConfig: settings.assistantConfig,
      })
      .from(settings)
      .limit(1)
      .for("update");
    if (!row) throw new Error("Albus settings were not initialized");

    const boardsCreated = await ensureStarterBoards(db);
    const nextWidget = buildQuickWidgetConfig(row.widgetConfig, body);
    const nextAssistant = buildQuickAssistantConfig(
      row.assistantConfig,
      body.assistantName,
      body.productDescription,
    );

    await db
      .update(settings)
      .set({
        widgetSecret: row.widgetSecret ?? randomSecret(),
        widgetConfig: nextWidget.json,
        assistantConfig: nextAssistant,
        assistantConfigRevision: sql`${settings.assistantConfigRevision} + 1`,
      })
      .where(eq(settings.id, row.id));

    return {
      widgetEnabled: true,
      secretReady: true,
      boardsCreated,
      defaultBoard: nextWidget.defaultBoard,
      allowedOrigins: nextWidget.allowedOrigins,
      aiAgentEnabled: true,
      autoRegisterTraits: nextWidget.autoRegisterTraits,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...quickSetup,
);
