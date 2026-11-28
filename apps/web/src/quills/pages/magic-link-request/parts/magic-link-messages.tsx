import { Paperclip } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { GetRequestByMagicLinkResponse } from "../../../api/support/get-request-by-magic-link";
import { apiOrigin } from "../../../core/api-origin";
export interface MagicLinkMessagesProps {
  messages: GetRequestByMagicLinkResponse["messages"];
  workspaceName: string;
}
export function MagicLinkMessages({
  messages,
  workspaceName,
}: MagicLinkMessagesProps) {
  const { t } = useTranslation("quills");
  return (
    <ol className="flex flex-col gap-4">
      {messages.map((message) => (
        <li
          key={message.id}
          className={
            message.fromVisitor
              ? "ml-8 rounded-lg border bg-muted/40 p-4"
              : "mr-8 rounded-lg border bg-card p-4"
          }
        >
          <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">
              {message.fromVisitor
                ? t("core.magicLink.you")
                : (message.authorName ?? workspaceName)}
            </span>
            <time dateTime={message.createdAt}>
              {new Date(message.createdAt).toLocaleString()}
            </time>
          </div>
          <p className="whitespace-pre-wrap text-sm">{message.content}</p>
          {message.attachments.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {message.attachments.map((att, idx) =>
                att.downloadPath ? (
                  <li key={att.fileId ?? idx}>
                    {att.contentType.startsWith("image/") ? (
                      <a
                        href={`${apiOrigin()}${att.downloadPath}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <img
                          src={`${apiOrigin()}${att.downloadPath}`}
                          alt={att.name}
                          referrerPolicy="no-referrer"
                          className="max-h-64 rounded border object-contain"
                        />
                      </a>
                    ) : (
                      <a
                        href={`${apiOrigin()}${att.downloadPath}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs hover:bg-muted"
                      >
                        <Paperclip className="size-3.5" aria-hidden />
                        <span>{att.name}</span>
                      </a>
                    )}
                  </li>
                ) : null,
              )}
            </ul>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
