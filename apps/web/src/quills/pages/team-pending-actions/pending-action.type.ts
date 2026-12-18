import type { ListAssistantPendingActionsResponse } from "../../api/team/list-assistant-pending-actions";
import type { ListConversationAssistantDraftsResponse } from "../../api/team/list-conversation-assistant-drafts";

export type PendingActionItem =
  ListAssistantPendingActionsResponse["items"][number];
export type PendingActionStatus = PendingActionItem["status"];
export type AssistantDraftItem =
  ListConversationAssistantDraftsResponse["items"][number];
