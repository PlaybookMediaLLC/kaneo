import { and, count, eq, isNotNull, isNull } from "drizzle-orm";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import { assistantDocuments } from "../../database/quills/schema/assistant";
import { assistantWebSources } from "../../database/quills/schema/assistant-web-sources";
import { boards } from "../../database/quills/schema/boards";
import { helpCenterArticles } from "../../database/quills/schema/kb";
import { userAttributeDefinitions } from "../../database/quills/schema/user-attributes";
import { widgetEnabled } from "../framework/audience";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { bool, parseJson } from "./area";

const checkSchema = z.object({
  id: z.string().openapi({ example: "widget_enabled" }),
  status: z.enum(["pass", "warn", "fail"]).openapi({ example: "pass" }),
  message: z.string().openapi({ example: "Widget is enabled" }),
});

type DiagnosticCheck = z.infer<typeof checkSchema>;

function aiAgentCheck(
  aiAgentEnabled: boolean,
  knowledgeTotal: number,
): DiagnosticCheck {
  if (!aiAgentEnabled) {
    return {
      id: "ai_agent",
      status: "warn",
      message: "AI support agent is off",
    };
  }
  if (knowledgeTotal === 0) {
    return {
      id: "ai_agent",
      status: "warn",
      message:
        "AI support agent enabled — add help articles, docs, or web sources",
    };
  }
  return {
    id: "ai_agent",
    status: "pass",
    message: `AI support agent active with ${knowledgeTotal} knowledge source(s)`,
  };
}

function buildChecks(stats: {
  widgetEnabled: boolean;
  hasSecret: boolean;
  allowedOriginsCount: number;
  boardsCount: number;
  aiAgentEnabled: boolean;
  knowledgeTotal: number;
}): DiagnosticCheck[] {
  return [
    {
      id: "widget_enabled",
      status: stats.widgetEnabled ? "pass" : "fail",
      message: stats.widgetEnabled
        ? "Widget is enabled"
        : "Widget is currently turned off",
    },
    {
      id: "signing_secret",
      status: stats.hasSecret ? "pass" : "warn",
      message: stats.hasSecret
        ? "Signing secret is provisioned for verified user identify"
        : "No signing secret yet — turn the widget on or rotate the secret",
    },
    {
      id: "boards",
      status: stats.boardsCount > 0 ? "pass" : "warn",
      message:
        stats.boardsCount > 0
          ? `${stats.boardsCount} feedback board(s) ready`
          : "No feedback boards yet — run Quick Setup to create defaults",
    },
    {
      id: "allowed_origins",
      status: stats.allowedOriginsCount > 0 ? "pass" : "warn",
      message:
        stats.allowedOriginsCount > 0
          ? `Restricted to ${stats.allowedOriginsCount} allowed origin(s)`
          : "All origins allowed — restrict allowedOrigins before production",
    },
    aiAgentCheck(stats.aiAgentEnabled, stats.knowledgeTotal),
  ];
}

async function queryReadinessCounts(db: Database) {
  const [[boardRow], [articleRow], [docRow], [webRow], [attrRow]] =
    await Promise.all([
      db.select({ n: count() }).from(boards).where(isNull(boards.deletedAt)),
      db
        .select({ n: count() })
        .from(helpCenterArticles)
        .where(
          and(
            isNotNull(helpCenterArticles.publishedAt),
            isNull(helpCenterArticles.deletedAt),
          ),
        ),
      db
        .select({ n: count() })
        .from(assistantDocuments)
        .where(isNull(assistantDocuments.deletedAt)),
      db
        .select({ n: count() })
        .from(assistantWebSources)
        .where(eq(assistantWebSources.enabled, true)),
      db.select({ n: count() }).from(userAttributeDefinitions),
    ]);
  return {
    boardsCount: Number(boardRow?.n ?? 0),
    publishedArticlesCount: Number(articleRow?.n ?? 0),
    assistantDocumentsCount: Number(docRow?.n ?? 0),
    webSourcesCount: Number(webRow?.n ?? 0),
    userAttributesCount: Number(attrRow?.n ?? 0),
  };
}

const diagnostics = defineQuillsRoute({
  method: "get",
  path: "/settings/widget/diagnostics",
  operationId: "getQuillsWidgetDiagnostics",
  summary: "Get live widget installation health and readiness checks",
  description:
    "Returns live readiness indicators for embedding the widget: whether it is enabled, whether a signing secret exists, allowed origin count, board count, AI agent state, and indexed knowledge counts. Requires `read` permission.",
  action: "read",
  response: z.object({
    widgetEnabled: z.boolean().openapi({ example: true }),
    hasSecret: z.boolean().openapi({ example: true }),
    autoRegisterTraits: z.boolean().openapi({ example: true }),
    allowedOriginsCount: z.number().int().openapi({ example: 2 }),
    boardsCount: z.number().int().openapi({ example: 2 }),
    aiAgentEnabled: z.boolean().openapi({ example: true }),
    publishedArticlesCount: z.number().int().openapi({ example: 4 }),
    assistantDocumentsCount: z.number().int().openapi({ example: 10 }),
    webSourcesCount: z.number().int().openapi({ example: 3 }),
    userAttributesCount: z.number().int().openapi({ example: 3 }),
    checks: z.array(checkSchema).openapi({
      description: "Actionable install readiness checklist",
    }),
  }),
  responseDescription: "Widget readiness counters and health checks",
  allowKeys: ["hasSecret"],
  handler: async ({ db }) => {
    const [row] = await db
      .select({
        widgetConfig: settings.widgetConfig,
        widgetSecret: settings.widgetSecret,
        assistantConfig: settings.assistantConfig,
      })
      .from(settings)
      .limit(1);
    if (!row) throw new Error("Albus settings were not initialized");

    const stored = parseJson(row.widgetConfig);
    const allowedOriginsCount = Array.isArray(stored.allowedOrigins)
      ? stored.allowedOrigins.length
      : 0;
    const isEnabled = widgetEnabled(row.widgetConfig);
    const hasSecret = Boolean(row.widgetSecret);
    const autoRegisterTraits = bool(stored.autoRegisterTraits, false);
    const aiAgentEnabled = Boolean(row.assistantConfig?.agents?.agent?.enabled);
    const counts = await queryReadinessCounts(db);
    const knowledgeTotal =
      counts.publishedArticlesCount +
      counts.assistantDocumentsCount +
      counts.webSourcesCount;

    return {
      widgetEnabled: isEnabled,
      hasSecret,
      autoRegisterTraits,
      allowedOriginsCount,
      aiAgentEnabled,
      ...counts,
      checks: buildChecks({
        widgetEnabled: isEnabled,
        hasSecret,
        allowedOriginsCount,
        boardsCount: counts.boardsCount,
        aiAgentEnabled,
        knowledgeTotal,
      }),
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...diagnostics,
);
