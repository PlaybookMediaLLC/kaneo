import { Trash2 } from "lucide-react";
import { useConversationComposer } from "../use-conversation-composer";
import type { ThreadViewer } from "../../../core/thread-viewer.type";
import { AttachmentPicker } from "../../../ui/attachment-picker";
import { Composer } from "../../../ui/inbox/composer";
import { EmojiMenu } from "../../../ui/inbox/emoji-menu";
import { ReplyGuardrailBanner } from "../../../ui/inbox/reply-guardrail-banner";
import { ScheduleSendMenu } from "../../../ui/inbox/schedule-send-menu";
import type { Teammate } from "../../team-conversations/conversation-list";
import { MacroPickerButton } from "../../settings-conversations-macros/macro-picker-button";
import { ActionProblem } from "./action-problem";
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
  const busy = c.uploading || c.sending.isPending;
  const showEmailFields = Boolean(
    props.isEmailChannel && c.effectiveMode === "reply" && c.can.reply,
  );

  return (
    <div className="mx-auto w-full max-w-200 px-4 pb-4">
      {showEmailFields ? (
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
          c.effectiveMode === "reply"
            ? c.t("team-conversations.replyTo", { name: props.customerName })
            : c.t("team-conversations.noteLabel")
        }
        value={c.text}
        onChange={c.changeText}
        onSend={() => c.send()}
        onPaste={
          c.team.permissions.create
            ? (event) => {
                const items = event.clipboardData?.items;
                if (!items) return;
                const pastedImages: File[] = [];
                const now = Date.now();
                Array.from(items).forEach((item, idx) => {
                  if (
                    item.kind === "file" &&
                    item.type.startsWith("image/") &&
                    item.type !== "image/svg+xml"
                  ) {
                    const file = item.getAsFile();
                    if (file) {
                      const ext =
                        file.type.split("/")[1]?.replace(/[^a-z0-9]/gi, "") ||
                        "png";
                      const named =
                        file.name && file.name !== "image.png"
                          ? file
                          : new File(
                              [file],
                              `screenshot-${now}-${idx}.${ext}`,
                              { type: file.type },
                            );
                      pastedImages.push(named);
                    }
                  }
                });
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
        sending={busy}
        disabled={!c.modes.length}
        inputRef={c.input}
        sendExtra={
          c.effectiveMode === "reply" && c.can.reply ? (
            <ScheduleSendMenu
              disabled={!c.text.trim() || busy}
              onSchedule={(isoDate) => c.send(isoDate)}
            />
          ) : null
        }
        banner={
          <ReplyGuardrailBanner
            internalWarning={c.internalWarning}
            confirmingSend={c.pendingConfirm !== null}
            sending={busy}
            replyingTeammates={c.replyingTeammates}
            canSwitchToNote={c.can.note}
            onSwitchToNote={() => c.switchMode("note", true)}
            onConfirmSendAnyway={() =>
              void c.performSend(c.pendingConfirm?.scheduledAt)
            }
          />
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
            {c.team.permissions.update ? (
              <MacroPickerButton
                workspaceId={props.workspaceId}
                conversationId={props.conversationId}
                visitorEmail={props.defaultTo?.[0] ?? null}
                disabled={busy || !c.modes.length}
                onInsertBody={c.insert}
              />
            ) : null}
            {c.emailDraft.hasMailbox &&
            c.effectiveMode === "reply" &&
            c.text.trim() ? (
              <button
                type="button"
                disabled={c.emailDraft.discarding}
                onClick={c.discardDraft}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                {c.t("team-conversations.mailbox.discardDraft")}
              </button>
            ) : null}
          </>
        }
      />
      <ActionProblem problem={c.uploadProblem ?? c.sending.error} />
    </div>
  );
}
