import { useTicketThread } from "../use-ticket-thread";

import type { GetTicketResponse } from "../../../api/team/get-ticket";

import type { ThreadViewer } from "../../../core/thread-viewer.type";

import { TeamStateView } from "../../../team/team-state-view";
import { Composer } from "../../../ui/inbox/composer";

import { ReplyGuardrailBanner } from "../../../ui/inbox/reply-guardrail-banner";
import { ScheduleSendMenu } from "../../../ui/inbox/schedule-send-menu";

import type { Teammate } from "../ticket-scope";
import { timeline } from "../timeline";
import { TicketTimeline } from "./ticket-timeline";

export interface TicketThreadProps {
  ticket: GetTicketResponse;
  people?: readonly Teammate[];
  viewers?: readonly ThreadViewer[];
  onReplyingChange?: (replying: boolean) => void;
}

type Mode = "reply" | "note";
export function TicketThread({
  ticket,
  people = [],
  viewers = [],
  onReplyingChange,
}: TicketThreadProps) {
  const {
    t,
    messages,
    activity,
    requester,
    can,
    setMode,
    setText,
    setPendingConfirm,
    input,
    writer,
    effectiveMode,
    text,
    handleSend,
    modes,
    switchMode,
    send,
    internalWarning,
    pendingConfirm,
    replyingTeammates,
    performSend,
  } = useTicketThread({ ticket, people, viewers, onReplyingChange });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* The reversed column keeps the newest message in view, without script. */}
      <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto">
        <div className="mx-auto mb-auto w-full max-w-200 px-4 py-4 [&>[role=alert]]:m-4">
          <TeamStateView
            loading={messages.isLoading || activity.isLoading}
            problem={messages.error ?? activity.error ?? null}
            onRetry={() => {
              void messages.refetch();
              void activity.refetch();
            }}
          >
            <TicketTimeline
              requester={requester}
              people={people}
              entries={timeline(
                messages.data?.items ?? [],
                activity.data?.items ?? [],
              )}
              onRestoreDraft={(content) => {
                if (can.reply) setMode("reply");
                setText(content);
                setPendingConfirm(null);
                requestAnimationFrame(() => input.current?.focus());
              }}
            />
          </TeamStateView>
        </div>
      </div>
      {writer ? (
        <div className="mx-auto w-full max-w-200 shrink-0 px-4 pb-4">
          <Composer
            label={
              effectiveMode === "reply"
                ? t("team-tickets.replyTo", { name: requester.name })
                : t("team-tickets.noteLabel")
            }
            value={text}
            onChange={(value) => {
              setText(value);
              setPendingConfirm(null);
            }}
            onSend={() => handleSend()}
            modes={modes}
            mode={effectiveMode}
            onModeChange={(next) => switchMode(next as Mode)}
            sending={send.isPending}
            inputRef={input}
            sendExtra={
              effectiveMode === "reply" && can.reply ? (
                <ScheduleSendMenu
                  disabled={!text.trim() || send.isPending}
                  onSchedule={(isoDate) => handleSend(isoDate)}
                />
              ) : null
            }
            banner={
              <ReplyGuardrailBanner
                internalWarning={internalWarning}
                confirmingSend={pendingConfirm !== null}
                sending={send.isPending}
                replyingTeammates={replyingTeammates}
                canSwitchToNote={can.note}
                onSwitchToNote={() => switchMode("note", true)}
                onConfirmSendAnyway={() =>
                  performSend(pendingConfirm?.scheduledAt)
                }
              />
            }
          />
          {send.error ? (
            <p
              role="alert"
              className="mt-1 text-xs text-destructive-foreground"
            >
              {t("team-tickets.sendFailed")}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
