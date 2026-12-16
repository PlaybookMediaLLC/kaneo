import { act, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { getWorkflowFixture } from "../../api/team/get-workflow.fixture";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { ruleOptions } from "./rule-options";
import { useRuleChanges } from "./use-rule-changes";

it("keeps local edits and refuses to write if the server version changed", async () => {
  const api = mockApi();
  const isCurrent = vi.fn(async () => false);
  const workflow = getWorkflowFixture.ok({
    triggerType: "message.created",
    graph: { nodes: [{ id: "t", type: "trigger" }], edges: [] },
  });
  let result: ReturnType<typeof useRuleChanges>;
  renderPage(() => {
    result = useRuleChanges({
      workflow,
      options: ruleOptions(),
      refresh: vi.fn(),
      isCurrent,
    });
    return null;
  }, meta);
  act(() => result.change({ ...result.draft!, name: "Local" }));
  await act(() => result.save());
  await waitFor(() => expect(result.problem?.kind).toBe("conflict"));
  expect(isCurrent).toHaveBeenCalledOnce();
  expect(result!.draft?.name).toBe("Local");
  expect(api.calls()).toHaveLength(0);
});
