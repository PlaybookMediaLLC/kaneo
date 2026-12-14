import { FileDiff, Send, Sparkles } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  OperatorMessageItem,
  OperatorSuggestedProposal,
} from "../../api/team/operator";
import {
  useCreateOperatorThread,
  useOperatorThread,
  useOperatorThreads,
  usePostOperatorMessage,
} from "../../hooks/team/use-operator";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { EmptyState } from "../../ui/empty-state";
import {
  Badge,
  Button,
  cn,
  Markdown,
  Textarea,
  toast,
} from "../../ui/upstream";
import { OperatorChatSidebar } from "./operator-chat-sidebar";
import { OperatorEvidenceChips } from "./operator-evidence-chips";
import {
  formatTimestamp,
  type ProposalDraftSeed,
  seedFromSuggestedProposal,
} from "./operator-types";

export interface OperatorChatTabProps {
  workspaceId: string;
  onCreateProposalFromSuggestion: (seed: ProposalDraftSeed) => void;
}

function MessageBubble({ message }: { message: OperatorMessageItem }) {
  const { t } = useTranslation("quills");
  const isOperator = message.role === "operator";
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-lg border px-3.5 py-3 text-sm",
        isOperator
          ? "border-border bg-muted/25"
          : "ml-auto max-w-2xl border-primary/20 bg-primary/5",
      )}
    >
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">
          {t(`operator.chat.roles.${message.role}`)}
        </span>
        <span>{formatTimestamp(message.createdAt)}</span>
      </div>
      {isOperator ? (
        <div className="prose prose-sm dark:prose-invert max-w-none text-foreground">
          <Markdown>{message.content}</Markdown>
        </div>
      ) : (
        <p className="whitespace-pre-wrap text-foreground">{message.content}</p>
      )}
      <OperatorEvidenceChips items={message.evidence} />
    </div>
  );
}

function SuggestedProposalBanner({
  suggestion,
  onCreate,
}: {
  suggestion: OperatorSuggestedProposal;
  onCreate: () => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-3.5 py-3">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
          <span className="font-medium text-foreground">
            {t("operator.chat.suggestedTitle")}
          </span>
          <Badge variant="outline" className="text-[11px]">
            {t(`operator.proposals.targets.${suggestion.targetType}`)}
          </Badge>
          <Badge variant="secondary" className="text-[11px]">
            {t(`operator.proposals.actions.${suggestion.action}`)}
          </Badge>
        </div>
        <p className="text-sm font-medium text-foreground">
          {suggestion.title}
        </p>
        <p className="text-xs text-muted-foreground">{suggestion.rationale}</p>
      </div>
      <Button type="button" size="sm" onClick={onCreate}>
        <FileDiff className="size-3.5" aria-hidden="true" />
        {t("operator.chat.createProposalCta")}
      </Button>
    </div>
  );
}

function ChatComposer({
  draft,
  sending,
  onDraftChange,
  onSubmit,
}: {
  draft: string;
  sending: boolean;
  onDraftChange: (value: string) => void;
  onSubmit: () => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className="flex flex-col gap-2 border-t border-border p-3 sm:flex-row sm:items-end"
    >
      <Textarea
        aria-label={t("operator.chat.composerLabel")}
        placeholder={t("operator.chat.composerPlaceholder")}
        rows={2}
        maxLength={4000}
        value={draft}
        disabled={sending}
        onChange={(e) => onDraftChange(e.target.value)}
        className="min-h-16 flex-1 resize-none"
      />
      <Button
        type="submit"
        size="sm"
        disabled={sending || draft.trim().length === 0}
      >
        <Send className="size-3.5" aria-hidden="true" />
        {sending ? t("operator.chat.sending") : t("operator.chat.send")}
      </Button>
    </form>
  );
}

export function OperatorChatTab({
  workspaceId,
  onCreateProposalFromSuggestion,
}: OperatorChatTabProps) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [suggested, setSuggested] = useState<OperatorSuggestedProposal | null>(
    null,
  );

  const threadsQuery = useOperatorThreads(
    { param: { workspaceId }, query: { limit: "30" } },
    viewer,
  );
  const threadQuery = useOperatorThread(
    { param: { workspaceId, threadId: selectedThreadId ?? "" } },
    viewer,
  );
  const createThread = useCreateOperatorThread(viewer);
  const postMessage = usePostOperatorMessage(viewer);
  const sending = createThread.isPending || postMessage.isPending;

  const sendQuestion = async (rawQuestion: string, forceNewThread = false) => {
    const content = rawQuestion.trim();
    if (!content || sending) return;
    try {
      const res =
        forceNewThread || !selectedThreadId
          ? await createThread.mutateAsync({
              param: { workspaceId },
              json: { initialQuestion: content },
            })
          : await postMessage.mutateAsync({
              param: { workspaceId, threadId: selectedThreadId },
              json: { content },
            });
      if ("thread" in res) setSelectedThreadId(res.thread.id);
      setSuggested(res.suggestedProposal);
      setDraft("");
    } catch {
      toast.error(t("operator.chat.sendFailed"));
    }
  };

  const messages = selectedThreadId ? (threadQuery.data?.messages ?? []) : [];

  return (
    <div className="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <OperatorChatSidebar
        threads={threadsQuery.data?.items ?? []}
        selectedThreadId={selectedThreadId}
        sending={sending}
        onSelectThread={(id) => {
          setSelectedThreadId(id);
          setSuggested(null);
        }}
        onNewThread={() => {
          setSelectedThreadId(null);
          setSuggested(null);
        }}
        onPickStarter={(prompt) => void sendQuestion(prompt, !selectedThreadId)}
      />

      <div className="flex min-h-[28rem] flex-col rounded-xl border border-border bg-card">
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {selectedThreadId ? (
            <TeamStateView
              loading={threadQuery.isPending}
              problem={threadQuery.error}
              onRetry={() => void threadQuery.refetch()}
            >
              {messages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} />
              ))}
            </TeamStateView>
          ) : (
            <EmptyState
              title={t("operator.chat.emptyTitle")}
              description={t("operator.chat.emptyDescription")}
            />
          )}
          {suggested ? (
            <SuggestedProposalBanner
              suggestion={suggested}
              onCreate={() =>
                onCreateProposalFromSuggestion(
                  seedFromSuggestedProposal(
                    suggested,
                    selectedThreadId ?? undefined,
                  ),
                )
              }
            />
          ) : null}
        </div>

        <ChatComposer
          draft={draft}
          sending={sending}
          onDraftChange={setDraft}
          onSubmit={() => void sendQuestion(draft)}
        />
      </div>
    </div>
  );
}
