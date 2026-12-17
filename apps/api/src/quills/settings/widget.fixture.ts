import { empty, fixture } from "../framework/contract";
import { preserveAssistantSettings } from "../assistant/seed.fixture";

export const getQuillsWidgetSettings = empty;
export const updateQuillsWidgetSettings = fixture({
  seed: async () => ({}),
  valid: () => ({ body: { enabled: true, tabs: { help: true } } }),
});
export const getQuillsWidgetSecret = empty;
export const rotateQuillsWidgetSecret = empty;
export const mintQuillsWidgetInstallCode = empty;
export const quickSetupQuillsWidget = fixture({
  setup: preserveAssistantSettings,
  seed: async () => ({}),
  valid: () => ({
    body: {
      websiteUrl: "https://app.example.test",
      productDescription: "Fixture product description",
    },
  }),
});
export const getQuillsWidgetDiagnostics = empty;
