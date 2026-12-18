import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  StatusBadge,
  type StatusTone,
} from "../../../ui/upstream";
import type {
  PendingActionItem,
  PendingActionStatus,
} from "../pending-action.type";
import { PendingActionFooter } from "./pending-action-footer";
import { PreviewDiffTable } from "./preview-diff-table";
import { RejectActionBar } from "./reject-action-bar";

const STATUS_TONE: Record<PendingActionStatus, StatusTone> = {
  proposed: "warning",
  approved: "neutral",
  executed: "success",
  rejected: "neutral",
  expired: "neutral",
  failed: "destructive",
};

const STATUS_KEY: Record<PendingActionStatus, string> = {
  proposed: "ai-studio.pendingActions.statuses.proposed",
  approved: "ai-studio.pendingActions.statuses.approved",
  executed: "ai-studio.pendingActions.statuses.executed",
  rejected: "ai-studio.pendingActions.statuses.rejected",
  expired: "ai-studio.pendingActions.statuses.expired",
  failed: "ai-studio.pendingActions.statuses.failed",
};

export interface PendingActionCardProps {
  workspaceId: string;
  action: PendingActionItem;
  canDecide: boolean;
  showConversationLink?: boolean;
  deciding: boolean;
  onApprove: (actionId: string) => Promise<void>;
  onReject: (actionId: string, reason?: string) => Promise<void>;
}

function formatTime(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

function formatArgs(args?: Array<{ key: string; value: string }> | null) {
  if (!args || args.length === 0) return null;
  return JSON.stringify(
    Object.fromEntries(args.map((entry) => [entry.key, entry.value])),
    null,
    2,
  );
}

export function PendingActionCard({
  workspaceId,
  action,
  canDecide,
  showConversationLink = true,
  deciding,
  onApprove,
  onReject,
}: PendingActionCardProps) {
  const { t } = useTranslation("quills");
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const isProposed = action.status === "proposed";
  const formattedArgs = formatArgs(action.args);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
        <div className="min-w-0 space-y-1">
          <CardTitle className="text-sm font-medium">
            {action.summary}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <Badge variant="outline" className="font-mono text-xs">
              {action.toolName}
            </Badge>
            <span>
              {t("ai-studio.pendingActions.origin", {
                role: action.originRole,
              })}
            </span>
            <span
              aria-hidden="true"
              className="size-1 rounded-full bg-muted-foreground/50"
            />
            <span>
              {t("ai-studio.pendingActions.proposedAt", {
                time: formatTime(action.proposedAt),
              })}
            </span>
          </div>
        </div>
        <StatusBadge tone={STATUS_TONE[action.status]}>
          {t(STATUS_KEY[action.status])}
        </StatusBadge>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        {action.previewDiff ? (
          <PreviewDiffTable previewDiff={action.previewDiff} />
        ) : null}
        {formattedArgs ? (
          <details className="rounded-md border border-border bg-muted/30 px-2.5 py-1.5 text-xs">
            <summary className="cursor-pointer font-medium text-muted-foreground">
              {t("ai-studio.pendingActions.arguments")}
            </summary>
            <pre className="mt-1.5 max-h-40 overflow-auto whitespace-pre-wrap break-all font-mono text-xs text-foreground">
              {formattedArgs}
            </pre>
          </details>
        ) : null}
        {action.error ? (
          <p role="alert" className="text-xs text-destructive">
            {action.error}
          </p>
        ) : null}
        {rejecting ? (
          <RejectActionBar
            reason={reason}
            deciding={deciding}
            onReasonChange={setReason}
            onCancel={() => setRejecting(false)}
            onConfirm={() => {
              void onReject(action.id, reason.trim() || undefined).then(() =>
                setRejecting(false),
              );
            }}
          />
        ) : null}
      </CardContent>
      <PendingActionFooter
        workspaceId={workspaceId}
        action={action}
        isProposed={isProposed}
        canDecide={canDecide}
        rejecting={rejecting}
        showConversationLink={showConversationLink}
        deciding={deciding}
        formattedExpiresAt={formatTime(action.expiresAt)}
        onStartReject={() => setRejecting(true)}
        onApprove={onApprove}
      />
    </Card>
  );
}
