import { eq, isNull, sql } from "drizzle-orm";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import { widgetEnabled } from "../framework/audience";
import { kvStore } from "../../database/quills/schema/kv";
import {
  defineQuillsRoute,
  type AnyQuillsRoute,
} from "../framework/define-route";
import {
  bool,
  defined,
  parseJson,
  record,
  settingsArea,
  str,
  type SettingsRow,
} from "./area";
import {
  CHALLENGE_MODES,
  CHALLENGE_PROVIDERS,
  normalizeOriginPattern,
  readWidgetAntiSpam,
} from "../framework/anti-spam";
import { widgetTabs } from "./widget-tabs";
import { REPLY_TIMES, replyTimeOf } from "./widget-reply-time";
import { durableBrandingImageUrl } from "../framework/files";
import widgetDiagnostics from "./widget-diagnostics";
import widgetSetup from "./widget-setup";

// Widget configuration and its signing secret. The secret is returned only by the
// secret routes below, never by the configuration read. Messenger settings and
// translations are kept as stored; they belong to the messenger area.

type Db = Parameters<AnyQuillsRoute["handler"]>[0]["db"];

const tabKeys = [
  "feedback",
  "changelog",
  "help",
  "messenger",
  "tickets",
  "home",
] as const;
const hex = z
  .union([z.literal(""), z.string().regex(/^#[0-9a-f]{6}$/i)])
  .openapi({
    description: "A #rrggbb color, or an empty string for none",
    example: "#4f46e5",
  });
const cardTypeDoc =
  "The card kind: feedback (share feedback), new_conversation (start a conversation), article_search (search help articles), latest_updates (recent changelog entries) or link (a custom link; needs url)";
const cardAudienceDoc =
  "Who sees the card: everyone, anonymous (visitors that the host app did not identify) or identified (visitors that it identified)";
const card = z
  .object({
    id: z.string().min(1).max(64).openapi({
      description: "A client-chosen ID of the card, unique in the list",
      example: "card-docs",
    }),
    type: z
      .enum([
        "feedback",
        "new_conversation",
        "article_search",
        "latest_updates",
        "link",
      ])
      .openapi({ description: cardTypeDoc, example: "link" }),
    enabled: z.boolean().optional().openapi({
      description: "Whether the card shows. Absent: true.",
      example: true,
    }),
    audience: z
      .enum(["everyone", "anonymous", "identified"])
      .optional()
      .openapi({
        description: `${cardAudienceDoc}. Absent: everyone.`,
        example: "everyone",
      }),
    title: z.string().max(80).optional().openapi({
      description: "The card title",
      example: "Read the docs",
    }),
    subtitle: z.string().max(160).optional().openapi({
      description: "The line under the title",
      example: "Guides and API reference",
    }),
    url: z
      .string()
      .url()
      .max(2000)
      .refine((u) => /^https?:\/\//i.test(u), "URL must be http(s)")
      .optional()
      .openapi({
        description:
          "The http(s) URL that a link card opens. Required for link cards.",
        example: "https://docs.example.com",
      }),
  })
  .refine((c) => c.type !== "link" || Boolean(c.url), "Link cards need a URL");
const home = z.object({
  greeting: z.string().max(120).optional().openapi({
    description: "The greeting at the top of the Home tab",
    example: "Hi there",
  }),
  subtitle: z.string().max(200).optional().openapi({
    description: "The line under the greeting",
    example: "Ask us anything or share your feedback.",
  }),
  headerStyle: z
    .enum(["plain", "gradient", "pattern", "image"])
    .optional()
    .openapi({
      description:
        "The background of the Home header: plain, gradient (gradient.from to gradient.to), pattern, or image (the hero image set with PUT /settings/widget/hero-image)",
      example: "gradient",
    }),
  gradient: z
    .object({
      from: hex
        .optional()
        .openapi({ description: "The gradient's start color" }),
      to: hex.optional().openapi({ description: "The gradient's end color" }),
    })
    .optional()
    .openapi({
      description:
        "The header gradient colors. Merged into the stored gradient: a color left out keeps its value.",
    }),
  pattern: z.enum(["dots", "grid", "mesh", "waves"]).optional().openapi({
    description: "The header pattern when headerStyle is pattern",
    example: "mesh",
  }),
  showLogo: z.boolean().optional().openapi({
    description: "Whether the header shows the workspace logo",
    example: true,
  }),
  showTeamAvatars: z.boolean().optional().openapi({
    description: "Whether the header shows teammates' avatars",
    example: true,
  }),
  cards: z.array(card).max(8).optional().openapi({
    description:
      "The Home cards in display order. Replaces the stored list whole.",
  }),
});
const tabDocs: Record<(typeof tabKeys)[number], string> = {
  feedback: "Whether the widget shows the Feedback tab",
  changelog: "Whether the widget shows the Changelog tab",
  help: "Whether the widget shows the Help tab (help center articles)",
  messenger: "Whether the widget shows the Messages tab (live conversations)",
  tickets: "Whether the widget shows the Tickets tab",
  home: "Whether the widget shows the Home tab",
};
const tabs = z.object(
  Object.fromEntries(
    tabKeys.map((key) => [
      key,
      z.boolean().openapi({ description: tabDocs[key], example: true }),
    ]),
  ) as {
    [K in (typeof tabKeys)[number]]: z.ZodBoolean;
  },
);

const rateLimitsSchema = z.object({
  conversationsPerIp10m: z.number().int().min(1).max(500).openapi({
    description:
      "New conversations allowed from one IP address in 10 minutes. One widget session may start at most this many, and never more than 10. Default 20.",
    example: 20,
  }),
  sessionsPerIpHour: z.number().int().min(1).max(500).openapi({
    description:
      "New widget sessions allowed from one IP address in an hour. Default 10.",
    example: 10,
  }),
  workspaceConversationsPer10m: z.number().int().min(5).max(10_000).openapi({
    description:
      "New conversations allowed across the workspace in 10 minutes. New sessions across the workspace are limited to six times this number in an hour. Default 200.",
    example: 200,
  }),
});
const challengeModeDoc =
  "When a visitor must solve an anti-spam challenge to start a session or a conversation. off: never. adaptive (the default): when traffic passes 75% of the per-IP limit or 50% of the workspace limit. always: every time.";
const challengeProviderDoc =
  "The challenge kind. pow (the default): a proof-of-work puzzle that the browser solves, with no third-party service. turnstile: Cloudflare Turnstile.";

const antiSpamResponseSchema = z.object({
  rateLimits: rateLimitsSchema.openapi({
    description: "The widget's flood limits",
  }),
  challengeMode: z
    .enum(CHALLENGE_MODES)
    .openapi({ description: challengeModeDoc, example: "adaptive" }),
  challengeProvider: z
    .enum(CHALLENGE_PROVIDERS)
    .openapi({ description: challengeProviderDoc, example: "pow" }),
});

const antiSpamPatchSchema = z.object({
  rateLimits: rateLimitsSchema.partial().optional().openapi({
    description:
      "The widget's flood limits. Merged into the stored limits: a limit left out keeps its value.",
  }),
  challengeMode: z
    .enum(CHALLENGE_MODES)
    .optional()
    .openapi({ description: challengeModeDoc, example: "adaptive" }),
  challengeProvider: z
    .enum(CHALLENGE_PROVIDERS)
    .optional()
    .openapi({ description: challengeProviderDoc, example: "pow" }),
});

const originPatternSchema = z
  .string()
  .min(1)
  .max(253)
  .refine(
    (v) => normalizeOriginPattern(v) !== null,
    "Must be an http(s) origin (https://app.example.com, https://*.example.com) or a desktop/mobile app origin (tauri://localhost, capacitor://localhost)",
  )
  .openapi({
    description:
      "An http(s) origin, a wildcard http(s) subdomain origin, or an exact desktop/mobile custom app origin (such as tauri://localhost or capacitor://localhost), with no path",
    example: "https://*.example.com",
  });

const config = z.object({
  enabled: z.boolean().openapi({
    description:
      "Whether the widget shows on the sites that load it. On until a teammate turns it off.",
    example: true,
  }),
  defaultBoard: z.string().nullable().openapi({
    description:
      "The stored default board of the widget's feedback views. Null when none is set.",
    example: "bugs",
  }),
  position: z.string().openapi({
    description:
      "Where the launcher button shows on the page: bottom-right (the default) or bottom-left",
    example: "bottom-right",
  }),
  launcherGreeting: z.string().openapi({
    description: "The greeting next to the launcher. Empty when none is set.",
    example: "Questions? We're here.",
  }),
  launcherLabel: z.string().openapi({
    description: "The launcher button's label. Empty when none is set.",
    example: "Feedback",
  }),
  launcherIconUrl: z.string().nullable().openapi({
    description:
      "The uploaded launcher icon URL. Null when the widget uses the default icon.",
    example: "/api/quills-public/ws_123/widget/launcher-icon?v=3f2a9c1b7d4e",
  }),
  replyTime: z.enum(REPLY_TIMES).nullable().openapi({
    description:
      "How soon the team usually replies, shown in the widget: minutes, hours or day. Null shows nothing.",
    example: "hours",
  }),
  tabs: tabs.openapi({
    description:
      "The widget tabs and whether each shows. Before tabs are first saved: Feedback, Changelog, Messages, Tickets and Home show; Help does not.",
  }),
  visitorAnalytics: z.boolean().openapi({
    description:
      "Whether the widget records the pages that visitors open. Default true.",
    example: true,
  }),
  visitorDeviceTracking: z.boolean().openapi({
    description:
      "Whether the widget records each visitor's browser and device. Default true.",
    example: true,
  }),
  autoRegisterTraits: z.boolean().openapi({
    description:
      "Whether verified JWT identity traits with unknown keys automatically register custom user attribute definitions (capped at 50 per workspace). Default false.",
    example: false,
  }),
  allowedOrigins: z.array(z.string()).openapi({
    description:
      "The site origins that may load the widget, lowercase. Empty: any origin.",
    example: ["https://app.example.com", "https://*.example.com"],
  }),
  antiSpam: antiSpamResponseSchema.openapi({
    description: "The widget's flood limits and anti-spam challenge",
  }),
  home: z
    .object({
      greeting: z.string().nullable().openapi({
        description:
          "The greeting at the top of the Home tab. Null when not set.",
        example: "Hi there",
      }),
      subtitle: z.string().nullable().openapi({
        description: "The line under the greeting. Null when not set.",
        example: "Ask us anything or share your feedback.",
      }),
      headerStyle: z.string().openapi({
        description:
          "The background of the Home header: plain (the default), gradient, pattern or image",
        example: "gradient",
      }),
      gradientFrom: z.string().nullable().openapi({
        description:
          "The header gradient's start color (#rrggbb). Null or empty when not set.",
        example: "#4f46e5",
      }),
      gradientTo: z.string().nullable().openapi({
        description:
          "The header gradient's end color (#rrggbb). Null or empty when not set.",
        example: "#9333ea",
      }),
      pattern: z.string().openapi({
        description:
          "The header pattern when headerStyle is pattern: dots, grid, mesh (the default) or waves",
        example: "mesh",
      }),
      showLogo: z.boolean().openapi({
        description:
          "Whether the header shows the workspace logo. Default true.",
        example: true,
      }),
      showTeamAvatars: z.boolean().openapi({
        description:
          "Whether the header shows teammates' avatars. Default true.",
        example: true,
      }),
      cards: z
        .array(
          z.object({
            id: z.string().openapi({
              description: "The card's ID",
              example: "card-docs",
            }),
            type: z
              .string()
              .openapi({ description: cardTypeDoc, example: "link" }),
            enabled: z.boolean().openapi({
              description: "Whether the card shows",
              example: true,
            }),
            audience: z
              .string()
              .openapi({ description: cardAudienceDoc, example: "everyone" }),
            title: z.string().nullable().openapi({
              description: "The card title. Null when not set.",
              example: "Read the docs",
            }),
            subtitle: z.string().nullable().openapi({
              description: "The line under the title. Null when not set.",
              example: "Guides and API reference",
            }),
            url: z.string().nullable().openapi({
              description:
                "The URL that a link card opens. Null for other kinds.",
              example: "https://docs.example.com",
            }),
          }),
        )
        .openapi({ description: "The Home cards, in display order" }),
    })
    .openapi({ description: "The widget's Home tab" }),
});

export function readConfig(row: SettingsRow) {
  const stored = parseJson(row.widgetConfig);
  const storedHome = record(stored.home);
  const gradient = record(storedHome.gradient);
  const antiSpam = readWidgetAntiSpam(stored);
  return {
    enabled: widgetEnabled(row.widgetConfig),
    defaultBoard: str(stored.defaultBoard) ?? null,
    position: str(stored.position) ?? "bottom-right",
    launcherGreeting: str(stored.launcherGreeting) ?? "",
    launcherLabel: str(stored.launcherLabel) ?? "",
    launcherIconUrl: durableBrandingImageUrl(
      row.workspaceId,
      "widget_icon",
      row.widgetIconKey,
    ),
    replyTime: replyTimeOf(stored.replyTime),
    tabs: widgetTabs(stored),
    visitorAnalytics: bool(stored.visitorAnalytics, true),
    visitorDeviceTracking: bool(stored.visitorDeviceTracking, true),
    autoRegisterTraits: bool(stored.autoRegisterTraits, false),
    allowedOrigins: antiSpam.allowedOrigins,
    antiSpam: {
      rateLimits: antiSpam.rateLimits,
      challengeMode: antiSpam.challengeMode,
      challengeProvider: antiSpam.challengeProvider,
    },
    home: {
      greeting: str(storedHome.greeting) ?? null,
      subtitle: str(storedHome.subtitle) ?? null,
      headerStyle: str(storedHome.headerStyle) ?? "plain",
      gradientFrom: str(gradient.from) ?? null,
      gradientTo: str(gradient.to) ?? null,
      pattern: str(storedHome.pattern) ?? "mesh",
      showLogo: bool(storedHome.showLogo, true),
      showTeamAvatars: bool(storedHome.showTeamAvatars, true),
      cards: (Array.isArray(storedHome.cards) ? storedHome.cards : []).flatMap(
        (value: unknown) => {
          const item = record(value);
          return typeof item.id === "string" && typeof item.type === "string"
            ? [
                {
                  id: item.id,
                  type: item.type,
                  enabled: bool(item.enabled, true),
                  audience: str(item.audience) ?? "everyone",
                  title: str(item.title) ?? null,
                  subtitle: str(item.subtitle) ?? null,
                  url: str(item.url) ?? null,
                },
              ]
            : [];
        },
      ),
    },
  };
}

/**
 * Receipt fields: what this area writes. Never the signing secret, install codes or the hero image
 * key (a column). Messenger settings and translations stay out: the messenger area owns them.
 */
export const widgetReceipt = [
  "widgetConfig.enabled",
  "widgetConfig.defaultBoard",
  "widgetConfig.position",
  "widgetConfig.launcherGreeting",
  "widgetConfig.launcherLabel",
  "widgetConfig.replyTime",
  "widgetConfig.visitorAnalytics",
  "widgetConfig.visitorDeviceTracking",
  "widgetConfig.autoRegisterTraits",
  "widgetConfig.allowedOrigins",
  "widgetConfig.antiSpam",
  "widgetConfig.tabs",
  "widgetConfig.home",
] as const;

const area = settingsArea({
  name: "widget",
  title: "Widget",
  label: "widget",
  response: config,
  read: readConfig,
  patch: z.object({
    enabled: z.boolean().optional().openapi({
      description:
        "Turns the widget on or off. A save that leaves the widget on creates the widget signing secret when it is missing.",
      example: true,
    }),
    defaultBoard: z.string().max(200).optional().openapi({
      description: "The default board of the widget's feedback views",
      example: "bugs",
    }),
    position: z.enum(["bottom-right", "bottom-left"]).optional().openapi({
      description: "Where the launcher button shows on the page",
      example: "bottom-right",
    }),
    launcherGreeting: z.string().max(120).optional().openapi({
      description:
        "The greeting next to the launcher. An empty string removes it.",
      example: "Questions? We're here.",
    }),
    launcherLabel: z.string().max(60).optional().openapi({
      description: "The launcher button's label. An empty string removes it.",
      example: "Feedback",
    }),
    replyTime: z.enum(REPLY_TIMES).nullable().optional().openapi({
      description:
        "How soon the team usually replies: minutes, hours or day. Null hides the reply-time line.",
      example: "hours",
    }),
    visitorAnalytics: z.boolean().optional().openapi({
      description: "Whether the widget records the pages that visitors open",
      example: true,
    }),
    visitorDeviceTracking: z.boolean().optional().openapi({
      description:
        "Whether the widget records each visitor's browser and device",
      example: true,
    }),
    autoRegisterTraits: z.boolean().optional().openapi({
      description:
        "Automatically register unknown verified JWT trait keys as user attribute definitions (capped at 50 per workspace).",
      example: true,
    }),
    allowedOrigins: z
      .array(originPatternSchema)
      .max(50)
      .optional()
      .openapi({
        description:
          "The site origins that may load the widget. Replaces the stored list; entries are lowercased and duplicates dropped. An empty list allows any origin.",
        example: ["https://app.example.com", "https://*.example.com"],
      }),
    antiSpam: antiSpamPatchSchema.optional().openapi({
      description:
        "Flood limits and the anti-spam challenge. A field left out keeps its value.",
    }),
    tabs: tabs.partial().optional().openapi({
      description:
        "Tabs to show or hide. A tab left out keeps its value; the saved tabs object then names all six.",
    }),
    /** Merged into the stored Home settings; the hero image key is never written here. */
    home: home.optional().openapi({
      description:
        "Home tab settings. Merged into the stored Home settings: a field left out keeps its value. The hero image has its own route.",
    }),
  }),
  receipt: widgetReceipt,
  apply: (row, patch) => {
    const stored = parseJson(row.widgetConfig);
    const storedHome = record(stored.home);
    const currentAntiSpam = readWidgetAntiSpam(stored);
    const enabled = patch.enabled ?? widgetEnabled(row.widgetConfig);
    const normalizedOrigins = patch.allowedOrigins
      ? Array.from(
          new Set(
            patch.allowedOrigins
              .map(normalizeOriginPattern)
              .filter((v): v is string => v !== null),
          ),
        )
      : undefined;
    return {
      // Anonymous widget sessions are bound to the secret: an enabled widget without one serves no visitor.
      ...(enabled && !row.widgetSecret && { widgetSecret: newSecret() }),
      widgetConfig: JSON.stringify({
        ...stored,
        ...defined({
          enabled: patch.enabled,
          defaultBoard: patch.defaultBoard,
          position: patch.position,
          launcherGreeting: patch.launcherGreeting,
          launcherLabel: patch.launcherLabel,
          replyTime: patch.replyTime,
          visitorAnalytics: patch.visitorAnalytics,
          visitorDeviceTracking: patch.visitorDeviceTracking,
          autoRegisterTraits: patch.autoRegisterTraits,
          allowedOrigins: normalizedOrigins,
        }),
        ...(patch.antiSpam && {
          antiSpam: {
            rateLimits: {
              ...currentAntiSpam.rateLimits,
              ...defined(patch.antiSpam.rateLimits ?? {}),
            },
            challengeMode:
              patch.antiSpam.challengeMode ?? currentAntiSpam.challengeMode,
            challengeProvider:
              patch.antiSpam.challengeProvider ??
              currentAntiSpam.challengeProvider,
          },
        }),
        ...(patch.tabs && {
          tabs: { ...widgetTabs(stored), ...defined(patch.tabs) },
        }),
        ...(patch.home && {
          home: {
            ...storedHome,
            ...defined({
              greeting: patch.home.greeting,
              subtitle: patch.home.subtitle,
              headerStyle: patch.home.headerStyle,
              pattern: patch.home.pattern,
              showLogo: patch.home.showLogo,
              showTeamAvatars: patch.home.showTeamAvatars,
              cards: patch.home.cards,
            }),
            ...(patch.home.gradient && {
              gradient: {
                ...record(storedHome.gradient),
                ...defined(patch.home.gradient),
              },
            }),
          },
        }),
      }),
    };
  },
});

const randomHex = (bytes: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
export const newSecret = () => `wgt_${randomHex(32)}`;
const secretResponse = z.object({
  secret: z.string().nullable().openapi({
    description:
      "The secret that signs the host app's widget identify tokens (ssoToken). Null until it is created.",
    example:
      "wgt_3f9c2a7d1e8b4c6a9f0e2d4b6a8c0e1f3a5b7c9d1e3f5a7b9c1d3e5f7a9b1c3d",
  }),
});

async function lockedSettings(db: Db) {
  const [row] = await db
    .select({ id: settings.id, widgetSecret: settings.widgetSecret })
    .from(settings)
    .limit(1)
    .for("update");
  if (!row) throw new Error("Albus settings were not initialized");
  return row;
}

const getSecret = defineQuillsRoute({
  method: "get",
  path: "/settings/widget/secret",
  operationId: "getQuillsWidgetSecret",
  summary: "Get the widget signing secret",
  description:
    "Returns the secret that the host app's server uses to sign widget identify tokens. Null until the secret is created: saving the widget settings with the widget on creates it, and POST /settings/widget/secret creates or replaces it. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: secretResponse,
  responseDescription: "The widget signing secret",
  allowKeys: ["secret"],
  auditRead: ({ workspaceId }) => ({
    type: "settings.widget_secret_viewed",
    entityType: "settings",
    entityId: workspaceId,
    payload: {},
  }),
  handler: async ({ db }) => {
    const [row] = await db
      .select({ secret: settings.widgetSecret })
      .from(settings)
      .limit(1);
    return { secret: row?.secret ?? null };
  },
});

const rotateSecret = defineQuillsRoute({
  method: "post",
  path: "/settings/widget/secret",
  operationId: "rotateQuillsWidgetSecret",
  summary: "Create or replace the widget signing secret",
  description:
    "Generates a new widget signing secret and returns it. The old secret stops working at once: tokens signed with it are refused, and widget sessions that it verified end. Requires the `manage_settings` permission. Records a `settings.widget_secret_rotated` event.",
  action: "manage_settings",
  response: z.object({
    secret: z.string().openapi({
      description: "The new widget signing secret",
      example:
        "wgt_3f9c2a7d1e8b4c6a9f0e2d4b6a8c0e1f3a5b7c9d1e3f5a7b9c1d3e5f7a9b1c3d",
    }),
  }),
  responseDescription: "The new widget signing secret",
  allowKeys: ["secret"],
  event: ({ workspaceId }) => ({
    type: "settings.widget_secret_rotated",
    entityType: "settings",
    entityId: workspaceId,
  }),
  handler: async ({ db }) => {
    const row = await lockedSettings(db);
    const secret = newSecret();
    await db
      .update(settings)
      .set({ widgetSecret: secret })
      .where(eq(settings.id, row.id));
    return { secret };
  },
});

const CODE_TTL_SECONDS = 15 * 60;

const mintInstallCode = defineQuillsRoute({
  method: "post",
  path: "/settings/widget/install-code",
  operationId: "mintQuillsWidgetInstallCode",
  summary: "Create a short-lived widget install pairing code",
  description:
    "Creates a pairing code to put into an install prompt instead of the signing secret; POST /widget/install-context redeems it for the secret and setup metadata. The code is stored hashed, expires after 15 minutes and can be redeemed twice. Creates the signing secret when it is missing. Requires the `manage_settings` permission. Records a `settings.widget_install_code_minted` event.",
  action: "manage_settings",
  response: z.object({
    code: z.string().openapi({
      description: "The pairing code. Shown only in this response.",
      example: "qbi_q8Xk2mZp4LrT9vWc",
    }),
    expiresAt: responseTimestamp.openapi({
      description: "When the code expires, 15 minutes after it was created",
      example: "2026-11-30T14:20:00.000Z",
    }),
  }),
  responseDescription: "The pairing code",
  event: ({ workspaceId }) => ({
    type: "settings.widget_install_code_minted",
    entityType: "settings",
    entityId: workspaceId,
  }),
  handler: async ({ db }) => {
    const row = await lockedSettings(db);
    if (!row.widgetSecret)
      await db
        .update(settings)
        .set({ widgetSecret: newSecret() })
        .where(isNull(settings.widgetSecret));
    const code = `qbi_${Buffer.from(crypto.getRandomValues(new Uint8Array(12))).toString("base64url")}`;
    const expiresAt = new Date(Date.now() + CODE_TTL_SECONDS * 1000);
    await db.insert(kvStore).values({
      workspaceKey: "_",
      key: sql`'widget:install-pairing:' || encode(sha256(convert_to(${code}, 'UTF8')), 'hex')`,
      value: { remaining: 2 },
      expiresAt,
    });
    return { code, expiresAt };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .route("/", area)
  .route("/", widgetSetup)
  .route("/", widgetDiagnostics)
  .openapi(...getSecret)
  .openapi(...rotateSecret)
  .openapi(...mintInstallCode);
