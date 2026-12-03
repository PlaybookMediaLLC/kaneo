import { aiConfig } from "../assistant/provider";
import { apiRouter, z } from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import { defineQuillsRoute } from "../framework/define-route";
import { durableBrandingImageUrl, imageUrl } from "../framework/files";
import { bool, parseJson, record, str } from "../settings/area";
import { requirePortal } from "./feedback/viewer";
import { navLinks, navTabs } from "./nav";

// The portal configuration that anyone may read. The access policy (allowed domains and
// segments) stays server-side; only "is the portal private" leaves.

const colorKeys = [
  "background",
  "foreground",
  "card",
  "cardForeground",
  "popover",
  "popoverForeground",
  "primary",
  "primaryForeground",
  "secondary",
  "secondaryForeground",
  "muted",
  "mutedForeground",
  "accent",
  "accentForeground",
  "accentInk",
  "destructive",
  "destructiveForeground",
  "border",
  "input",
  "ring",
  "success",
  "sidebarBackground",
  "sidebarForeground",
  "sidebarPrimary",
  "sidebarPrimaryForeground",
  "sidebarAccent",
  "sidebarAccentForeground",
  "sidebarBorder",
  "sidebarRing",
  "chart1",
  "chart2",
  "chart3",
  "chart4",
  "chart5",
] as const;

const colorSchema = z.object(
  Object.fromEntries(
    colorKeys.map((key) => [
      key,
      z
        .string()
        .optional()
        .openapi({
          description: `The ${key} theme color, a CSS color value. Absent when unset or when the stored value is not safe to use.`,
          example: "#4f46e5",
        }),
    ]),
  ) as {
    [K in (typeof colorKeys)[number]]: z.ZodOptional<z.ZodString>;
  },
);

const publicColors = (value: unknown) =>
  Object.fromEntries(
    colorKeys.flatMap((key) => {
      const color = str(record(value)[key])?.trim();
      return !color || /url\s*\(|@import/i.test(color) ? [] : [[key, color]];
    }),
  );

export const publicBranding = (value: string | null) => {
  const stored = parseJson(value);
  return {
    themeMode:
      stored.themeMode === "light" || stored.themeMode === "dark"
        ? (stored.themeMode as "light" | "dark")
        : ("user" as const),
    light: publicColors(stored.light),
    dark: publicColors(stored.dark),
  };
};

const safeLogoUrl = async (key: string | null) => {
  const value = key && (await imageUrl(key));
  if (!value) return null;
  try {
    return ["http:", "https:"].includes(new URL(value).protocol) ? value : null;
  } catch {
    return null;
  }
};

const portalConfig = defineQuillsRoute({
  audience: "public",
  method: "get",
  path: "/portal/config",
  operationId: "getQuillsPublicPortalConfig",
  summary: "Get the public portal configuration",
  description:
    "Returns the portal's name, feature switches, navigation tabs and branding. Needs no credential. Sign-in uses the existing Kaneo account endpoints under /api/auth; portal customers need no workspace membership. Only whether the portal is private is returned, never its allowed domains or segments. Sent with `Cache-Control: private, max-age=60`, so signed logo URLs are never stored in shared caches. Answers 404 while a teammate has turned the portal off.",
  action: "read",
  // Short private cache so signed S3 logo URLs (default 300s TTL) are never cached in shared CDNs.
  cacheControl: "private, max-age=60",
  response: z.object({
    name: z.string().openapi({
      description: "The workspace's display name. Empty when none is set.",
      example: "Acme",
    }),
    features: z
      .object({
        allowAnonymous: z.boolean().openapi({
          description:
            "Whether widget visitors without sign-in may submit, vote and comment where a board allows it. False when unset.",
          example: false,
        }),
        allowEditAfterEngagement: z.boolean().openapi({
          description:
            "Whether an author may edit their post after it was reviewed, merged into or received votes or comments from others. False when unset.",
          example: false,
        }),
        allowDeleteAfterEngagement: z.boolean().openapi({
          description:
            "Whether an author may delete their post after it was reviewed, merged into or received votes from others or any comment. False when unset.",
          example: false,
        }),
        showPublicEditHistory: z.boolean().openapi({
          description:
            "The portal setting that shows customers a post's edit history. False when unset.",
          example: false,
        }),
        ai: z.boolean().openapi({
          description:
            "The instance has an AI provider, so the portal can offer AI help and translation",
          example: true,
        }),
      })
      .openapi({ description: "Portal feature switches" }),
    portalAccess: z
      .object({
        isPrivate: z.boolean().openapi({
          description:
            "Whether the portal is private, so only admitted callers may open it (see evaluateQuillsMyPortalAccess)",
          example: false,
        }),
      })
      .openapi({ description: "The portal's visibility" }),
    nav: z
      .object({
        tabs: z
          .object({
            feedback: z.boolean().openapi({
              description: "Whether the feedback tab is on",
              example: true,
            }),
            roadmap: z.boolean().openapi({
              description: "Whether the roadmap tab is on",
              example: true,
            }),
            changelog: z.boolean().openapi({
              description: "Whether the changelog tab is on",
              example: true,
            }),
            help: z.boolean().openapi({
              description: "Whether the help center tab is on",
              example: true,
            }),
            support: z.boolean().openapi({
              description: "Whether the support tab is on",
              example: false,
            }),
            status: z.boolean().openapi({
              description: "Whether the status page tab is on",
              example: false,
            }),
          })
          .openapi({
            description:
              "The built-in portal tabs that are on. A tab that the stored tab list does not name is on. While the roadmap or changelog tab is off, its customer routes answer 404.",
          }),
        links: z
          .array(
            z.object({
              label: z.string().max(30).openapi({
                description: "The tab label",
                example: "Docs",
              }),
              url: z.string().max(2048).openapi({
                description: "The link target, an http or https URL",
                example: "https://docs.example.com",
              }),
              newTab: z.boolean().openapi({
                description:
                  "Whether the link opens in a new browser tab. True when unset.",
                example: true,
              }),
            }),
          )
          .max(20)
          .openapi({
            description:
              "The custom link tabs that are on, in stored order. Only http(s) URLs with a label.",
          }),
      })
      .openapi({ description: "The portal navigation" }),
    branding: z
      .object({
        logoUrl: z.string().nullable().openapi({
          description:
            "The workspace logo URL: a versioned link to the uploaded logo, absolute when the API's public URL is configured. Null when no logo is set.",
          example:
            "https://api.example.com/api/quills-public/ws_123/branding/logo?v=3f2a9c1b7d4e",
        }),
        faviconUrl: z.string().nullable().openapi({
          description:
            "The portal favicon URL. Null when no favicon is uploaded.",
          example: "/api/quills-public/ws_123/branding/favicon?v=3f2a9c1b7d4e",
        }),
        headerLogoUrl: z.string().nullable().openapi({
          description:
            "The custom header logo URL used by the custom_logo header mode. Null when none is uploaded.",
          example:
            "/api/quills-public/ws_123/branding/header-logo?v=3f2a9c1b7d4e",
        }),
        showPoweredBy: z.boolean().openapi({
          description:
            "Whether the portal shows the powered-by badge. False only when the workspace turned it off.",
          example: true,
        }),
        theme: z
          .object({
            themeMode: z.enum(["light", "dark", "user"]).openapi({
              description:
                "light or dark: the portal always uses that theme. user: it follows the visitor's preference (the default).",
              example: "user",
            }),
            light: colorSchema.openapi({
              description: "Theme colors for the light theme",
            }),
            dark: colorSchema.openapi({
              description: "Theme colors for the dark theme",
            }),
          })
          .openapi({ description: "The portal color theme" }),
        headerDisplayMode: z
          .enum(["logo_and_name", "logo_only", "custom_logo"])
          .openapi({
            description:
              "How the portal header shows the brand: logo_and_name (the default), logo_only or custom_logo",
            example: "logo_and_name",
          }),
        headerDisplayName: z.string().nullable().openapi({
          description:
            "A custom name for the portal header. Null when none is set.",
          example: "Acme Feedback",
        }),
      })
      .openapi({ description: "The portal branding" }),
  }),
  responseDescription: "The public portal configuration",
  handler: async ({ db, workspaceId }) => {
    const config = await requirePortal(db);
    const [row] = await db
      .select({
        name: settings.name,
        logoKey: settings.logoKey,
        faviconKey: settings.faviconKey,
        headerLogoKey: settings.headerLogoKey,
        showPoweredBy: settings.showPoweredBy,
        brandingConfig: settings.brandingConfig,
        headerDisplayMode: settings.headerDisplayMode,
        headerDisplayName: settings.headerDisplayName,
      })
      .from(settings)
      .limit(1);
    const features = record(config.features);
    return {
      name: row?.name ?? "",
      features: {
        // A missing flag denies anonymous interaction.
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
        ai: aiConfig() !== null,
      },
      portalAccess: {
        isPrivate: record(config.access).visibility === "private",
      },
      nav: { tabs: navTabs(config), links: navLinks(config) },
      branding: await buildPortalBranding(workspaceId, row),
    };
  },
});

async function buildPortalBranding(
  workspaceId: string,
  row:
    | {
        logoKey: string | null;
        faviconKey: string | null;
        headerLogoKey: string | null;
        showPoweredBy: boolean;
        brandingConfig: string | null;
        headerDisplayMode: string | null;
        headerDisplayName: string | null;
      }
    | undefined,
) {
  return {
    logoUrl:
      durableBrandingImageUrl(workspaceId, "logo", row?.logoKey) ??
      (await safeLogoUrl(row?.logoKey ?? null)),
    faviconUrl: durableBrandingImageUrl(
      workspaceId,
      "favicon",
      row?.faviconKey,
    ),
    headerLogoUrl: durableBrandingImageUrl(
      workspaceId,
      "header_logo",
      row?.headerLogoKey,
    ),
    showPoweredBy: row?.showPoweredBy !== false,
    theme: publicBranding(row?.brandingConfig ?? null),
    headerDisplayMode:
      row?.headerDisplayMode === "logo_only" ||
      row?.headerDisplayMode === "custom_logo"
        ? (row.headerDisplayMode as "logo_only" | "custom_logo")
        : ("logo_and_name" as const),
    headerDisplayName: row?.headerDisplayName ?? null,
  };
}

export default apiRouter().openapi(...portalConfig);
