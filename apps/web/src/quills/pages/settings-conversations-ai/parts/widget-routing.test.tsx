import { fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent, teamElement } from "../../../test/render";
import { getAssistantSettingsFixture } from "../../../api/team/get-assistant-settings.fixture";
import { listTeamsFixture } from "../../../api/team/list-teams.fixture";
import { WidgetRouting } from "./widget-routing";

const { agent } = getAssistantSettingsFixture.ok();

it("requests teams on expansion, keeps edits on collapse and saves the selected limit", async () => {
  const api = mockApi();
  const save = vi.fn(async () => {});
  api.reply(listTeamsFixture.ok());
  const view = renderComponent(
    teamElement(<WidgetRouting agent={agent} disabled={false} save={save} />),
  );
  expect(api.calls("listQuillsTeams")).toHaveLength(0);
  const summary = view.getByText("Schedule and handoff");
  fireEvent.click(summary);
  const input = await view.findByRole("spinbutton", {
    name: "Maximum answers per conversation",
  });
  expect(input).toHaveValue(5);
  fireEvent.change(input, { target: { value: "8" } });
  fireEvent.click(summary);
  fireEvent.click(summary);
  expect(input).toHaveValue(8);
  fireEvent.click(
    view.getByRole("button", { name: "Save schedule and handoff" }),
  );
  await vi.waitFor(() =>
    expect(save).toHaveBeenCalledWith({
      agentMaxTurns: 8,
      agentSchedule: "always",
      agentHandoffTeamId: null,
    }),
  );
  expect(api.calls("listQuillsTeams")).toHaveLength(1);
});

it("disables the switches and hides team settings without manage-settings access", () => {
  const save = vi.fn();
  const view = renderComponent(
    teamElement(<WidgetRouting agent={agent} disabled save={save} />, {
      manageSettings: false,
    }),
  );
  expect(view.queryByText("Schedule and handoff")).toBeNull();
  for (const control of view.getAllByRole("switch")) fireEvent.click(control);
  expect(save).not.toHaveBeenCalled();
});
