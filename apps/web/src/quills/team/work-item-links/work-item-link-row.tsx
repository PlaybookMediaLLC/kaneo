import { ExternalLink, Link2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListWorkItemLinksResponse } from "../../api/team/list-work-item-links";
import { IconButton } from "../../ui/inbox/icon-button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/upstream";

export type WorkItemLinkItem = ListWorkItemLinksResponse["items"][number];
export type WorkItemSyncMode = WorkItemLinkItem["syncMode"];
type NodeType = WorkItemLinkItem["sourceType"];

export interface WorkItemLinkRowProps {
  link: WorkItemLinkItem;
  currentNodeType: NodeType;
  currentNodeId: string;
  canUpdate: boolean;
  busy?: boolean;
  onSyncModeChange: (syncMode: WorkItemSyncMode) => void;
  onUnlink: () => void;
}

const MODE_KEYS: ReadonlyArray<readonly [WorkItemSyncMode, string]> = [
  ["both", "team-post.workLinks.modes.both"],
  ["pull", "team-post.workLinks.modes.pull"],
  ["push", "team-post.workLinks.modes.push"],
  ["none", "team-post.workLinks.modes.none"],
];

const NODE_TYPE_KEYS: Record<NodeType, string> = {
  task: "team-post.workLinks.types.task",
  post: "team-post.workLinks.types.post",
  ticket: "team-post.workLinks.types.ticket",
  conversation: "team-post.workLinks.types.conversation",
  gh_issue: "team-post.workLinks.types.gh_issue",
  external: "team-post.workLinks.types.external",
  board: "team-post.workLinks.types.board",
  project: "team-post.workLinks.types.project",
};

function resolveLinkDisplay(
  link: WorkItemLinkItem,
  currentNodeType: NodeType,
  currentNodeId: string,
) {
  const isSource =
    link.sourceType === currentNodeType && link.sourceId === currentNodeId;
  const peerType = isSource ? link.targetType : link.sourceType;
  const peerId = isSource ? link.targetId : link.sourceId;
  const displayLabel =
    link.metadata?.externalDisplayId ?? link.metadata?.remoteTitle ?? peerId;
  const rawUrl = link.metadata?.externalUrl;
  const externalUrl = rawUrl && /^https?:\/\//i.test(rawUrl) ? rawUrl : null;
  const stateKey =
    link.externalState === "closed"
      ? "team-post.workLinks.stateClosed"
      : link.externalState === "open"
        ? "team-post.workLinks.stateOpen"
        : null;
  return { peerType, displayLabel, externalUrl, stateKey };
}

/** One unified work-item link row with live state chip, sync-mode selector, and unlink action. */
export function WorkItemLinkRow({
  link,
  currentNodeType,
  currentNodeId,
  canUpdate,
  busy,
  onSyncModeChange,
  onUnlink,
}: WorkItemLinkRowProps) {
  const { t } = useTranslation("quills");
  const { peerType, displayLabel, externalUrl, stateKey } = resolveLinkDisplay(
    link,
    currentNodeType,
    currentNodeId,
  );
  const stateLabel = link.externalStateName ?? (stateKey ? t(stateKey) : null);
  const modeItems = MODE_KEYS.map(([mode, labelKey]) => ({
    value: mode,
    label: t(labelKey),
  }));

  return (
    <div className="flex min-w-0 items-center gap-2 rounded-md border border-border/60 bg-muted/20 px-2 py-1.5">
      <Link2
        aria-hidden="true"
        className="size-3.5 shrink-0 text-muted-foreground"
      />
      <div className="grid min-w-0 flex-1 gap-0.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="shrink-0 rounded bg-muted px-1 py-0.5 font-medium text-xs text-muted-foreground uppercase">
            {t(NODE_TYPE_KEYS[peerType])}
          </span>
          {externalUrl ? (
            <a
              href={externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-w-0 items-center gap-1 truncate text-xs text-foreground hover:underline"
            >
              <span className="truncate">{displayLabel}</span>
              <ExternalLink aria-hidden="true" className="size-3 shrink-0" />
            </a>
          ) : (
            <span className="truncate text-xs text-foreground">
              {displayLabel}
            </span>
          )}
        </div>
        {stateLabel ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <span
              aria-hidden="true"
              className={
                link.externalState === "closed"
                  ? "size-1.5 rounded-full bg-primary"
                  : "size-1.5 rounded-full bg-muted-foreground"
              }
            />
            {stateLabel}
          </span>
        ) : null}
      </div>
      {canUpdate ? (
        <div className="flex shrink-0 items-center gap-1">
          <Select
            value={link.syncMode}
            items={modeItems}
            disabled={busy}
            onValueChange={(value) => {
              if (value) onSyncModeChange(value as WorkItemSyncMode);
            }}
          >
            <SelectTrigger
              size="sm"
              aria-label={t("team-post.workLinks.syncModeAria", {
                label: displayLabel,
              })}
              className="h-7 w-28 text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {modeItems.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <IconButton
            label={t("team-post.workLinks.unlink", { label: displayLabel })}
            onClick={onUnlink}
            disabled={busy}
          >
            <X aria-hidden="true" />
          </IconButton>
        </div>
      ) : null}
    </div>
  );
}
