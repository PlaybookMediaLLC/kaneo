import { useTranslation } from "react-i18next";
import { MarkdownContent } from "../../ui/markdown-content";
import { cn } from "../../ui/upstream";
import type { OperatorMessageItem } from "./operator-api-types";
import { OperatorEvidenceChips } from "./operator-evidence-chips";
import { formatTimestamp, OPERATOR_CHAT_ROLE_KEY } from "./operator-types";

export interface OperatorChatMessageProps {
  message: OperatorMessageItem;
}

export function OperatorChatMessage({ message }: OperatorChatMessageProps) {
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
          {t(OPERATOR_CHAT_ROLE_KEY[message.role])}
        </span>
        <span>{formatTimestamp(message.createdAt)}</span>
      </div>
      {isOperator ? (
        <MarkdownContent
          content={message.content}
          className="text-sm leading-relaxed text-foreground"
        />
      ) : (
        <p className="whitespace-pre-wrap text-foreground">{message.content}</p>
      )}
      <OperatorEvidenceChips items={message.evidence} />
    </div>
  );
}
