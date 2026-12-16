import { act } from "@testing-library/react";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { describe, expect, it } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { getReplyFollowUpsKey } from "../../api/team/get-reply-follow-ups";
import { quillsOperationKey } from "../../api/keys";
import { updateReplyFollowUpsFixture } from "../../api/team/update-reply-follow-ups.fixture";
import { useUpdateReplyFollowUps } from "./use-update-reply-follow-ups";
describe("useUpdateReplyFollowUps", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateReplyFollowUps,
    operationId: "updateQuillsReplyFollowUps",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { version: 0, defaultName: null, presets: [] },
    },
    response: updateReplyFollowUpsFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getReplyFollowUps",
      ),
    ],
  });
});

it("does not restore an evicted viewer's presets when a save finishes", async () => {
  const api = mockApi();
  api.reply(updateReplyFollowUpsFixture.ok());
  const hook = renderQuillsHook(
    () => useUpdateReplyFollowUps({ kind: "user", id: "previous" }),
    {},
  );
  await act(async () => {
    const save = hook.result.current.mutateAsync({
      param: { workspaceId: "workspace_test_1" },
      json: { version: 0, defaultName: null, presets: [] },
    });
    hook.unmount();
    hook.queryClient.removeQueries();
    await save;
  });
  expect(hook.queryClient.getQueryCache().getAll()).toHaveLength(0);
});

it("keeps a newer access denial when a save finishes late", async () => {
  const api = mockApi();
  const viewer = { kind: "user", id: "current" } as const;
  const param = { workspaceId: "workspace_test_1" };
  const key = getReplyFollowUpsKey({ param }, viewer);
  api.reply(updateReplyFollowUpsFixture.ok({ version: 1 }));
  const hook = renderQuillsHook(() => useUpdateReplyFollowUps(viewer), {});
  await act(async () => {
    const save = hook.result.current.mutateAsync({
      param,
      json: { version: 0, defaultName: null, presets: [] },
    });
    hook.queryClient.setQueryData(key, null);
    await save;
  });
  expect(hook.queryClient.getQueryData(key)).toBeNull();
});
