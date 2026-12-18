import { createDraftKey } from "../../../core/create-draft-key";
import { makeDraft } from "../draft-line";
import { useState } from "react";
import { useNavigate, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useFetchAdminOverview } from "../../../hooks/team/use-fetch-admin-overview";
import { useCreateChangelogEntry } from "../../../hooks/team/use-create-changelog-entry";
import { teamHref } from "../../../team/team-href";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import {
  Button,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetPanel,
} from "../../../ui/upstream";

export interface AnnouncementSheetProps {
  close: () => void;
}

export function AnnouncementSheet({ close }: AnnouncementSheetProps) {
  const { workspaceId, viewer, permissions } = useTeamRuntime();
  const { t } = useTranslation("quills");
  const navigate = useNavigate();
  const { requestKey, chosen, select } = useDraftSelection();
  const [offset, setOffset] = useState(0);
  const listing = useFetchAdminOverview(
    { param: { workspaceId }, query: { announceOffset: String(offset) } },
    viewer,
  );
  const create = useCreateChangelogEntry(viewer);
  const feedback = listing.error ? undefined : listing.data?.feedback;
  const ids = Object.keys(chosen);
  function draft() {
    if (!ids.length || !permissions.create || create.isPending) return;
    create.mutate(
      {
        param: { workspaceId },
        json: makeDraft(chosen, requestKey, t("team.desk.updateTitle")),
      },
      {
        onSuccess: (entry) =>
          void navigate({
            to: teamHref(workspaceId, "/changelog/" + entry.id),
          }),
      },
    );
  }
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open && !create.isPending) close();
      }}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{t("team.desk.announce")}</SheetTitle>
        </SheetHeader>
        <SheetPanel className="grid content-start gap-4">
          {permissions.create && (
            <p className="text-sm text-muted-foreground">
              {t("team.desk.draftHelp")}
            </p>
          )}
          <TeamStateView
            loading={listing.isLoading}
            problem={listing.error}
            onRetry={() => void listing.refetch()}
          >
            {feedback?.announce.map((row) => (
              <div key={row.id} className="flex items-start gap-3">
                {permissions.create && (
                  <input
                    type="checkbox"
                    aria-label={row.title}
                    className="mt-1"
                    disabled={
                      create.isPending || (!chosen[row.id] && ids.length >= 25)
                    }
                    checked={!!chosen[row.id]}
                    onChange={(e) =>
                      select(row.id, row.title, e.target.checked)
                    }
                  />
                )}
                <Link
                  to={teamHref(workspaceId, "/posts/" + row.id)}
                  className="text-sm hover:underline"
                  dir="auto"
                >
                  {row.title}
                </Link>
              </div>
            ))}
            {feedback && !feedback.announce.length && (
              <p>{t("team.desk.noChanges")}</p>
            )}
          </TeamStateView>
          <div className="flex flex-wrap gap-2">
            {offset > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setOffset(offset - 8)}
              >
                {t("team.desk.previous")}
              </Button>
            )}
            {feedback && feedback.completeCount > offset + 8 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setOffset(offset + 8)}
              >
                {t("team.desk.next")}
              </Button>
            )}
            {permissions.create && (
              <Button
                size="sm"
                className="ms-auto"
                disabled={!ids.length || !!listing.error || listing.isLoading}
                loading={create.isPending}
                onClick={draft}
              >
                {t("team.desk.createDraft", { count: ids.length })}
              </Button>
            )}
          </div>
          <TeamStateView problem={create.error}>{null}</TeamStateView>
        </SheetPanel>
      </SheetContent>
    </Sheet>
  );
}
function useDraftSelection() {
  const [requestKey, renewKey] = useState(createDraftKey);
  const [chosen, setChosen] = useState<Record<string, string>>({});
  function select(id: string, title: string, checked: boolean) {
    const next = { ...chosen };
    if (checked) next[id] = title;
    else delete next[id];
    renewKey(createDraftKey());
    setChosen(next);
  }
  return { requestKey, chosen, select };
}
