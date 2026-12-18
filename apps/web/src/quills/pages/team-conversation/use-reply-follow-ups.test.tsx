import { expect, it } from "vite-plus/test";
import { act, waitFor } from "@testing-library/react";
import { getReplyFollowUpsFixture } from "../../api/team/get-reply-follow-ups.fixture";
import { renderQuillsHook } from "../../test/render";
import { mockApi } from "../../test/mock-api";
import { TeamRuntimeProvider } from "../../team/runtime";
import { useReplyFollowUps } from "./use-reply-follow-ups";

it("keeps in-progress edits on network failure and clears sensitive actions on permission loss", async () => {
  const api = mockApi();
  const config = getReplyFollowUpsFixture.ok({
    presets: [{ name: "Resolve", actions: [{ type: "close" }] }],
    defaultName: "Resolve",
  });
  api.reply(config);
  const hook = renderQuillsHook(() => useReplyFollowUps(true, "reply"), {
    wrapper: ({ children }) => (
      <TeamRuntimeProvider
        value={{
          workspaceId: "ws",
          viewer: { kind: "user", id: "one" },
          permissions: {
            read: true,
            update: true,
            manageSettings: false,
            delete: false,
            create: false,
          },
        }}
      >
        {children}
      </TeamRuntimeProvider>
    ),
  });
  const current = () => hook.result.current;
  await waitFor(() => expect(current().config).toBeDefined());
  act(() => {
    current().setOverride([{ type: "close" }]);
    current().setEditing(true);
  });
  api.fail();
  await act(async () => {
    await current().retry();
  });
  await waitFor(() => expect(current().problem).toBeTruthy());
  expect(current().input).toEqual([{ type: "close" }]);
  expect(current().editing).toBe(true);
  api.reply({}, 403);
  await act(async () => {
    await current().retry();
  });
  await waitFor(() => expect(current().config).toBeUndefined());
  expect(current().input).toEqual([]);
  expect(current().editing).toBe(false);
  expect(current().problem?.kind).toBe("noAccess");
  expect(current().loading).toBe(false);
  api.fail();
  await act(async () => {
    await current().retry();
  });
  await waitFor(() => expect(current().problem?.kind).not.toBe("noAccess"));
  expect(current().input).toEqual([]);
  expect(current().config).toBeUndefined();
  api.reply(config);
  await act(async () => {
    await current().retry();
  });
  await waitFor(() => expect(current().input).toEqual([{ type: "close" }]));
});
