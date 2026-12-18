import { expect, it, vi } from "vite-plus/test";
import { fireEvent } from "@testing-library/react";
import { renderComponent, teamElement } from "../../../test/render";
import { now, sample } from "../overview.fixture";
import { WorkSummary } from "./work-summary";
it("opens the announcement picker rather than publishing and links to the queue", () => {
  const onAnnounce = vi.fn();
  const view = renderComponent(
    teamElement(
      <WorkSummary now={now} data={sample} onAnnounce={onAnnounce} />,
    ),
  );
  expect(view.getByRole("link", { name: /Open queue/ })).toHaveAttribute(
    "href",
    "/feedback/workspace_test_1/conversations/queue",
  );
  fireEvent.click(view.getByRole("button", { name: /Unannounced changes/ }));
  expect(onAnnounce).toHaveBeenCalledTimes(1);
});
