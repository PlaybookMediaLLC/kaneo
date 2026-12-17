import { updateConversationMessageFixture } from "../../../api/team/update-conversation-message.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { useMessageActions, type ThreadMessage } from "../use-message-actions";
import { ActionProblem } from "./action-problem";
import { ThreadActions } from "./thread-actions";

export function renderActions(
  fields: Partial<ThreadMessage> = {},
  mine = true,
  write = true,
) {
  const api = mockApi();
  const message = updateConversationMessageFixture.ok({
    senderType: "agent",
    isInternal: true,
    content: "Private note",
    ...fields,
  });
  function Thread() {
    const actions = useMessageActions();
    return (
      <>
        <ThreadActions message={message} actions={actions} mine={mine}>
          <p>{message.content}</p>
        </ThreadActions>
        <ActionProblem problem={actions.problem} />
      </>
    );
  }
  const view = renderComponent(
    <TeamRuntimeProvider
      value={{
        workspaceId: "ws1",
        viewer: { kind: "user", id: "user1" },
        permissions: {
          read: true,
          create: false,
          update: write,
          delete: write,
          manageSettings: false,
        },
      }}
    >
      <Thread />
    </TeamRuntimeProvider>,
  );
  return { api, view };
}
