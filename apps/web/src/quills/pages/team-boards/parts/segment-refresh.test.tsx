import { it, expect } from "vite-plus/test";
import { waitFor } from "@testing-library/react";
import { choose } from "../../../test/actions";
import { mockApi } from "../../../test/mock-api";
import { renderComponent, teamElement } from "../../../test/render";
import { updateSegmentFixture } from "../../../api/team/update-segment.fixture";
import { SegmentRefresh } from "./segment-refresh";

const segment = updateSegmentFixture.ok({
  name: "Business",
  memberCount: 12,
  lastEvaluatedAt: new Date(Date.now() - 480000).toISOString(),
  evaluationInterval: "1h",
});
it("shows the last successful refresh and keeps manager controls out of the viewer experience", () => {
  const api = mockApi();
  const view = renderComponent(
    teamElement(<SegmentRefresh segment={segment} editable />, {
      manageSettings: false,
    }),
  );
  expect(view.getByText(/12 members/)).toBeVisible();
  expect(view.getByText(/Updated 8m ago/)).toBeVisible();
  expect(view.getByText("Hourly")).toBeVisible();
  expect(view.queryByRole("combobox")).toBeNull();
  expect(api.calls()).toHaveLength(0);
});
it.each([
  ["invalid_rules", "Check the segment rules"],
  ["too_large", "More than 10,000 customers match"],
  ["failed", "Refresh failed"],
] as const)(
  "explains %s when the previous members are retained",
  (evaluationStatus, label) => {
    const view = renderComponent(
      teamElement(
        <SegmentRefresh
          segment={{ ...segment, evaluationStatus, lastEvaluatedAt: null }}
          editable={false}
        />,
      ),
    );
    expect(view.getByText(/Not evaluated yet/)).toBeVisible();
    expect(view.getByText(new RegExp(label))).toBeVisible();
    expect(view.queryByRole("combobox")).toBeNull();
  },
);
it("changes the schedule without writing visibility or overwriting the rules", async () => {
  const api = mockApi();
  api.reply({ ...segment, evaluationInterval: "off" });
  renderComponent(teamElement(<SegmentRefresh segment={segment} editable />));
  await choose("Refresh schedule for Business", "Periodic refresh off");
  await waitFor(() => expect(api.calls("updateQuillsSegment")).toHaveLength(1));
  const request = api.calls()[0]!;
  expect(new URL(request.url).pathname).toBe(
    "/api/quills/workspace_test_1/segments/" + segment.id,
  );
  expect(await request.json()).toEqual({ evaluationInterval: "off" });
});
