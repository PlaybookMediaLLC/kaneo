import { updateConversationMessageFixture } from "../api/team/update-conversation-message.fixture";
import { TeamRuntimeProvider } from "../team/runtime";

import {
  useMessageActions,
  type ThreadMessage,
} from "../pages/team-conversation/use-message-actions";
import { ActionProblem } from "../pages/team-conversation/parts/action-problem";
import { ThreadActions } from "../pages/team-conversation/parts/thread-actions";

export function threadActions(
  fields: Partial<ThreadMessage> = {},
  mine = true,
  write = true,
) {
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
  return (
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
    </TeamRuntimeProvider>
  );
}
