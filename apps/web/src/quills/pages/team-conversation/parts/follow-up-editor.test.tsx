import { expect, it, vi } from "vite-plus/test";
import { getReplyFollowUpsFixture } from "../../../api/team/get-reply-follow-ups.fixture";
import { renderComponent } from "../../../test/render";
import { press, choose } from "../../../test/actions";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { FollowUpEditor } from "./follow-up-editor";

it("uses the server's action list and limit for a one-off reply", async () => {
  const onUse = vi.fn();
  const view = renderComponent(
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
      <FollowUpEditor
        config={getReplyFollowUpsFixture.ok({
          maxActions: 1,
          actionTypes: ["close", "set_priority"],
          priorities: ["medium", "high"],
        })}
        actions={[]}
        onClose={vi.fn()}
        onUse={onUse}
      />
    </TeamRuntimeProvider>,
  );
  press("Add action");
  expect(view.getByRole("button", { name: "Add action" })).toBeDisabled();
  await choose("Actions", "Set priority");
  await choose("Priority", "High");
  press("Use for this reply");
  expect(onUse).toHaveBeenCalledWith([
    { type: "set_priority", priority: "high" },
  ]);
});
