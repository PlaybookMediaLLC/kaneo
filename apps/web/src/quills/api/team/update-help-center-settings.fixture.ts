import type { UpdateHelpCenterSettingsResponse } from "./update-help-center-settings";
export const updateHelpCenterSettingsFixture = {
  ok: (overrides: Partial<UpdateHelpCenterSettingsResponse> = {}) =>
    ({
      ...{
        homepageTitle: "value",
        homepageDescription: "value",
        headerLinks: [],
        locales: { default: "value", additional: [], chrome: [] },
        autoTranslate: { enabled: false, protectedTerms: [] },
        seo: {
          metaDescription: "value",
          sitemapEnabled: false,
          structuredDataEnabled: false,
          indexable: false,
        },
      },
      ...overrides,
    }) satisfies UpdateHelpCenterSettingsResponse,
  problem: (status: 401 | 403 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
