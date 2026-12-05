import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { applyWorkspacePresetFixture } from "../../../api/team/apply-workspace-preset.fixture";
import { getSetupStateFixture } from "../../../api/team/get-setup-state.fixture";
import { updateSetupStateFixture } from "../../../api/team/update-setup-state.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { press } from "../../../test/actions";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { GetStarted } from "./get-started";

function render(manageSettings = true) {
  return renderComponent(
    <RouterContextProvider
      router={createRouter({
        routeTree: createRootRoute(),
        history: createMemoryHistory(),
      })}
    >
      <TeamRuntimeProvider
        value={{
          workspaceId: "workspace_test_1",
          viewer: { kind: "user", id: "user_1" },
          permissions: {
            read: true,
            create: true,
            update: true,
            delete: manageSettings,
            manageSettings,
          },
        }}
      >
        <GetStarted
          workspaceId="workspace_test_1"
          boards={[{ id: "board_1", name: "Ideas" }]}
        />
      </TeamRuntimeProvider>
    </RouterContextProvider>,
  );
}

describe("GetStarted", () => {
  afterEach(() => window.localStorage.clear());

  it("renders the 5 founder steps and applies workspace presets for managers", async () => {
    const api = mockApi();
    api.reply(getSetupStateFixture.ok());
    api.reply(applyWorkspacePresetFixture.ok({ preset: "solo_founder" }));
    api.reply(updateSetupStateFixture.ok({ completedSteps: ["preset"] }));
    api.reply(
      getSetupStateFixture.ok({
        preset: "solo_founder",
        completedSteps: ["preset"],
      }),
    );

    const view = render(true);
    expect(
      await view.findByRole("heading", {
        level: 2,
        name: "Founder launch checklist",
      }),
    ).toBeVisible();
    expect(view.getByRole("link", { name: "Branding" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/settings\/branding$/),
    );
    expect(view.getByRole("link", { name: "Widget" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/settings\/conversations\/widget$/),
    );
    expect(view.getByRole("link", { name: "Verified releases" })).toBeVisible();

    press("Solo founder");
    await waitFor(() =>
      expect(api.calls("applyQuillsWorkspacePreset")).toHaveLength(1),
    );
  });

  it("persists checklist dismissal on the server for managers", async () => {
    const api = mockApi();
    api.reply(getSetupStateFixture.ok());
    api.reply(updateSetupStateFixture.ok({ dismissed: true }));

    const view = render(true);
    expect(
      await view.findByRole("heading", {
        level: 2,
        name: "Founder launch checklist",
      }),
    ).toBeVisible();

    press("Hide launch checklist");
    expect(
      view.queryByRole("heading", { name: "Founder launch checklist" }),
    ).toBeNull();
    await waitFor(() =>
      expect(api.calls("updateQuillsSetupState")).toHaveLength(1),
    );
  });

  it("hides write controls and never calls preset/setup-state mutations for non-admin teammates", async () => {
    const api = mockApi();
    api.reply(getSetupStateFixture.ok());
    const view = render(false);
    expect(
      await view.findByRole("heading", {
        level: 2,
        name: "Founder launch checklist",
      }),
    ).toBeVisible();
    expect(view.queryByRole("button", { name: "Solo founder" })).toBeNull();
    expect(
      view.queryByRole("button", { name: "Link board delivery" }),
    ).toBeNull();
    expect(view.queryByRole("checkbox")).toBeNull();

    press("Hide launch checklist");
    expect(
      view.queryByRole("heading", { name: "Founder launch checklist" }),
    ).toBeNull();
    expect(api.calls("updateQuillsSetupState")).toHaveLength(0);
    expect(api.calls("applyQuillsWorkspacePreset")).toHaveLength(0);
  });
});
