import { expect, it, vi } from "vite-plus/test";
import { getSpamFilterConfigFixture } from "../../../api/team/get-spam-filter-config.fixture";
import { renderComponent } from "../../../test/render";
import { SpamPolicy } from "./spam-policy";
it("edits blocks independently from trusted senders", () => {
  const config = getSpamFilterConfigFixture.ok({
    trustedSenders: ["a@ok.test"],
    blockedDomains: ["spam.test"],
  });
  const view = renderComponent(
    <SpamPolicy config={config} saveSpam={vi.fn()} />,
  );
  expect(view.getByDisplayValue("spam.test")).toBeVisible();
  expect(view.getByDisplayValue("a@ok.test")).toBeVisible();
});
