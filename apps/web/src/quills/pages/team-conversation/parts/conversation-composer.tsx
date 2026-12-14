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
  const {
    t,
    team,
    text,
    changeText,
    effectiveMode,
    modes,
    switchMode,
    uploading,
    sending,
    input,
    can,
    send,
    internalWarning,
    pendingConfirm,
    replyingTeammates,
    performSend,
    files,
    setFiles,
    uploaded,
    insert,
    uploadProblem,
    emailDraft,
    discardDraft,
  } = useConversationComposer(props);

  const showEmailFields = Boolean(
    props.isEmailChannel && effectiveMode === "reply" && can.reply,
  );

  return (
    <div className="mx-auto w-full max-w-200 px-4 pb-4">
      {showEmailFields ? (
        <div className="mb-1.5 overflow-hidden rounded-lg border border-border bg-card">
          <RecipientChipInput
            label={t("team-conversations.mailbox.to")}
            values={emailDraft.to}
            disabled={uploading || sending.isPending}
            onChange={emailDraft.setTo}
          />
          <RecipientChipInput
            label={t("team-conversations.mailbox.cc")}
            values={emailDraft.cc}
            disabled={uploading || sending.isPending}
            onChange={emailDraft.setCc}
          />
          <RecipientChipInput
            label={t("team-conversations.mailbox.bcc")}
            values={emailDraft.bcc}
            disabled={uploading || sending.isPending}
            onChange={emailDraft.setBcc}
          />
        </div>
      ) : null}
      <Composer
        label={
          effectiveMode === "reply"
            ? t("team-conversations.replyTo", { name: props.customerName })
            : t("team-conversations.noteLabel")
        }
        value={text}
        onChange={changeText}
        onSend={() => send()}
        onPaste={
          team.permissions.create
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
                              {
                                type: file.type,
                              },
                            );
                      pastedImages.push(named);
                    }
                  }
                });
                if (pastedImages.length > 0) {
                  if (!event.clipboardData?.getData("text/plain")) {
                    event.preventDefault();
                  }
                  setFiles((prev) => [...prev, ...pastedImages].slice(0, 10));
                }
              }
            : undefined
        }
        modes={modes}
        mode={effectiveMode}
        onModeChange={(value) => switchMode(value as Mode)}
        sending={uploading || sending.isPending}
        disabled={!modes.length}
        inputRef={input}
        sendExtra={
          effectiveMode === "reply" && can.reply ? (
            <ScheduleSendMenu
              disabled={!text.trim() || uploading || sending.isPending}
              onSchedule={(isoDate) => send(isoDate)}
            />
          ) : null
        }
        banner={
          <ReplyGuardrailBanner
            internalWarning={internalWarning}
            confirmingSend={pendingConfirm !== null}
            sending={uploading || sending.isPending}
            replyingTeammates={replyingTeammates}
            canSwitchToNote={can.note}
            onSwitchToNote={() => switchMode("note", true)}
            onConfirmSendAnyway={() =>
              void performSend(pendingConfirm?.scheduledAt)
            }
          />
        }
        tools={
          <>
            {team.permissions.create ? (
              <AttachmentPicker
                attachments={[]}
                files={files}
                disabled={uploading || sending.isPending || !modes.length}
                onFilesChange={setFiles}
                onRemove={() => undefined}
                onRemoveFile={(file) => {
                  uploaded.current.delete(file);
                  setFiles((list) => list.filter((item) => item !== file));
                }}
              />
            ) : null}
            <EmojiMenu disabled={!modes.length} onPick={insert} />
            {team.permissions.update ? (
              <MacroPickerButton
                workspaceId={props.workspaceId}
                conversationId={props.conversationId}
                disabled={uploading || sending.isPending || !modes.length}
                onInsertBody={insert}
              />
            ) : null}
            {emailDraft.hasMailbox &&
            effectiveMode === "reply" &&
            text.trim() ? (
              <button
                type="button"
                disabled={emailDraft.discarding}
                onClick={discardDraft}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                {t("team-conversations.mailbox.discardDraft")}
              </button>
            ) : null}
          </>
        }
      />
      <ActionProblem problem={uploadProblem ?? sending.error} />
    </div>
  );
}
