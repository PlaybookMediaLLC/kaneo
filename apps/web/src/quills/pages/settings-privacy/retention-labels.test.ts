import { expect, it } from "vite-plus/test";
import { channelLabels } from "./retention-labels";
import translations from "../../i18n/en-US/settings-product.json";
it("names every retention channel with an existing translation", () => {
  expect(Object.keys(channelLabels)).toEqual(
    Object.keys(translations.privacy.channels),
  );
  for (const [channel, key] of Object.entries(channelLabels))
    expect(key).toBe(`settings-product.privacy.channels.${channel}`);
});
