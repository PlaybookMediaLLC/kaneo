import type { GetPublicPortalConfigResponse } from "./get-public-portal-config";
export const getPublicPortalConfigFixture = {
  ok: (overrides: Partial<GetPublicPortalConfigResponse> = {}) =>
    ({
      ...{
        name: "value",
        features: {
          allowAnonymous: false,
          allowEditAfterEngagement: false,
          allowDeleteAfterEngagement: false,
          showPublicEditHistory: false,
          ai: true,
        },
        portalAccess: { isPrivate: false },
        nav: {
          tabs: {
            feedback: true,
            roadmap: true,
            changelog: true,
            help: true,
            support: true,
            status: true,
          },
          links: [],
        },
        branding: {
          logoUrl: "value",
          faviconUrl: null,
          headerLogoUrl: null,
          showPoweredBy: true,
          theme: { themeMode: "light", light: {}, dark: {} },
          headerDisplayMode: "logo_and_name",
          headerDisplayName: "value",
        },
      },
      ...overrides,
    }) satisfies GetPublicPortalConfigResponse,
  problem: (status: 404) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
