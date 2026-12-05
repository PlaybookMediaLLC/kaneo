import { HTTPException } from "hono/http-exception";
import { apiRouter, z } from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import { defineQuillsRoute } from "../framework/define-route";
import { imageRedirect } from "../framework/files";

const notFound = () =>
  new HTTPException(404, { message: "No uploaded branding image" });

const brandingAssets = {
  logo: {
    path: "/branding/logo",
    column: "logoKey",
    operationId: "getQuillsBrandingLogo",
    summary: "Open the workspace's uploaded logo",
  },
  favicon: {
    path: "/branding/favicon",
    column: "faviconKey",
    operationId: "getQuillsBrandingFavicon",
    summary: "Open the workspace's uploaded favicon",
  },
  header_logo: {
    path: "/branding/header-logo",
    column: "headerLogoKey",
    operationId: "getQuillsBrandingHeaderLogo",
    summary: "Open the workspace's uploaded header logo",
  },
  widget_icon: {
    path: "/widget/launcher-icon",
    column: "widgetIconKey",
    operationId: "getQuillsWidgetLauncherIcon",
    summary: "Open the workspace's uploaded widget launcher icon",
  },
} as const;

type BrandingKind = keyof typeof brandingAssets;

function brandingImageRoute(kind: BrandingKind) {
  const asset = brandingAssets[kind];
  const column = settings[asset.column];
  return defineQuillsRoute({
    audience: "public",
    method: "get",
    path: asset.path,
    operationId: asset.operationId,
    summary: asset.summary,
    description:
      "Durable public branding image URL carrying a content version query param. Redirects on demand to a short-lived signed storage URL so email clients and cached widget configs never see expired signatures.",
    action: "read",
    query: z.object({ v: z.string().max(64).optional() }),
    response: z.object({ key: z.string() }),
    responseDescription: "Redirect to the branding image",
    errors: { 404: "No uploaded branding image" },
    handler: async ({ db }) => {
      const [row] = await db.select({ key: column }).from(settings).limit(1);
      if (!row?.key) throw notFound();
      return { key: row.key };
    },
    location: async ({ key }) => {
      const target = await imageRedirect(key);
      if (!target) throw notFound();
      return target;
    },
  });
}

export default apiRouter()
  .openapi(...brandingImageRoute("logo"))
  .openapi(...brandingImageRoute("favicon"))
  .openapi(...brandingImageRoute("header_logo"))
  .openapi(...brandingImageRoute("widget_icon"));
