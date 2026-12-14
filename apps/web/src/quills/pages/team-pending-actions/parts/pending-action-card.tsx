import { Link } from "@tanstack/react-router";
import { Check, ExternalLink, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  PendingActionItem,
  PendingActionStatus,
} from "../../../api/team/pending-actions";
import { teamHref } from "../../../team/team-href";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  StatusBadge,
  type StatusTone,
} from "../../../ui/upstream";

const STATUS_TONE: Record<PendingActionStatus, StatusTone> = {
  proposed: "warning",
  approved: "neutral",
  executed: "success",
  rejected: "neutral",
  expired: "neutral",
  failed: "destructive",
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

function formatPreviewValue(value: string | number | boolean | null) {
  return value === null ? "—" : String(value);
}

function PreviewDiffTable({
  previewDiff,
}: {
  previewDiff: NonNullable<PendingActionItem["previewDiff"]>;
}) {
  const { t } = useTranslation("quills");
  if (previewDiff.fields.length === 0) return null;
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <div className="border-b border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground">
        {t("ai-studio.pendingActions.previewChanges", {
          count: previewDiff.recordCount,
        })}
      </div>
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-border text-muted-foreground">
            <th scope="col" className="px-3 py-1.5 font-medium">
              {t("ai-studio.pendingActions.fieldHeader")}
            </th>
            <th scope="col" className="px-3 py-1.5 font-medium">
              {t("ai-studio.pendingActions.beforeHeader")}
            </th>
            <th scope="col" className="px-3 py-1.5 font-medium">
              {t("ai-studio.pendingActions.afterHeader")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border font-mono">
          {previewDiff.fields.map((diff) => (
            <tr key={diff.field}>
              <td className="px-3 py-1.5">{diff.field}</td>
              <td className="px-3 py-1.5 text-muted-foreground">
                {formatPreviewValue(diff.before)}
              </td>
              <td className="px-3 py-1.5 font-medium">
                {formatPreviewValue(diff.after)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RejectActionBar({
  reason,
  deciding,
  onReasonChange,
  onConfirm,
  onCancel,
}: {
  reason: string;
  deciding: boolean;
  onReasonChange: (value: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Input
        aria-label={t("ai-studio.pendingActions.rejectReason")}
        placeholder={t("ai-studio.pendingActions.rejectReasonPlaceholder")}
        maxLength={500}
        value={reason}
        onChange={(e) => onReasonChange(e.target.value)}
      />
      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={deciding}
          onClick={onConfirm}
        >
          {deciding
            ? t("ai-studio.pendingActions.rejecting")
            : t("ai-studio.pendingActions.confirmReject")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={deciding}
          onClick={onCancel}
        >
          {t("ai-studio.common.cancel")}
        </Button>
      </div>
    </div>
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

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
        <div className="min-w-0 space-y-1">
          <CardTitle className="text-sm font-medium">
            {action.summary}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <Badge variant="outline" className="font-mono text-[11px]">
              {action.toolName}
            </Badge>
            <span>
              {t("ai-studio.pendingActions.origin", {
                role: action.originRole,
              })}
            </span>
            <span>·</span>
            <span>
              {t("ai-studio.pendingActions.proposedAt", {
                time: formatTime(action.proposedAt),
              })}
            </span>
          </div>
        </div>
        <StatusBadge tone={STATUS_TONE[action.status]}>
          {t(`ai-studio.pendingActions.statuses.${action.status}`)}
        </StatusBadge>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        {action.previewDiff ? (
          <PreviewDiffTable previewDiff={action.previewDiff} />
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
      <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          {isProposed ? (
            <span>
              {t("ai-studio.pendingActions.expiresAt", {
                time: formatTime(action.expiresAt),
              })}
            </span>
          ) : null}
          {showConversationLink && action.conversationId ? (
            <Link
              to={teamHref(
                workspaceId,
                `/conversations/${encodeURIComponent(action.conversationId)}`,
              )}
              className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-2"
            >
              <ExternalLink className="size-3" aria-hidden="true" />
              {t("ai-studio.pendingActions.openConversation")}
            </Link>
          ) : null}
        </div>
        {isProposed && canDecide && !rejecting ? (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={deciding}
              onClick={() => setRejecting(true)}
            >
              <X className="size-3.5" aria-hidden="true" />
              {t("ai-studio.pendingActions.reject")}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={deciding}
              onClick={() => void onApprove(action.id)}
            >
              <Check className="size-3.5" aria-hidden="true" />
              {deciding
                ? t("ai-studio.pendingActions.approving")
                : t("ai-studio.pendingActions.approve")}
            </Button>
          </div>
        ) : null}
      </CardFooter>
    </Card>
  );
}
