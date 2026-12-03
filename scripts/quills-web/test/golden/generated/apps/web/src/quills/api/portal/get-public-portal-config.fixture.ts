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
          ai: false,
        },
        portalAccess: { isPrivate: false },
        nav: {
          tabs: {
            feedback: false,
            roadmap: false,
            changelog: false,
            help: false,
            support: false,
            status: false,
          },
          links: [],
        },
        branding: {
          logoUrl: null,
          faviconUrl: null,
          headerLogoUrl: null,
          showPoweredBy: false,
          theme: { themeMode: "light", light: {}, dark: {} },
          headerDisplayMode: "logo_and_name",
          headerDisplayName: null,
        },
      },
      ...overrides,
    }) satisfies GetPublicPortalConfigResponse,
  problem: (status: 404) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
