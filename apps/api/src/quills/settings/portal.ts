import { readPortalSignIn, SIGN_IN_MODES } from "../framework/portal-sign-in";
import { z } from "../../openapi";
import { bool, parseJson, portalOn, record, settingsArea, str } from "./area";

// Routes come from settingsArea, which declares them with ../framework/define-route.
// Writable fields match Quackback's updatePortalConfigFn. Access, moderation and the
// welcome card have their own writers in later phases; this area only reads them.

const navTypes = [
  "feedback",
  "roadmap",
  "changelog",
  "help",
  "support",
  "status",
  "link",
] as const;
const navTypeDoc =
  "The tab kind: feedback, roadmap, changelog, help (help center), support, status (status page), or link (a custom link tab)";
const navItem = z.object({
  id: z.string().min(1).max(64).openapi({
    description: "A client-chosen ID of the tab, unique in the list",
    example: "roadmap",
  }),
  type: z.enum(navTypes).openapi({ description: navTypeDoc, example: "link" }),
  enabled: z.boolean().optional().openapi({
    description: "Whether the tab shows. Absent: true.",
    example: true,
  }),
  label: z.string().trim().max(30).optional().openapi({
    description: "The tab label. A link tab shows only with a label.",
    example: "Docs",
  }),
  url: z
    .string()
    .url()
    .max(2048)
    .refine((u) => /^https?:\/\//i.test(u), "URL must be http(s)")
    .optional()
    .openapi({
      description:
        "The http(s) URL that a link tab opens. Ignored for other tab kinds.",
      example: "https://docs.example.com",
    }),
  newTab: z.boolean().optional().openapi({
    description:
      "Whether a link tab opens in a new browser tab. Absent: true. Ignored for other tab kinds.",
    example: true,
  }),
});
const navOut = z.object({
  id: z.string().openapi({ description: "The tab's ID", example: "roadmap" }),
  type: z.string().openapi({ description: navTypeDoc, example: "link" }),
  enabled: z
    .boolean()
    .openapi({ description: "Whether the tab shows", example: true }),
  label: z.string().nullable().openapi({
    description: "The tab label. Null when not set.",
    example: "Docs",
  }),
  url: z.string().nullable().openapi({
    description: "The URL that a link tab opens. Null for other tab kinds.",
    example: "https://docs.example.com",
  }),
  newTab: z.boolean().openapi({
    description: "Whether a link tab opens in a new browser tab",
    example: true,
  }),
});

const strings = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : [];

/**
 * Receipt fields: what this area writes. Access data, moderation and the welcome card have other
 * writers and stay out. `features` and `support` are whole objects, so undo can remove one again.
 */
export const portalReceipt = [
  "portalConfig.enabled",
  "portalConfig.features",
  "portalConfig.openSignup",
  "portalConfig.support",
  "portalConfig.nav",
] as const;

export default settingsArea({
  name: "portal",
  title: "Portal",
  label: "portal",
  response: z.object({
    /** On by default. While a teammate has it off, every portal and public route is 404. */
    enabled: z.boolean().openapi({
      description:
        "Whether the portal is on. On by default; while it is off, every portal and public route answers 404.",
      example: true,
    }),
    features: z
      .object({
        allowAnonymous: z.boolean().openapi({
          description:
            "Whether visitors without sign-in may interact on boards whose rules allow it. Default false.",
          example: false,
        }),
        allowEditAfterEngagement: z.boolean().openapi({
          description:
            "Whether an author may still edit a post after review, a merge, or votes or comments from others. Default false.",
          example: false,
        }),
        allowDeleteAfterEngagement: z.boolean().openapi({
          description:
            "Whether an author may still delete a post after review, a merge, votes from others or any comment. Default false.",
          example: false,
        }),
        showPublicEditHistory: z.boolean().openapi({
          description:
            "Whether the portal shows the edit history of posts. Default false.",
          example: false,
        }),
      })
      .openapi({ description: "Portal feature switches" }),
    openSignup: z.boolean().nullable().openapi({
      description:
        "The stored open sign-up switch. Null when it was never set.",
      example: true,
    }),
    moderationDefault: z
      .object({
        requireApproval: z.string().openapi({
          description:
            "Which new content waits for review unless a board's own rule says otherwise. none (the default): nothing. anonymous: posts by visitors without sign-in. authenticated: posts by signed-in customers. all: every post and comment.",
          example: "none",
        }),
        holdImages: z.boolean().openapi({
          description:
            "The stored image hold setting of the moderation defaults",
          example: false,
        }),
        holdLinks: z.boolean().openapi({
          description:
            "Whether a post or comment with a link is held for review",
          example: false,
        }),
        holdSpam: z.boolean().openapi({
          description:
            "Whether a post or comment that the spam rules flag is held for review",
          example: false,
        }),
        holdSensitive: z.boolean().openapi({
          description:
            "Whether a post or comment that shows an email, a phone or card number, an IBAN or a secret key is held for review",
          example: false,
        }),
      })
      .openapi({
        description:
          "The workspace moderation defaults. Read-only here; the moderation settings route writes them.",
      }),
    access: z
      .object({
        visibility: z.string().openapi({
          description:
            "Who may open the portal. public: anyone. private: only workspace members and the customers that allowedDomains, allowedSegmentIds, an accepted portal invite or widget token sign-in admit.",
          example: "public",
        }),
        allowedDomains: z.array(z.string()).openapi({
          description:
            "Email domains whose signed-in customers with a verified email may open a private portal",
          example: ["example.com"],
        }),
        /** signIn.widgetSignIn, kept here for older clients. */
        widgetSignIn: z.boolean().openapi({
          description:
            "The same value as signIn.widgetSignIn, kept for older clients",
          example: false,
        }),
        allowedSegmentIds: z.array(z.string()).openapi({
          description:
            "Customer segments whose members (with a verified email) may open a private portal",
          example: ["segment_01m8rxxee8esga9vey4mmseay0"],
        }),
      })
      .openapi({
        description:
          "Who may open the portal. Read-only here; PUT /settings/portal/access writes it.",
      }),
    /** How customers sign in (gaps G-17, G-24); PUT /settings/portal/sign-in writes it. */
    signIn: z
      .object({
        mode: z.enum(SIGN_IN_MODES).openapi({
          description:
            "account: customers sign in on the sign-in page (the default). sso: the portal's sign-in button opens ssoUrl, the host app's login page. disabled: no customer signs in to the portal. A stored sso without ssoUrl reads as account.",
          example: "account",
        }),
        widgetSignIn: z.boolean().openapi({
          description:
            "Whether the widget may open the portal already signed in, through widget token sign-in",
          example: false,
        }),
        ssoUrl: z.string().nullable().openapi({
          description:
            "The host app's login page (http or https). Null when none is set.",
          example: "https://app.example.com/login",
        }),
      })
      .openapi({
        description:
          "How customers sign in. Read-only here; PUT /settings/portal/sign-in writes it.",
      }),
    nav: z.array(navOut).openapi({
      description:
        "The stored portal tabs, in order. A built-in tab that the list does not name shows.",
    }),
    supportEnabled: z.boolean().openapi({
      description:
        "Whether portal customers can reach support (conversations and tickets) in the portal. Default true.",
      example: true,
    }),
  }),
  read: (row) => {
    const config = parseJson(row.portalConfig);
    const features = record(config.features);
    const moderation = record(config.moderationDefault);
    const access = record(config.access);
    return {
      enabled: portalOn(row.portalConfig),
      features: {
        // A missing flag denies anonymous interaction, as the portal gate does.
        allowAnonymous: features.allowAnonymous === true,
        allowEditAfterEngagement: bool(
          features.allowEditAfterEngagement,
          false,
        ),
        allowDeleteAfterEngagement: bool(
          features.allowDeleteAfterEngagement,
          false,
        ),
        showPublicEditHistory: bool(features.showPublicEditHistory, false),
      },
      openSignup:
        typeof config.openSignup === "boolean" ? config.openSignup : null,
      moderationDefault: {
        requireApproval: str(moderation.requireApproval) ?? "none",
        holdImages: bool(moderation.holdImages, false),
        holdLinks: bool(moderation.holdLinks, false),
        holdSpam: bool(moderation.holdSpam, false),
        holdSensitive: bool(moderation.holdSensitive, false),
      },
      signIn: readPortalSignIn(row.portalConfig),
      access: {
        visibility: access.visibility === "private" ? "private" : "public",
        allowedDomains: strings(access.allowedDomains),
        widgetSignIn: readPortalSignIn(row.portalConfig).widgetSignIn,
        allowedSegmentIds: strings(access.allowedSegmentIds),
      },
      nav: (Array.isArray(record(config.nav).items)
        ? (record(config.nav).items as unknown[])
        : []
      ).flatMap((value) => {
        const item = record(value);
        return typeof item.id === "string" && typeof item.type === "string"
          ? [
              {
                id: item.id,
                type: item.type,
                enabled: bool(item.enabled, true),
                label: str(item.label) ?? null,
                url: str(item.url) ?? null,
                newTab: bool(item.newTab, true),
              },
            ]
          : [];
      }),
      supportEnabled: bool(record(config.support).enabled, true),
    };
  },
  patch: z.object({
    enabled: z.boolean().optional().openapi({
      description:
        "Turns the portal on or off. While it is off, every portal and public route answers 404.",
      example: true,
    }),
    allowAnonymous: z.boolean().optional().openapi({
      description:
        "Whether visitors without sign-in may interact on boards whose rules allow it",
      example: false,
    }),
    openSignup: z.boolean().optional().openapi({
      description: "The open sign-up switch",
      example: true,
    }),
    supportEnabled: z.boolean().optional().openapi({
      description:
        "Whether portal customers can reach support (conversations and tickets) in the portal",
      example: true,
    }),
    /** The ordered top-nav, saved whole. */
    nav: z.array(navItem).max(20).optional().openapi({
      description:
        "The portal tabs in display order. Replaces the stored list whole. url and newTab are kept only for link tabs.",
    }),
  }),
  receipt: portalReceipt,
  apply: (row, patch) => {
    const config = parseJson(row.portalConfig);
    return {
      portalConfig: JSON.stringify({
        ...config,
        ...(patch.enabled !== undefined && { enabled: patch.enabled }),
        ...(patch.allowAnonymous !== undefined && {
          features: {
            ...record(config.features),
            allowAnonymous: patch.allowAnonymous,
          },
        }),
        ...(patch.openSignup !== undefined && { openSignup: patch.openSignup }),
        ...(patch.supportEnabled !== undefined && {
          support: { ...record(config.support), enabled: patch.supportEnabled },
        }),
        ...(patch.nav && {
          nav: {
            items: patch.nav.map((item) => ({
              id: item.id,
              type: item.type,
              enabled: item.enabled,
              label: item.label,
              url: item.type === "link" ? item.url : undefined,
              newTab: item.type === "link" ? item.newTab : undefined,
            })),
          },
        }),
      }),
    };
  },
});
