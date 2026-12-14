import { act } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { getWorkflowFixture } from "../../api/team/get-workflow.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { useWorkflowMutations } from "./use-workflow-mutations";

describe("useWorkflowMutations", () => {
  it("publishes and pauses workflows via generated mutations", async () => {
    const api = mockApi();
    const wf = getWorkflowFixture.ok({ id: "wf_1", status: "live" });
    api.reply(wf);
    api.reply({ ...wf, status: "paused" });
    const view = renderQuillsHook(
      () => useWorkflowMutations("workspace_test_1"),
      {
        wrapper: ({ children }) => (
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
              },
            }}
          >
            {children}
          </TeamRuntimeProvider>
        ),
      },
    );
    await act(async () => {
      await view.result.current.publish("wf_1");
      await view.result.current.pause("wf_1");
    });
    expect(api.calls("publishQuillsWorkflow")).toHaveLength(1);
    expect(api.calls("pauseQuillsWorkflow")).toHaveLength(1);
  });
});
