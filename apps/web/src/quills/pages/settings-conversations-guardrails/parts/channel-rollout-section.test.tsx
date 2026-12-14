import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { getAssistantChannelsFixture } from "../../../api/team/get-assistant-channels.fixture";
import { listAssistantEvalRunsFixture } from "../../../api/team/list-assistant-eval-runs.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { ChannelRolloutSection } from "./channel-rollout-section";

function renderSection() {
  return renderComponent(
    <TeamRuntimeProvider
      value={{
        workspaceId: "workspace_test_1",
        viewer: { kind: "user", id: "user_test_1" },
        permissions: {
          read: true,
          create: true,
          update: true,
          delete: true,
          manageSettings: true,
          viewRevenue: true,
        },
      }}
    >
      <ChannelRolloutSection workspaceId="workspace_test_1" />
    </TeamRuntimeProvider>,
  );
}

describe("ChannelRolloutSection", () => {
  it("shows the locked eval banner when no passing eval run exists", async () => {
    const api = mockApi();
    api.reply(getAssistantChannelsFixture.ok({ channels: [] }));
    api.reply(listAssistantEvalRunsFixture.ok({ items: [] }));

    const view = renderSection();
    expect(
      await view.findByText(
        "Auto mode is locked until the latest guardrail evaluation passes.",
      ),
    ).toBeVisible();
    expect(view.getByText("Messenger")).toBeVisible();
    expect(view.getByText("SMS (Twilio)")).toBeVisible();
  });

  it("shows a conflict alert when switching a channel is rejected by the eval gate", async () => {
    const api = mockApi();
    api.reply(
      getAssistantChannelsFixture.ok({
        channels: [
          { channel: "messenger", mode: "off", confidenceThreshold: 0.75 },
        ],
      }),
    );
    api.reply(listAssistantEvalRunsFixture.ok({ items: [] }));
    api.reply({ message: "Eval required" }, 409);

    const view = renderSection();
    const sliders = await view.findAllByRole("slider");
    fireEvent.change(sliders[0]!, { target: { value: "0.8" } });
    fireEvent.click(view.getAllByRole("button", { name: "Save" })[0]!);

    await waitFor(() =>
      expect(view.getByRole("alert")).toHaveTextContent(
        "Auto mode requires a passing guardrail evaluation run first.",
      ),
    );
  });
});
