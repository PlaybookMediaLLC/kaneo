import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
import { useCreateOperatorThread } from "../../hooks/team/use-create-operator-thread";
import { useGetOperatorThread } from "../../hooks/team/use-get-operator-thread";
import { useListOperatorThreads } from "../../hooks/team/use-list-operator-threads";
import { usePostOperatorMessage } from "../../hooks/team/use-post-operator-message";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { EmptyState } from "../../ui/empty-state";
import { toast } from "../../ui/upstream";
import type { OperatorSuggestedProposal } from "./operator-api-types";
import { OperatorChatComposer } from "./operator-chat-composer";
import { OperatorChatMessage } from "./operator-chat-message";
import { OperatorChatSidebar } from "./operator-chat-sidebar";
import { OperatorSuggestedProposalCard } from "./operator-suggested-proposal-card";
import {
  type ProposalDraftSeed,
  seedFromSuggestedProposal,
} from "./operator-types";

export interface OperatorChatTabProps {
  workspaceId: string;
  onCreateProposalFromSuggestion: (seed: ProposalDraftSeed) => void;
}

export function OperatorChatTab({
  workspaceId,
  onCreateProposalFromSuggestion,
}: OperatorChatTabProps) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [suggested, setSuggested] = useState<OperatorSuggestedProposal | null>(
    null,
  );

  const threadsQuery = useListOperatorThreads(
    { param: { workspaceId }, query: { limit: "30" } },
    viewer,
  );
  const threadQuery = useGetOperatorThread(
    { param: { workspaceId, threadId: selectedThreadId ?? "" } },
    viewer,
  );
  const createThread = useCreateOperatorThread(viewer);
  const postMessage = usePostOperatorMessage(viewer);
  const sending = createThread.isPending || postMessage.isPending;

  const sendQuestion = async (
    rawQuestion: string,
    forceNewThread = false,
  ): Promise<PortalProblem | void> => {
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
    } catch {
      toast.error(t("operator.chat.sendFailed"));
      return {
        kind: "invalid",
        issues: [{ path: "", message: t("operator.chat.sendFailed") }],
      };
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
                <OperatorChatMessage key={msg.id} message={msg} />
              ))}
            </TeamStateView>
          ) : (
            <EmptyState
              title={t("operator.chat.emptyTitle")}
              description={t("operator.chat.emptyDescription")}
            />
          )}
          {suggested ? (
            <OperatorSuggestedProposalCard
              suggested={suggested}
              onCreateProposal={() =>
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

        <OperatorChatComposer
          disabled={sending}
          onSubmit={(content) => sendQuestion(content)}
        />
      </div>
    </div>
  );
}
