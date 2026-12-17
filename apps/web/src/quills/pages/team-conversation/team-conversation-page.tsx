import { InboxShortcuts } from "../inbox-shortcuts/inbox-shortcuts";
import { useInboxSnooze } from "../team-conversations/use-inbox-snooze";
import { useTeamConversationPage } from "./use-team-conversation-page";
import { TeamStateView } from "../../team/team-state-view";
import { DetailLayout } from "../../ui/inbox/detail-layout";
import { PageFrame } from "../../ui/page-frame";
import { ConversationListPane } from "../team-conversations/conversation-list-pane";
import { ConversationAiPendingPanel } from "../team-pending-actions/conversation-ai-pending-panel";
import { ConversationComposer } from "./parts/conversation-composer";
import { ConversationHeader } from "./parts/conversation-header";
import { emailSecurityOf } from "./email-security";
import { ConversationBulkList } from "../inbox-bulk/conversation-bulk-list";
import { ConversationListRows } from "./parts/conversation-list-rows";
import { ConversationProperties } from "./parts/conversation-properties";
import { MessageList } from "./parts/message-list";
import { SaveCurrentView } from "./parts/save-current-view";

export interface TeamConversationPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

const composerDefaultTo = (email?: string | null) =>
  email ? [email] : undefined;

/** One conversation (design section 2): the list it came from, the thread with its composer, and the right panel. */
export function TeamConversationPage(props: TeamConversationPageProps) {
  const {
    t,
    team,
    remember,
    workspaceId,
    conversationId,
    context,
    saving,
    setSaving,
    setReplyingThreadId,
    restoredDraft,
    setRestoredDraft,
    conversation,
    messages,
    target,
    threadItems,
    targetStatus,
    views,
    waiting,
    list,
    people,
    myPrincipalId,
    viewers,
    data,
    items,
    go,
    back,
    nav,
    customer,
    problem,
    title,
  } = useTeamConversationPage(props);

  const rowSnooze = useInboxSnooze(undefined, false, items);
  return (
    <PageFrame
      titleKey="team-conversations.conversation"
      displayTitle={data ? customer : undefined}
      variant="app"
      landmark={false}
    >
      <InboxShortcuts
        key={JSON.stringify([workspaceId, team.viewer.id, conversationId])}
        item={data}
        onOpen={go}
      />
      <DetailLayout
        listLabel={title}
        list={
          <ConversationListPane
            workspaceId={workspaceId}
            context={context}
            views={views.data?.items ?? []}
            people={people}
            headingLevel={2}
            onSearch={(q) => remember({ q })}
            onSaveView={
              team.permissions.create ? () => setSaving(true) : undefined
            }
          >
            {rowSnooze.panel}
            <ConversationBulkList
              context={context}
              items={items}
              active={conversationId}
            >
              <ConversationListRows
                onSnooze={rowSnooze.open}
                workspaceId={workspaceId}
                context={context}
                items={items}
                list={list}
                loading={waiting || list.isLoading}
                quiet={Boolean(problem)}
                people={people}
                activeId={conversationId}
                onOpen={go}
              />
            </ConversationBulkList>
          </ConversationListPane>
        }
        propertiesLabel={t("team-conversations.properties.panel")}
        properties={
          data ? (
            <ConversationProperties
              key={conversationId}
              workspaceId={workspaceId}
              conversation={data}
              emailSecurity={emailSecurityOf(messages.data?.items)}
            />
          ) : null
        }
      >
        <ConversationHeader
          workspaceId={workspaceId}
          conversation={data}
          people={people}
          viewers={viewers}
          myPrincipalId={myPrincipalId}
          onBack={back}
          onPrevious={nav.previous}
          onNext={nav.next}
        />
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <TeamStateView
            loading={conversation.isLoading || messages.isLoading}
            problem={problem}
            onRetry={() => {
              void conversation.refetch();
              void messages.refetch();
            }}
          >
            <p
              role="status"
              className="text-xs text-muted-foreground empty:hidden"
            >
              {targetStatus}
            </p>
            {data && threadItems ? (
              <MessageList
                key={`${workspaceId}:${team.viewer.id}:${conversationId}`}
                workspaceId={workspaceId}
                conversationId={conversationId}
                closed={data.status === "closed"}
                messages={threadItems}
                target={target}
                customerName={customer}
                customerAvatarUrl={data.visitorAvatarUrl}
                people={people}
                onRestoreDraft={(text) =>
                  setRestoredDraft((prev) => ({
                    conversationId,
                    text,
                    seq: (prev?.seq ?? 0) + 1,
                  }))
                }
              />
            ) : null}
          </TeamStateView>
        </div>
        {data ? (
          <>
            <ConversationAiPendingPanel
              workspaceId={workspaceId}
              conversationId={conversationId}
            />
            <ConversationComposer
              key={conversationId}
              workspaceId={workspaceId}
              conversationId={conversationId}
              customerName={customer}
              isEmailChannel={data.channel === "email"}
              mailboxId={data.mailboxId}
              defaultTo={composerDefaultTo(data.visitorEmail)}
              people={people}
              viewers={viewers}
              onReplyingChange={(isReplying) =>
                setReplyingThreadId(isReplying ? conversationId : null)
              }
              restoredDraft={
                restoredDraft?.conversationId === conversationId
                  ? restoredDraft
                  : null
              }
              onRestoredDraftConsumed={() => setRestoredDraft(null)}
            />
          </>
        ) : null}
      </DetailLayout>
      <SaveCurrentView
        workspaceId={workspaceId}
        conversationId={conversationId}
        context={context}
        open={saving}
        onOpenChange={setSaving}
      />
    </PageFrame>
  );
}
