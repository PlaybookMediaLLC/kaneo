import { Send, Sparkles, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { AssistantDraftItem } from "../../../api/team/assistant-drafts";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  Label,
  Textarea,
} from "../../../ui/upstream";

export interface AiDraftCardProps {
  draft: AssistantDraftItem;
  canDecide: boolean;
  approving: boolean;
  dismissing: boolean;
  onApprove: (draftId: string, content: string) => Promise<void>;
  onDismiss: (draftId: string) => Promise<void>;
}

export function AiDraftCard({
  draft,
  canDecide,
  approving,
  dismissing,
  onApprove,
  onDismiss,
}: AiDraftCardProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const [content, setContent] = useState(draft.content);

  useEffect(() => {
    setContent(draft.content);
  }, [draft.content]);

  const busy = approving || dismissing;
  const percent = Math.round(draft.confidence * 100);
  const canSend = canDecide && content.trim().length > 0 && !busy;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="flex items-center gap-1.5 text-sm font-medium">
          <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
          <Label htmlFor={`${id}-draft`}>
            {t("ai-studio.pendingActions.draftEdit")}
          </Label>
        </CardTitle>
        <Badge variant="outline">
          {t("ai-studio.pendingActions.draftConfidence", { percent })}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-2.5 pt-0">
        <Textarea
          id={`${id}-draft`}
          rows={4}
          maxLength={4000}
          disabled={!canDecide || busy}
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
        {draft.citations.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span className="font-medium">
              {t("ai-studio.pendingActions.citations")}:
            </span>
            {draft.citations.map((citation) => (
              <a
                key={`${citation.type}:${citation.id}`}
                href={citation.url}
                target="_blank"
                rel="noreferrer"
                className="rounded border border-border px-1.5 py-0.5 hover:bg-muted"
              >
                {citation.title}
              </a>
            ))}
          </div>
        ) : null}
      </CardContent>
      {canDecide ? (
        <CardFooter className="flex justify-end gap-2 border-t border-border pt-3">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void onDismiss(draft.id)}
          >
            <X className="size-3.5" aria-hidden="true" />
            {dismissing
              ? t("ai-studio.pendingActions.draftDismissing")
              : t("ai-studio.pendingActions.draftDismiss")}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!canSend}
            onClick={() => void onApprove(draft.id, content.trim())}
          >
            <Send className="size-3.5" aria-hidden="true" />
            {approving
              ? t("ai-studio.pendingActions.draftApproving")
              : t("ai-studio.pendingActions.draftApprove")}
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  );
}
