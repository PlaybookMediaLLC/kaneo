import { Trash2, X } from "lucide-react";
import { useConversationComposer } from "../use-conversation-composer";
import type { ThreadViewer } from "../../../core/thread-viewer.type";
import { AttachmentPicker } from "../../../ui/attachment-picker";
import { Composer } from "../../../ui/inbox/composer";
import { EmojiMenu } from "../../../ui/inbox/emoji-menu";
import { ReplyGuardrailBanner } from "../../../ui/inbox/reply-guardrail-banner";
import { ScheduleSendMenu } from "../../../ui/inbox/schedule-send-menu";
import type { Teammate } from "../../team-conversations/conversation-list";
import { pastedScreenshots } from "../pasted-screenshots";
import { FollowUpButton } from "./follow-up-button";
import { ReplyFollowUps } from "./reply-follow-ups";
import { MacroSuggestions } from "./macro-suggestions";
import { IconButton } from "../../../ui/inbox/icon-button";
import { MacroActionChips } from "../../settings-conversations-macros/macro-action-chips";
import { MacroPickerButton } from "./macro-picker-button";
import { ActionProblem } from "../../../ui/inbox/action-problem";
import { Button } from "../../../ui/upstream";
import { RecipientChipInput } from "./recipient-chip-input";

export interface ConversationComposerProps {
  workspaceId: string;
  conversationId: string;
  customerName: string;
  isEmailChannel?: boolean;
  mailboxId?: string | null;
  defaultTo?: readonly string[];
  people?: readonly Teammate[];
  viewers?: readonly ThreadViewer[];
  onReplyingChange?: (replying: boolean) => void;
  restoredDraft?: { text: string; seq: number } | null;
  onRestoredDraftConsumed?: () => void;
}

type Mode = "reply" | "note";
export function ConversationComposer(props: ConversationComposerProps) {
  const c = useConversationComposer(props);
  const { busy, replies, followUps } = c;
  const replying = c.can.reply && c.effectiveMode === "reply";

  return (
    <div className="mx-auto w-full max-w-200 px-4 pb-4">
      {props.isEmailChannel && replying ? (
        <div className="mb-1.5 overflow-hidden rounded-lg border border-border bg-card">
          <RecipientChipInput
            label={c.t("team-conversations.mailbox.to")}
            values={c.emailDraft.to}
            disabled={busy}
            onChange={c.emailDraft.setTo}
          />
          <RecipientChipInput
            label={c.t("team-conversations.mailbox.cc")}
            values={c.emailDraft.cc}
            disabled={busy}
            onChange={c.emailDraft.setCc}
          />
          <RecipientChipInput
            label={c.t("team-conversations.mailbox.bcc")}
            values={c.emailDraft.bcc}
            disabled={busy}
            onChange={c.emailDraft.setBcc}
          />
        </div>
      ) : null}
      <Composer
        label={
          replying
            ? c.t("team-conversations.replyTo", { name: props.customerName })
            : c.t("team-conversations.noteLabel")
        }
        value={c.text}
        onChange={c.changeText}
        onSend={() => c.send()}
        onPaste={
          c.team.permissions.create
            ? (event) => {
                const pastedImages = pastedScreenshots(
                  event.clipboardData.items,
                );
                if (pastedImages.length > 0) {
                  if (!event.clipboardData?.getData("text/plain")) {
                    event.preventDefault();
                  }
                  c.setFiles((prev) => [...prev, ...pastedImages].slice(0, 10));
                }
              }
            : undefined
        }
        modes={c.modes}
        mode={c.effectiveMode}
        onModeChange={(value) => c.switchMode(value as Mode)}
        sending={busy || c.waiting}
        disabled={!c.modes.length}
        inputRef={c.input}
        inputProps={busy ? undefined : replies.inputProps}
        suggestions={busy ? null : <MacroSuggestions replies={replies} />}
        onDismissSuggestions={replies.dismissSlash}
        sendExtra={
          replying ? (
            <ScheduleSendMenu
              hint={
                replies.selected?.actions.length
                  ? c.t("support-ops.macros.picker.scheduleHint")
                  : undefined
              }
              disabled={!c.text.trim() || busy || c.waiting}
              onSchedule={(isoDate) => c.send(isoDate)}
            />
          ) : null
        }
        banner={
          <>
            {replies.changed ? (
              <p role="status" className="p-1 text-xs text-muted-foreground">
                {c.t("support-ops.macros.picker.changed")}
              </p>
            ) : null}
            {replies.selected?.actions.length ? (
              <div className="flex items-center gap-2 px-1 py-1 text-xs">
                <span className="shrink-0 text-muted-foreground">
                  {c.t("support-ops.macros.picker.willAlso")}
                </span>
                <MacroActionChips
                  actions={replies.selected.actions}
                  options={replies.options}
                />
                <IconButton
                  label={c.t("support-ops.macros.picker.removeActions")}
                  size="icon-xs"
                  disabled={busy}
                  onClick={replies.reset}
                >
                  <X aria-hidden="true" />
                </IconButton>
              </div>
            ) : null}
            {replying && <ReplyFollowUps followUps={followUps} busy={busy} />}
            <ReplyGuardrailBanner
              internalWarning={c.internalWarning}
              confirmingSend={c.pendingConfirm !== null}
              sending={busy || c.waiting}
              replyingTeammates={c.replyingTeammates}
              canSwitchToNote={c.can.note}
              onSwitchToNote={() => c.switchMode("note", true)}
              onConfirmSendAnyway={() =>
                void c.performSend(c.pendingConfirm?.scheduledAt)
              }
            />
          </>
        }
        tools={
          <>
            {c.team.permissions.create ? (
              <AttachmentPicker
                attachments={[]}
                files={c.files}
                disabled={busy || !c.modes.length}
                onFilesChange={c.setFiles}
                onRemove={() => undefined}
                onRemoveFile={(file) => {
                  c.uploaded.current.delete(file);
                  c.setFiles((list) => list.filter((item) => item !== file));
                }}
              />
            ) : null}
            <EmojiMenu disabled={!c.modes.length} onPick={c.insert} />
            {c.team.permissions.read && replying ? (
              <MacroPickerButton
                replies={replies}
                text={c.text}
                disabled={busy}
              />
            ) : null}
            {replying && <FollowUpButton followUps={followUps} busy={busy} />}
            {c.emailDraft.hasMailbox && replying && c.text.trim() ? (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={c.emailDraft.discarding}
                onClick={c.discardDraft}
                className="text-muted-foreground hover:text-foreground"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                {c.t("team-conversations.mailbox.discardDraft")}
              </Button>
            ) : null}
          </>
        }
      />
      <ActionProblem problem={c.uploadProblem ?? c.sending.error} />
      {replies.notice ? (
        <div className="text-sm text-destructive">
          <p role="status">{replies.notice}</p>
          <ActionProblem problem={replies.applyProblem} />
        </div>
      ) : null}
    </div>
  );
}
