import { expect, it, vi } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { DayItems } from "./day-items";
it("links a scheduled announcement to its editor without an unnecessary expander", () => {
  const items = [
    {
      at: "2026-12-20T00:00:00Z",
      title: "December changes",
      path: "/changelog/news",
      label: "scheduledDay" as const,
    },
  ];
  const view = renderComponent(
    teamElement(
      <DayItems items={items} today={false} show={false} onToggle={vi.fn()} />,
    ),
  );
  expect(view.getByRole("link", { name: /Scheduled/ })).toHaveAttribute(
    "href",
    "/feedback/workspace_test_1/changelog/news",
  );
  expect(view.queryByRole("button")).toBeNull();
});
