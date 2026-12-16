import { Link } from "@tanstack/react-router";
import { Ellipsis, Maximize2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { FetchAdminOverviewResponse } from "../../../api/team/fetch-admin-overview";
import { useListStatuses } from "../../../hooks/team/use-list-statuses";
import { useSetPostStatus } from "../../../hooks/team/use-set-post-status";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import {
  Button,
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
  toast,
} from "../../../ui/upstream";

export interface FeedbackActionsProps {
  row: FetchAdminOverviewResponse["feedback"]["review"][number];
  current: string | null;
  refresh: () => void;
}

export function FeedbackActions({
  row,
  current,
  refresh,
}: FeedbackActionsProps) {
  const { workspaceId, viewer, permissions } = useTeamRuntime();
  const { t } = useTranslation("quills");
  const [editing, setEditing] = useState(false);
  const statuses = useListStatuses(
    {
      param: { workspaceId: editing ? workspaceId : "" },
      query: { limit: "100" },
    },
    viewer,
  );
  const change = useSetPostStatus(viewer);
  return (
    <Menu onOpenChange={(open) => setEditing(open && permissions.update)}>
      <MenuTrigger
        render={
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={t("team.desk.forRequest", {
              name: row.title,
            })}
          />
        }
      >
        <Ellipsis aria-hidden />
      </MenuTrigger>
      <MenuPopup align="end">
        <MenuItem
          render={<Link to={teamHref(workspaceId, "/posts/" + row.id)} />}
        >
          <Maximize2 aria-hidden />
          {t("team.desk.full")}
        </MenuItem>
        {permissions.update && (
          <>
            <p className="px-2 py-1 text-xs text-muted-foreground">
              {t(statuses.error ? "core.problem.failed" : "team.desk.change")}
            </p>
            {!statuses.error &&
              statuses.data?.statuses.map((status) => (
                <MenuItem
                  key={status.id}
                  disabled={status.id === current || change.isPending}
                  onClick={() =>
                    change.mutate(
                      {
                        param: { workspaceId, postId: row.id },
                        json: { statusId: status.id },
                      },
                      {
                        onSuccess: refresh,
                        onError: () => toast.error(t("core.problem.failed")),
                      },
                    )
                  }
                >
                  {status.name}
                </MenuItem>
              ))}
          </>
        )}
      </MenuPopup>
    </Menu>
  );
}
