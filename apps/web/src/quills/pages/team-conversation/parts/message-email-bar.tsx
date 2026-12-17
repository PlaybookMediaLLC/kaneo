import { IconButton } from "../../../ui/inbox/icon-button";
import { Menu, MenuTrigger, MenuPopup, MenuItem } from "../../../ui/upstream";
import { Ellipsis, Download, RefreshCw, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { getConversationMessageRaw } from "../../../api/team/get-conversation-message-raw";
import type { ListConversationMessagesResponse } from "../../../api/team/list-conversation-messages";
import { openDownload } from "../../../core/open-download";
import { useReprocessConversationMessage } from "../../../hooks/team/use-reprocess-conversation-message";
import { useRetryConversationMessageSend } from "../../../hooks/team/use-retry-conversation-message-send";
import { useTeamRuntime } from "../../../team/runtime";
import { StatusBadge, toast } from "../../../ui/upstream";
import { MessageEmailDeliveryBanner } from "./message-email-delivery-banner";

type MessageItem = ListConversationMessagesResponse["items"][number];

export interface MessageEmailBarProps {
  workspaceId: string;
  conversationId: string;
  message: MessageItem;
}

function renderRecipientHeader(
  message: MessageItem,
  t: (k: string, opts?: Record<string, string>) => string,
) {
  const items = [
    message.emailTo?.length
      ? t("team-conversations.mailbox.toLabel", {
          value: message.emailTo.join(", "),
        })
      : null,
    message.emailCc?.length
      ? t("team-conversations.mailbox.ccLabel", {
          value: message.emailCc.join(", "),
        })
      : null,
    message.emailBcc?.length
      ? t("team-conversations.mailbox.bccLabel", {
          value: message.emailBcc.join(", "),
        })
      : null,
  ].filter(Boolean) as string[];
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-muted-foreground">
      {items.map((line) => (
        <span key={line}>{line}</span>
      ))}
    </div>
  );
}

function renderEmailMetaActions(opts: {
  message: MessageItem;
  canUpdate: boolean;
  inbound: boolean;
  downloading: boolean;
  reprocessing: boolean;
  t: (k: string) => string;
  onDownload: () => void;
  onReprocess: () => void;
}) {
  const { message, canUpdate, downloading, reprocessing, t } = opts;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {message.unverifiedSender ? (
        <StatusBadge tone="warning">
          <ShieldAlert className="size-3" aria-hidden="true" />
          {t("team-conversations.mailbox.unverifiedSender")}
        </StatusBadge>
      ) : null}
      {opts.inbound && (
        <Menu>
          <MenuTrigger
            render={
              <IconButton
                label={t("team-conversations.mailbox.originalActions")}
                disabled={downloading}
              />
            }
          >
            <Ellipsis aria-hidden="true" />
          </MenuTrigger>
          <MenuPopup align="end">
            <MenuItem disabled={!message.hasRawEml} onClick={opts.onDownload}>
              <Download aria-hidden="true" />
              {message.hasRawEml
                ? t("team-conversations.mailbox.downloadEml")
                : t("team-conversations.mailbox.originalUnavailable")}
            </MenuItem>
          </MenuPopup>
        </Menu>
      )}
      {message.hasRawEml && canUpdate ? (
        <button
          type="button"
          disabled={reprocessing}
          onClick={opts.onReprocess}
          className="inline-flex min-h-6 items-center gap-1 py-0.5 text-muted-foreground underline-offset-2 hover:text-foreground hover:underline disabled:opacity-50"
        >
          <RefreshCw className="size-3" aria-hidden="true" />
          {t("team-conversations.mailbox.reprocess")}
        </button>
      ) : null}
    </div>
  );
}

function emailState(message: MessageItem) {
  const hasRecipients = Boolean(
    message.emailTo?.length ||
    message.emailCc?.length ||
    message.emailBcc?.length,
  );
  const failed = message.channelDelivery?.status === "failed";
  const inbound =
    message.senderType === "visitor" &&
    !message.isInternal &&
    message.sendStatus === "sent" &&
    Boolean(
      message.hasRawEml ||
      hasRecipients ||
      message.emailAuth ||
      message.unverifiedSender,
    );
  return { inbound, hasRecipients, failed };
}

/** Email header metadata, unverified-sender badge, failed-delivery retry, .eml download, and reprocess controls. */
export function MessageEmailBar({
  workspaceId,
  conversationId,
  message,
}: MessageEmailBarProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const retrySend = useRetryConversationMessageSend(team.viewer);
  const reprocess = useReprocessConversationMessage(team.viewer);
  const [downloading, setDownloading] = useState(false);

  const { inbound, hasRecipients, failed } = emailState(message);
  if (
    message.redactedAt ||
    !(
      inbound ||
      hasRecipients ||
      message.unverifiedSender ||
      failed ||
      message.hasRawEml
    )
  ) {
    return null;
  }

  const downloadRaw = async () => {
    setDownloading(true);
    try {
      await openDownload(async () => {
        const res = await getConversationMessageRaw({
          param: { workspaceId, messageId: message.id },
        });
        return res.downloadUrl;
      });
    } catch {
      toast.error(t("team-conversations.attachmentFailed"));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="mb-1.5 space-y-1 text-xs">
      {renderRecipientHeader(message, t)}
      {renderEmailMetaActions({
        message,
        canUpdate: team.permissions.update,
        downloading,
        inbound,
        reprocessing: reprocess.isPending,
        t,
        onDownload: () => void downloadRaw(),
        onReprocess: () =>
          reprocess.mutate(
            { param: { workspaceId, messageId: message.id } },
            {
              onSuccess: () =>
                toast.success(t("team-conversations.mailbox.reprocessed")),
              onError: () =>
                toast.error(t("team-conversations.problem.failed")),
            },
          ),
      })}
      {failed ? (
        <MessageEmailDeliveryBanner
          errorText={message.channelDelivery?.error}
          canRetry={team.permissions.update}
          retrying={retrySend.isPending}
          onRetry={() =>
            retrySend.mutate(
              {
                param: { workspaceId, conversationId, messageId: message.id },
              },
              {
                onError: () =>
                  toast.error(t("team-conversations.problem.failed")),
              },
            )
          }
        />
      ) : null}
    </div>
  );
}
