import {
  scriptMetadata,
  savedScript,
  scriptCode,
  verifiedHelpCenter,
} from "./help-center-script";
import { z } from "../../openapi";
import { parseJson, record, settingsArea, str } from "./area";

// Routes come from settingsArea, which declares them with ../framework/define-route.
// Theme, custom CSS and the header text. Logo and favicon keys belong to the files routes.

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
  "fontSans",
  "shadow2xs",
  "shadowXs",
  "shadowSm",
  "shadow",
  "shadowMd",
  "shadowLg",
  "shadowXl",
  "shadow2xl",
  "radius",
] as const;
// Theme values become CSS custom properties: they cannot close a declaration or a tag.
const cssValue = z
  .string()
  .max(300)
  .regex(/^[^;{}<>]*$/, "Not a CSS value");
/** The OpenAPI text of one theme token, by the kind of CSS value that it holds. */
const tokenDoc = (key: (typeof colorKeys)[number]) =>
  key.startsWith("shadow")
    ? {
        description: `The CSS box-shadow of the ${key} token. Absent when the theme does not set it.`,
        example: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
      }
    : key === "fontSans"
      ? {
          description:
            "The CSS font-family list of the sans-serif font. Absent when the theme does not set it.",
          example: "Inter, sans-serif",
        }
      : key === "radius"
        ? {
            description:
              "The base corner radius, a CSS length. Absent when the theme does not set it.",
            example: "0.5rem",
          }
        : {
            description: `The CSS color of the ${key} token. Absent when the theme does not set it.`,
            example: "#4f46e5",
          };
/** The theme shape over one value schema: strict for writes, plain for stored reads. */
const themeOf = <V extends z.ZodString>(value: V, preset: z.ZodString) => {
  const colors = z.object(
    Object.fromEntries(
      colorKeys.map((key) => [key, value.optional().openapi(tokenDoc(key))]),
    ) as {
      [K in (typeof colorKeys)[number]]: z.ZodOptional<V>;
    },
  );
  return z.object({
    preset: preset.optional().openapi({
      description:
        "The name of the theme preset that the theme was built from. Absent when none is recorded.",
      example: "default",
    }),
    themeMode: z.enum(["light", "dark", "user"]).optional().openapi({
      description:
        "light or dark: the portal always uses that theme. user: it follows the visitor's preference. Absent: user.",
      example: "user",
    }),
    light: colors.optional().openapi({
      description: "The token values of the light theme",
    }),
    dark: colors.optional().openapi({
      description: "The token values of the dark theme",
    }),
  });
};
const theme = themeOf(cssValue, z.string().max(64));
const displayModes = ["logo_and_name", "logo_only", "custom_logo"] as const;

const readColors = (value: unknown) =>
  Object.fromEntries(
    colorKeys.flatMap((key) => {
      const color = str(record(value)[key]);
      return color === undefined ? [] : [[key, color]];
    }),
  );

/** Receipt fields: what this area writes. Logo and favicon keys belong to the files routes. */
export const brandingReceipt = [
  "brandingConfig",
  "customCss",
  "headerDisplayMode",
  "headerDisplayName",
] as const;

export default settingsArea({
  name: "branding",
  title: "Branding",
  label: "branding",
  response: z.object({
    theme: themeOf(z.string(), z.string()).openapi({
      description:
        "The portal theme: the preset, the theme mode and the light and dark token values",
    }),
    scriptHost: z.string().nullable().openapi({
      description:
        "Currently verified isolated Help Center host eligible to run scripts. Null when unavailable.",
      example: null,
    }),
    customJs: z.string().openapi({
      description:
        "Admin only. Script for a verified, isolated public Help Center domain. Empty when absent.",
      example: "",
    }),
    customJsDomain: z.string().nullable().openapi({
      description:
        "The domain bound when the script was saved. A replaced or revoked domain does not serve it.",
      example: null,
    }),
    customCss: z.string().openapi({
      description:
        "Custom CSS for the portal, applied after the theme styles. Empty when none is set.",
      example: ".portal-header { letter-spacing: 0.01em; }",
    }),
    headerDisplayMode: z.string().openapi({
      description:
        "How the brand shows in the portal header. logo_and_name: the square logo and the display name (the default). logo_only: the square logo alone. custom_logo: the header logo (a horizontal wordmark).",
      example: "logo_and_name",
    }),
    headerDisplayName: z.string().nullable().openapi({
      description:
        "The name shown next to the logo in logo_and_name mode. Null: the workspace name.",
      example: "Acme Feedback",
    }),
  }),
  read: async (row, db) => {
    const config = parseJson(row.brandingConfig);
    const mode = config.themeMode;
    const script = savedScript(row.metadata);
    const binding = await verifiedHelpCenter(db);
    return {
      theme: {
        preset: str(config.preset),
        themeMode:
          mode === "light" || mode === "dark" || mode === "user"
            ? (mode as "light" | "dark" | "user")
            : undefined,
        light: config.light ? readColors(config.light) : undefined,
        dark: config.dark ? readColors(config.dark) : undefined,
      },
      scriptHost: binding?.domain ?? null,
      customJs: script?.code ?? "",
      customJsDomain: script?.domain ?? null,
      customCss: row.customCss ?? "",
      headerDisplayMode: row.headerDisplayMode ?? "logo_and_name",
      headerDisplayName: row.headerDisplayName,
    };
  },
  patch: z.object({
    customJs: scriptCode.optional().openapi({
      description:
        "JavaScript for the verified custom Help Center only, maximum 10 KiB UTF-8. Empty clears it. Excluded from undo receipts.",
      example: "",
    }),
    customJsDomain: z.string().max(200).optional().openapi({
      description:
        "The verified hostname shown in the editor, required with nonempty customJs to prevent cross-domain saves.",
      example: "help.acme.org",
    }),
    /** Replaces the whole theme. */
    theme: theme.optional().openapi({
      description:
        "The new theme. Replaces the stored theme whole: tokens left out are cleared, not kept. A token value cannot contain ; { } < or >.",
    }),
    customCss: z
      .string()
      .max(50 * 1024)
      .optional()
      .openapi({
        description:
          "Custom CSS for the portal, applied after the theme styles. An empty string removes it.",
        example: ".portal-header { letter-spacing: 0.01em; }",
      }),
    headerDisplayMode: z.enum(displayModes).optional().openapi({
      description:
        "How the brand shows in the portal header. logo_and_name: the square logo and the display name. logo_only: the square logo alone. custom_logo: the header logo (a horizontal wordmark), set with PUT /settings/header-logo.",
      example: "logo_and_name",
    }),
    headerDisplayName: z
      .string()
      .trim()
      .max(100)
      .nullable()
      .optional()
      .openapi({
        description:
          "The name shown next to the logo in logo_and_name mode. Null or an empty string clears it, so the workspace name shows.",
        example: "Acme Feedback",
      }),
  }),
  receipt: brandingReceipt,
  apply: async (row, patch, db) => ({
    metadata: await scriptMetadata(
      db,
      row.metadata,
      patch.customJs,
      patch.customJsDomain,
    ),
    brandingConfig: patch.theme && JSON.stringify(patch.theme),
    customCss: patch.customCss,
    headerDisplayMode: patch.headerDisplayMode,
    headerDisplayName:
      patch.headerDisplayName === undefined
        ? undefined
        : patch.headerDisplayName || null,
  }),
});
