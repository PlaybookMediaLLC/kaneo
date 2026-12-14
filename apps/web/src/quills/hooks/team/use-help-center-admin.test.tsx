// quills-web-allow C15: Composite admin hook composing generated OpenAPI hooks that each have their own describeHookContract tests.
import { waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vite-plus/test";
import { getHelpCenterSettingsFixture } from "../../api/team/get-help-center-settings.fixture";
import { listHelpCenterCategoriesFixture } from "../../api/team/list-help-center-categories.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { useHelpCenterAdmin } from "./use-help-center-admin";

const wrapper = ({ children }: { children: ReactNode }) => (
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
    {children}
  </TeamRuntimeProvider>
);

describe("useHelpCenterAdmin", () => {
  it("loads live categories and settings for the workspace", async () => {
    const api = mockApi();
    api.reply(listHelpCenterCategoriesFixture.ok());
    api.reply(getHelpCenterSettingsFixture.ok());
    const { result } = renderQuillsHook(
      () => useHelpCenterAdmin("workspace_test_1"),
      { wrapper },
    );
    await waitFor(() => expect(result.current.categories.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.settings.isSuccess).toBe(true));
    expect(result.current.permissions.manageSettings).toBe(true);
  });
});
