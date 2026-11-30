import { useConversationHeader } from "../use-conversation-header";

import type { GetConversationResponse } from "../../../api/team/get-conversation";

import type { ThreadViewer } from "../../../core/thread-viewer.type";

import { DetailHeader } from "../../../ui/inbox/detail-header";
import { ThreadViewersAvatars } from "../../../ui/inbox/thread-viewers-avatars";
import { PersonAvatar } from "../../../ui/person-avatar";
import type { Teammate } from "../../team-conversations/conversation-list";
import { ActionProblem } from "./action-problem";
import { AssigneePicker } from "./assignee-picker";
import { ConversationMenu } from "./conversation-menu";
import { StatusButton } from "./status-button";

export interface ConversationHeaderProps {
  workspaceId: string;
  /** Undefined while the conversation loads: the heading still shows, so focus can land on it. */
  conversation?: GetConversationResponse;
  people: readonly Teammate[];
  viewers?: readonly ThreadViewer[];
  myPrincipalId: string | null;
  onBack: () => void;
  onPrevious: () => void;
  onNext: () => void;
}

/** The conversation header (design section 2): the customer, the assignee pill, Resolve and the
 * kebab menu. A spam conversation reopens through the spam restore, back into the inbox lists. */
export function ConversationHeader({
  workspaceId,
  conversation,
  people,
  viewers,
  myPrincipalId,
  ...move
}: ConversationHeaderProps) {
  const {
    t,
    status,
    assign,
    end,
    restore,
    block,
    unblock,
    blockIp,
    unblockIp,
    archive,
    unarchive,
    offerSolution,
    changes,
    sender,
    profile,
    param,
    ip,
    locked,
    reset,
    spam,
    name,
  } = useConversationHeader({
    workspaceId,
    conversation,
    people,
    viewers,
    myPrincipalId,
    ...move,
  });

  return (
    <>
      <DetailHeader
        {...move}
        actions={
          conversation ? (
            <>
              {viewers?.length ? (
                <ThreadViewersAvatars viewers={viewers} />
              ) : null}
              <AssigneePicker
                value={conversation.assignedAgentPrincipalId}
                people={people}
                myPrincipalId={myPrincipalId}
                disabled={locked}
                onChange={(id) => {
                  reset();
                  assign.mutate({ param, json: { assigneePrincipalId: id } });
                }}
              />
              <StatusButton
                status={conversation.status}
                disabled={locked}
                onResolve={() => {
                  reset();
                  status.mutate({ param, json: { status: "closed" } });
                }}
                onReopen={() => {
                  reset();
                  if (spam) restore.mutate({ param });
                  else status.mutate({ param, json: { status: "open" } });
                }}
              />
              <ConversationMenu
                status={conversation.status}
                spam={spam}
                archived={Boolean(conversation.archivedAt)}
                blocked={profile ? Boolean(profile.blockedAt) : null}
                ipBlocked={ip?.available ? Boolean(ip.blockedUntil) : null}
                disabled={locked}
                onOfferSolution={() => {
                  reset();
                  offerSolution.mutate();
                }}
                onSnooze={() => {
                  reset();
                  status.mutate({ param, json: { status: "snoozed" } });
                }}
                onUnsnooze={() => {
                  reset();
                  status.mutate({ param, json: { status: "open" } });
                }}
                onSpam={() => {
                  reset();
                  end.mutate({ param, json: { reason: "spam" } });
                }}
                onNotSpam={() => {
                  reset();
                  restore.mutate({ param });
                }}
                onArchive={() => {
                  reset();
                  archive.mutate({ param });
                }}
                onUnarchive={() => {
                  reset();
                  unarchive.mutate({ param });
                }}
                onBlock={() => {
                  reset();
                  block.mutate({ param: sender });
                }}
                onUnblock={() => {
                  reset();
                  unblock.mutate({ param: sender });
                }}
                onBlockIp={() => {
                  reset();
                  blockIp.mutate({ param });
                }}
                onUnblockIp={() => {
                  reset();
                  unblockIp.mutate({ param });
                }}
              />
            </>
          ) : null
        }
      >
        {conversation ? (
          <PersonAvatar
            colored
            name={name}
            avatarUrl={conversation.visitorAvatarUrl}
            className="size-8 text-xs"
          />
        ) : null}
        <div className="min-w-0">
          <h1 tabIndex={-1} className="truncate font-semibold outline-none">
            {conversation ? name : t("team-conversations.conversation")}
          </h1>
          {conversation?.subject ? (
            <p className="truncate text-xs text-muted-foreground">
              {conversation.subject}
            </p>
          ) : null}
        </div>
      </DetailHeader>
      <div className="px-4 empty:hidden">
        <ActionProblem
          problem={changes.find((change) => change.error)?.error ?? null}
        />
        {offerSolution.isError ? (
          <p role="alert" className="text-xs text-destructive">
            {t("core.problem.failed")}
          </p>
        ) : null}
      </div>
    </>
  );
}
