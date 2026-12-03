import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useDeleteWorkItemLink } from "../../hooks/team/use-delete-work-item-link";
import { useListWorkItemLinks } from "../../hooks/team/use-list-work-item-links";
import { useUpdateWorkItemLink } from "../../hooks/team/use-update-work-item-link";
import { Button } from "../../ui/upstream";
import { useTeamRuntime } from "../runtime";
import { TeamStateView } from "../team-state-view";
import { LinkWorkItemDialog } from "./link-work-item-dialog";
import { WorkItemLinkRow, type WorkItemSyncMode } from "./work-item-link-row";

export interface WorkItemLinksPanelProps {
  workspaceId: string;
  nodeType: "post" | "ticket" | "conversation";
  nodeId: string;
}

/** Unified links panel displaying live status, syncMode controls, Link & Unlink for any work item. */
export function WorkItemLinksPanel({
  workspaceId,
  nodeType,
  nodeId,
}: WorkItemLinksPanelProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const [dialogOpen, setDialogOpen] = useState(false);
  const links = useListWorkItemLinks(
    { param: { workspaceId }, query: { itemType: nodeType, itemId: nodeId } },
    team.viewer,
  );
  const updateLink = useUpdateWorkItemLink(team.viewer);
  const deleteLink = useDeleteWorkItemLink(team.viewer);
  const items = links.data?.items ?? [];
  const busy = updateLink.isPending || deleteLink.isPending;
  const mutationError = updateLink.error ?? deleteLink.error;

  return (
    <div className="grid gap-2">
      <TeamStateView loading={links.isLoading} problem={links.error ?? null}>
        {mutationError ? (
          <p role="alert" className="text-xs text-destructive-foreground">
            {t("team-post.workLinks.failed")}
          </p>
        ) : null}
        {items.length ? (
          <ul className="grid gap-1.5">
            {items.map((item) => (
              <li key={item.id}>
                <WorkItemLinkRow
                  link={item}
                  currentNodeType={nodeType}
                  currentNodeId={nodeId}
                  canUpdate={team.permissions.update}
                  busy={busy}
                  onSyncModeChange={(syncMode: WorkItemSyncMode) => {
                    updateLink.reset();
                    deleteLink.reset();
                    updateLink.mutate({
                      param: { workspaceId, linkId: item.id },
                      json: { syncMode },
                    });
                  }}
                  onUnlink={() => {
                    updateLink.reset();
                    deleteLink.reset();
                    deleteLink.mutate({
                      param: { workspaceId, linkId: item.id },
                    });
                  }}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">
            {t("team-post.workLinks.empty")}
          </p>
        )}
      </TeamStateView>
      {team.permissions.update ? (
        <div>
          <Button
            size="xs"
            variant="outline"
            onClick={() => setDialogOpen(true)}
          >
            {t("team-post.workLinks.linkTask")}
          </Button>
        </div>
      ) : null}
      {dialogOpen ? (
        <LinkWorkItemDialog
          workspaceId={workspaceId}
          sourceType={nodeType}
          sourceId={nodeId}
          onClose={() => setDialogOpen(false)}
        />
      ) : null}
    </div>
  );
}
