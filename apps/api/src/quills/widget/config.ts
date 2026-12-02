import { apiRouter, z } from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import { aiConfig } from "../assistant/provider";
import {
  CHALLENGE_MODES,
  CHALLENGE_PROVIDERS,
  readWidgetAntiSpam,
} from "../framework/anti-spam";
import { widgetEnabled } from "../framework/audience";
import { defineQuillsRoute } from "../framework/define-route";
import { bool, parseJson, record, str } from "../settings/area";
import { REPLY_TIMES, replyTimeOf } from "../settings/widget-reply-time";
import { widgetTabs } from "../settings/widget-tabs";

// Public boot reads for the widget: its server config, the realtime transport and the locale.
// They carry no identity, so they never read the widget secret or any customer row.

const hexColor = (value: unknown) => {
  const color = str(value)?.trim();
  return color && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color) ? color : null;
};

const widgetConfig = defineQuillsRoute({
  audience: "public",
  method: "get",
  path: "/widget/config.json",
  operationId: "getQuillsWidgetConfig",
  summary: "Get the public widget configuration",
  description:
    "Returns the widget's public boot configuration: tabs, launcher text, home screen, position, anti-spam settings and theme colors. Needs no credential and never returns the widget secret or customer data. config is null while the widget is disabled. Identify always needs an ssoToken signed with the widget secret. Sent with `Cache-Control: public, max-age=60, stale-while-revalidate=300`.",
  action: "read",
  cacheControl: "public, max-age=60, stale-while-revalidate=300",
  response: z.object({
    enabled: z.boolean().openapi({
      description: "Whether the widget is on",
      example: true,
    }),
    config: z
      .object({
        tabs: z
          .object({
            feedback: z.boolean().openapi({
              description: "The feedback tab. On when unset.",
              example: true,
            }),
            changelog: z.boolean().openapi({
              description:
                "The changelog tab. On when the widget has no stored tab list.",
              example: true,
            }),
            help: z.boolean().openapi({
              description: "The help center tab. Off when unset.",
              example: false,
            }),
            messenger: z.boolean().openapi({
              description:
                "The messenger (chat) tab. On when the widget has no stored tab list.",
              example: true,
            }),
            tickets: z.boolean().openapi({
              description: "The tickets tab. On when unset.",
              example: true,
            }),
            home: z.boolean().openapi({
              description: "The home tab. On when unset.",
              example: true,
            }),
          })
          .openapi({ description: "Which widget tabs are on" }),
        hmacRequired: z.boolean().openapi({
          description:
            "Always true: identify needs an ssoToken signed with the widget secret",
          example: true,
        }),
        ai: z.boolean().openapi({
          description:
            "True when the instance has an AI provider: the feedback composer can suggest a title and a board.",
          example: true,
        }),
        visitorAnalytics: z.boolean().openapi({
          description:
            "Whether the widget records the pages that visitors open (createQuillsTrack). On when unset.",
          example: true,
        }),
        visitorDeviceTracking: z.boolean().openapi({
          description:
            "Whether the widget records each visitor's browser and device. On when unset.",
          example: true,
        }),
        launcherGreeting: z.string().openapi({
          description: "The greeting next to the launcher. Empty: none.",
          example: "Questions? We're here to help.",
        }),
        launcherLabel: z.string().openapi({
          description: "The launcher button label. Empty: none.",
          example: "Help",
        }),
        replyTime: z.enum(REPLY_TIMES).nullable().openapi({
          description:
            "How soon the team usually replies: within minutes, hours or a day. Null shows no reply-time line.",
          example: "hours",
        }),
        home: z
          .object({
            greeting: z.string().nullable().openapi({
              description: "The home tab's greeting. Null: the default.",
              example: "Hi there",
            }),
            subtitle: z.string().nullable().openapi({
              description: "The home tab's subtitle. Null: the default.",
              example: "Ask us anything or share feedback.",
            }),
            showTeamAvatars: z.boolean().openapi({
              description:
                "Whether the home tab shows team avatars. On when unset.",
              example: true,
            }),
          })
          .openapi({ description: "The home tab" }),
        position: z.enum(["left", "right"]).openapi({
          description:
            "The launcher's corner: left for a stored bottom-left, else right",
          example: "right",
        }),
        antiSpam: z
          .object({
            challengeMode: z.enum(CHALLENGE_MODES).openapi({
              description:
                "off: no challenge. adaptive: a challenge only when the client IP or workspace nears its rate limit. always: every protected request needs a challenge.",
              example: "adaptive",
            }),
            challengeProvider: z.enum(CHALLENGE_PROVIDERS).openapi({
              description:
                "pow: SHA-256 proof of work (createQuillsWidgetChallenge). turnstile: Cloudflare Turnstile.",
              example: "pow",
            }),
            turnstileSiteKey: z.string().nullable().openapi({
              description:
                "The instance's Turnstile site key. Null unless the provider is turnstile and the instance has one.",
              example: null,
            }),
          })
          .openapi({ description: "Anti-spam challenge settings" }),
        theme: z
          .object({
            themeMode: z.enum(["light", "dark", "user"]).openapi({
              description:
                "light or dark: the widget always uses that theme. user: it follows the visitor's preference.",
              example: "user",
            }),
            lightPrimary: z.string().nullable().openapi({
              description:
                "The light theme's primary color as #rgb or #rrggbb. Null when unset or not a hex color.",
              example: "#4f46e5",
            }),
            lightPrimaryForeground: z.string().nullable().openapi({
              description:
                "Text color on the light primary color, #rgb or #rrggbb. Null when unset.",
              example: "#ffffff",
            }),
            darkPrimary: z.string().nullable().openapi({
              description:
                "The dark theme's primary color, #rgb or #rrggbb. Null when unset.",
              example: "#818cf8",
            }),
            darkPrimaryForeground: z.string().nullable().openapi({
              description:
                "Text color on the dark primary color, #rgb or #rrggbb. Null when unset.",
              example: "#0b0b0f",
            }),
          })
          .openapi({
            description: "The widget theme, from the branding settings",
          }),
      })
      .nullable()
      .openapi({
        description: "The widget configuration. Null while the widget is off.",
      }),
  }),
  responseDescription: "The public widget configuration",
  handler: async ({ db }) => {
    const [row] = await db
      .select({
        widgetConfig: settings.widgetConfig,
        brandingConfig: settings.brandingConfig,
      })
      .from(settings)
      .limit(1);
    if (!widgetEnabled(row?.widgetConfig ?? null))
      return { enabled: false, config: null };
    const stored = parseJson(row?.widgetConfig ?? null);
    const branding = parseJson(row?.brandingConfig ?? null);
    const antiSpam = readWidgetAntiSpam(stored);
    const mode = branding.themeMode;
    return {
      enabled: true,
      config: {
        // The same tab defaults as the settings read.
        tabs: widgetTabs(stored),
        hmacRequired: true,
        ai: aiConfig() !== null,
        visitorAnalytics: bool(stored.visitorAnalytics, true),
        visitorDeviceTracking: bool(stored.visitorDeviceTracking, true),
        launcherGreeting: str(stored.launcherGreeting) ?? "",
        launcherLabel: str(stored.launcherLabel) ?? "",
        replyTime: replyTimeOf(stored.replyTime),
        home: {
          greeting: str(record(stored.home).greeting) ?? null,
          subtitle: str(record(stored.home).subtitle) ?? null,
          showTeamAvatars: bool(record(stored.home).showTeamAvatars, true),
        },
        position:
          stored.position === "bottom-left"
            ? ("left" as const)
            : ("right" as const),
        antiSpam: {
          challengeMode: antiSpam.challengeMode,
          challengeProvider: antiSpam.challengeProvider,
          turnstileSiteKey:
            antiSpam.challengeProvider === "turnstile"
              ? (process.env.CLOUDFLARE_TURNSTILE_SITE_KEY ?? null)
              : null,
        },
        theme: {
          themeMode:
            mode === "light" || mode === "dark"
              ? (mode as "light" | "dark")
              : ("user" as const),
          lightPrimary: hexColor(record(branding.light).primary),
          lightPrimaryForeground: hexColor(
            record(branding.light).primaryForeground,
          ),
          darkPrimary: hexColor(record(branding.dark).primary),
          darkPrimaryForeground: hexColor(
            record(branding.dark).primaryForeground,
          ),
        },
      },
    };
  },
});

const capabilities = defineQuillsRoute({
  audience: "public",
  method: "get",
  path: "/widget/capabilities",
  operationId: "getQuillsWidgetCapabilities",
  summary: "Get the widget's realtime capabilities",
  description:
    "Returns how the widget receives new chat messages. There is no live chat stream yet, so the widget polls. Needs no credential. Sent with `Cache-Control: public, max-age=300, stale-while-revalidate=600`.",
  action: "read",
  cacheControl: "public, max-age=300, stale-while-revalidate=600",
  response: z.object({
    chat: z
      .object({
        mode: z.enum(["live", "poll"]).openapi({
          description:
            "live: a realtime stream. poll: fetch new messages every pollIntervalMs. Currently always poll.",
          example: "poll",
        }),
        pollIntervalMs: z.number().openapi({
          description: "How often to poll, in milliseconds",
          example: 10000,
        }),
      })
      .openapi({ description: "Chat message delivery" }),
  }),
  responseDescription: "The realtime capabilities",
  handler: async () => ({
    chat: { mode: "poll" as const, pollIntervalMs: 10_000 },
  }),
});

const LOCALES = [
  "en",
  "de",
  "fr",
  "es",
  "ar",
  "ru",
  "pt-br",
  "zh-cn",
  "zh-tw",
  "nl",
  "pl",
  "th",
  "uk",
] as const;
type Locale = (typeof LOCALES)[number];

/** A supported locale for a BCP-47 tag, or null. Same rules as the source's normalizeLocale. */
export function normalizeLocale(tag: string): Locale | null {
  const lower = tag.trim().toLowerCase();
  if ((LOCALES as readonly string[]).includes(lower)) return lower as Locale;
  const [base] = lower.split("-");
  if (base === "zh") {
    try {
      return new Intl.Locale(lower).maximize().script === "Hant"
        ? "zh-tw"
        : "zh-cn";
    } catch {
      return "zh-cn";
    }
  }
  if (base === "pt") return "pt-br";
  return lower.includes("-") && (LOCALES as readonly string[]).includes(base!)
    ? (base as Locale)
    : null;
}

/** The explicit locale when supported, else the best Accept-Language match, else English. */
export function resolveLocale(
  acceptLanguage: string | null,
  explicit?: string,
) {
  const chosen = explicit && normalizeLocale(explicit);
  if (chosen) return chosen;
  const ranked = (acceptLanguage ?? "")
    .split(",")
    .slice(0, 20)
    .map((entry) => {
      const [tag = "", q] = entry.trim().split(";");
      const weight = q ? Number.parseFloat(q.replace("q=", "")) : 1;
      return { tag, weight: Number.isNaN(weight) ? 1 : weight };
    })
    .filter((entry) => entry.tag && entry.weight > 0)
    .sort((a, b) => b.weight - a.weight);
  for (const { tag } of ranked) {
    const locale = normalizeLocale(tag);
    if (locale) return locale;
  }
  return "en" as const;
}

const locale = defineQuillsRoute({
  audience: "public",
  method: "get",
  path: "/widget/locale",
  operationId: "getQuillsWidgetLocale",
  summary: "Resolve the widget locale",
  description:
    "Resolves the widget's UI locale. Needs no credential. An explicit supported locale wins; otherwise the best Accept-Language match by q weight; otherwise en. A regional tag falls back to its base language; Chinese resolves by script and Portuguese to pt-br. Sent with `Cache-Control: public, max-age=300` and `Vary: Accept-Language`.",
  action: "read",
  cacheControl: "public, max-age=300",
  vary: "Accept-Language",
  query: z.object({
    locale: z.string().max(35).optional().openapi({
      description:
        "The locale that the host page asks for, a BCP-47 tag. Ignored when unsupported.",
      example: "de-AT",
    }),
  }),
  response: z.object({
    locale: z.enum(LOCALES).openapi({
      description: "The supported locale to use",
      example: "de",
    }),
  }),
  responseDescription: "The resolved locale",
  handler: async ({ query, acceptLanguage }) => ({
    locale: resolveLocale(acceptLanguage?.slice(0, 1000) ?? null, query.locale),
  }),
});

export default apiRouter()
  .openapi(...widgetConfig)
  .openapi(...capabilities)
  .openapi(...locale);
