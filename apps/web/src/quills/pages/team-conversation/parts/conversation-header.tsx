import { useConversationHeader } from "../use-conversation-header";
import type { GetConversationResponse } from "../../../api/team/get-conversation";
import type { ThreadViewer } from "../../../core/thread-viewer.type";
import { DetailHeader } from "../../../ui/inbox/detail-header";
import { ThreadViewersAvatars } from "../../../ui/inbox/thread-viewers-avatars";
import { PersonAvatar } from "../../../ui/person-avatar";
import type { Teammate } from "../../team-conversations/conversation-list";
import { ActionProblem } from "./action-problem";
import { AssigneePicker } from "../assignee-picker";
import { ConversationMenu } from "./conversation-menu";
import { MailboxThreadActions } from "./mailbox-thread-actions";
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
export function ConversationHeader(props: ConversationHeaderProps) {
  const {
    workspaceId,
    conversation,
    people,
    viewers = [],
    myPrincipalId,
    ...move
  } = props;
  const {
    t,
    team,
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
    star,
    moveFolder,
    markUnread,
    offerSolution,
    changes,
    sender,
    param,
    locked,
    reset,
    spam,
    canMoveInbox,
    domain,
    blocked,
    ipBlocked,
    name,
  } = useConversationHeader(props);

  const scope = [workspaceId, team.viewer.id, conversation?.id];
  const canRun =
    conversation?.visibility === "shared" &&
    !locked &&
    !team.permissionsLoading;
  const run = (fn: () => void) => () => {
    reset();
    fn();
  };
  return (
    <>
      <DetailHeader
        {...move}
        actions={
          conversation ? (
            <>
              <MailboxThreadActions
                workspaceId={workspaceId}
                conversationId={conversation.id}
                isStarred={conversation.isStarred}
                visibility={conversation.visibility}
                ownerPrincipalId={conversation.ownerPrincipalId}
                myPrincipalId={myPrincipalId}
                people={people}
                disabled={locked}
                onToggleStar={(starred) => {
                  reset();
                  star.mutate({ param, json: { starred } });
                }}
              />
              <ThreadViewersAvatars viewers={viewers} />
              <AssigneePicker
                value={conversation.assignedAgentPrincipalId}
                people={people}
                myPrincipalId={myPrincipalId}
                disabled={locked}
                onChange={(assigneePrincipalId) => {
                  reset();
                  assign.mutate({ param, json: { assigneePrincipalId } });
                }}
              />
              <StatusButton
                status={conversation.status}
                disabled={locked}
                onResolve={run(() =>
                  status.mutate({ param, json: { status: "closed" } }),
                )}
                onReopen={run(() =>
                  spam
                    ? restore.mutate({ param })
                    : status.mutate({ param, json: { status: "open" } }),
                )}
              />
              <ConversationMenu
                key={JSON.stringify(scope)}
                domain={domain}
                ruleConversationId={canRun ? conversation.id : undefined}
                status={conversation.status}
                spam={spam}
                archived={Boolean(conversation.archivedAt)}
                blocked={blocked}
                ipBlocked={ipBlocked}
                disabled={locked}
                onMarkUnread={run(() => markUnread.mutate({ param, json: {} }))}
                onMoveInbox={
                  canMoveInbox
                    ? run(() =>
                        moveFolder.mutate({
                          param,
                          json: { folderRole: "inbox" },
                        }),
                      )
                    : undefined
                }
                onOfferSolution={run(() => offerSolution.mutate())}
                onSnooze={run(() =>
                  status.mutate({ param, json: { status: "snoozed" } }),
                )}
                onUnsnooze={run(() =>
                  status.mutate({ param, json: { status: "open" } }),
                )}
                onSpam={run(() =>
                  end.mutate({ param, json: { reason: "spam" } }),
                )}
                onNotSpam={run(() => restore.mutate({ param }))}
                onArchive={run(() => archive.mutate({ param }))}
                onUnarchive={run(() => unarchive.mutate({ param }))}
                onBlock={run(() => block.mutate({ param: sender }))}
                onUnblock={run(() => unblock.mutate({ param: sender }))}
                onBlockIp={run(() => blockIp.mutate({ param }))}
                onUnblockIp={run(() => unblockIp.mutate({ param }))}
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
          {conversation?.tags.length ? (
            <p
              className="truncate text-xs text-muted-foreground"
              aria-label={t("team-conversations.properties.tags")}
            >
              {conversation.tags.map((tag) => tag.name).join(" · ")}
            </p>
          ) : null}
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
