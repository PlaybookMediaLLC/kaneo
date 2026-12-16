import { waitFor } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { useRuleOptions } from "./use-rule-options";

it("fetches typed options only for the active workspace and tracks incomplete rosters", async () => {
  const api = mockApi();
  api.reply({ items: [{ id: "tag", name: "Refund" }] });
  api.reply({ teams: [{ id: "team", name: "Billing" }] });
  api.reply({ items: [{ id: "agent", name: "Sam" }], nextOffset: 100 });
  api.reply({ items: [{ key: "price", fieldType: "number" }] });
  let result: ReturnType<typeof useRuleOptions> | undefined;
  renderPage(
    () => {
      result = useRuleOptions(true);
      return null;
    },
    meta,
    { workspaceId: "abc" },
  );
  await waitFor(() => expect(result?.loading).toBe(false));
  expect(result?.options).toMatchObject({
    tags: [{ id: "tag", label: "Refund" }],
    teams: [{ id: "team", label: "Billing" }],
    moreTeammates: true,
    attributes: [{ key: "price" }],
  });
  expect(api.calls().every((request) => request.url.includes("/abc/"))).toBe(
    true,
  );
});
