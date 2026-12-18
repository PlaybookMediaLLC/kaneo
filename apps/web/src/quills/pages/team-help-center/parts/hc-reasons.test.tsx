import { it, expect, vi } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
import { HcReasons } from "./hc-reasons";

it("uses the article and period being inspected", async () => {
  const api = mockApi();
  api.reply({
    reasons: [
      { id: "f1", createdAt: "2026-10-20T00:00:00Z", reason: "Missing a step" },
    ],
  });
  const v = renderComponent(
    teamElement(
      <HcReasons
        article={{ id: "a1", title: "Guide" }}
        days="7"
        close={vi.fn()}
      />,
    ),
  );
  await v.findByText("Missing a step");
  const url = new URL(api.calls()[0]!.url);
  expect(url.pathname).toContain("/articles/a1/feedback-reasons");
  expect(url.searchParams.get("days")).toBe("7");
});
