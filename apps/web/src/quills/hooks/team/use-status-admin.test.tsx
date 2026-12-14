// quills-web-allow C15: Composite admin hook composing generated OpenAPI hooks that each have their own describeHookContract tests.
import { waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vite-plus/test";
import { getStatusSettingsFixture } from "../../api/team/get-status-settings.fixture";
import { getStatusSummaryFixture } from "../../api/team/get-status-summary.fixture";
import { listStatusComponentsFixture } from "../../api/team/list-status-components.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { useStatusAdmin } from "./use-status-admin";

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

describe("useStatusAdmin", () => {
  it("loads summary, components, and settings for the workspace", async () => {
    const api = mockApi();
    api.reply(getStatusSummaryFixture.ok());
    api.reply(listStatusComponentsFixture.ok());
    api.reply(getStatusSettingsFixture.ok());
    const { result } = renderQuillsHook(
      () => useStatusAdmin("workspace_test_1"),
      { wrapper },
    );
    await waitFor(() => expect(result.current.summary.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.components.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.settings.isSuccess).toBe(true));
  });
});
