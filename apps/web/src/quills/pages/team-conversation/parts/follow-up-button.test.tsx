import { expect, it } from "vite-plus/test";
import { waitFor } from "@testing-library/react";
import { getReplyFollowUpsFixture } from "../../../api/team/get-reply-follow-ups.fixture";
import { renderComponent } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
import { press } from "../../../test/actions";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { ConversationComposer } from "./conversation-composer";

it("waits for the catalog and hides reply controls on notes", async () => {
  const api = mockApi();
  api.reply(getReplyFollowUpsFixture.ok());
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
      <ConversationComposer
        workspaceId="ws"
        conversationId="one"
        customerName="Ada"
      />
    </TeamRuntimeProvider>,
  );
  expect(view.getByText("Loading follow-up actions…")).toBeVisible();
  const button = view.getByRole("button", { name: "Follow-up actions" });
  await waitFor(() => expect(button).toBeEnabled());
  press("Follow-up actions");
  expect(
    await view.findByRole("dialog", { name: "Follow-up actions" }),
  ).toBeVisible();
  press("Cancel");
  (await view.findByRole("tab", { name: "Internal note" })).click();
  await waitFor(() => expect(button).not.toBeInTheDocument());
});
