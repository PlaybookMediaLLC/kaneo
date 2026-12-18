import { it, expect } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { fireEvent } from "@testing-library/react";
import { mockApi } from "../../../test/mock-api";
import { getCsatReportFixture } from "../../../api/team/get-csat-report.fixture";
import { listCsatResponsesFixture } from "../../../api/team/list-csat-responses.fixture";
import { CsatInsights } from "./csat-insights";
it.each([
  ["Channel", "byChannel", "Email", "email", "channel"],
  ["Teammate", "byAgent", "Unassigned", "unassigned", "agentPrincipalId"],
  ["Team", "byTeam", "Unassigned", "unassigned", "teamId"],
] as const)(
  "filters both response list and summary by %s",
  async (label, group, name, id, key) => {
    const api = mockApi();
    const metric = { ratings: 8, average: 4.5, positiveRate: 0.75 };
    api.reply({});
    api.reply(
      getCsatReportFixture.ok({
        summary: {
          ...metric,
          negativeRate: 0,
          responseRate: null,
          requested: 0,
        },
        [group]: [{ id, name, ...metric }],
      }),
    );
    api.reply(listCsatResponsesFixture.ok());
    api.reply(
      getCsatReportFixture.ok({
        summary: {
          ratings: 1,
          average: 5,
          positiveRate: 1,
          negativeRate: 0,
          requested: 2,
          responseRate: 0.5,
        },
      }),
    );
    api.reply(listCsatResponsesFixture.ok());
    const view = renderComponent(
      teamElement(
        <CsatInsights
          workspaceId="workspace_test_1"
          from="2026-01-01T00:00:00Z"
          to="2026-02-01T00:00:00Z"
        />,
        { manageSettings: false },
      ),
    );
    await view.findByText(/No responses match/);
    fireEvent.click(view.getByRole("button", { name: label }));
    fireEvent.click(view.getByRole("button", { name }));
    expect(await view.findByText("50%")).toBeVisible();
    await view.findByText(/No responses match/);
    for (const operation of [
      "getQuillsCsatReport",
      "listQuillsCsatResponses",
    ]) {
      expect(new URL(api.calls(operation)[1]!.url).searchParams.get(key)).toBe(
        id,
      );
    }
    expect(view.getByRole("button", { name: /Clear filter/ })).toBeVisible();
  },
);
