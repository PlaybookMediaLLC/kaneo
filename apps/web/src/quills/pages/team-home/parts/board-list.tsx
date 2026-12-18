import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Layers } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { portalHref } from "../../../core/portal-href";
import { useListPortalBoards } from "../../../hooks/feedback/use-list-portal-boards";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import { TeamStateView } from "../../../team/team-state-view";
import {
  Button,
  Progress,
  ProgressIndicator,
  ProgressTrack,
  SectionHeader,
} from "../../../ui/upstream";
import type { Overview } from "../use-overview";

export interface BoardListProps {
  boards: Overview["boards"];
}

export function BoardList({ boards }: BoardListProps) {
  const { t, i18n } = useTranslation("quills");
  const { workspaceId, viewer } = useTeamRuntime();
  const [all, setAll] = useState(false);
  const items = boards.error ? [] : (boards.data?.items ?? []);
  // A teammate can see project or segment boards that their portal identity cannot.
  const portal = useListPortalBoards(
    {
      param: { workspace: items.length ? workspaceId : "" },
      query: { counts: "false" },
    },
    viewer,
  );
  const portalIds = new Set(
    portal.isSuccess ? portal.data.items.map(({ id }) => id) : [],
  );
  const total = items.reduce((sum, row) => sum + (row.postCount ?? 0), 0);
  const percent = new Intl.NumberFormat(i18n.language, { style: "percent" });
  return (
    <section className="min-w-0">
      <SectionHeader
        title={t("team.home.boards")}
        action={
          items.length > 3 && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="text-muted-foreground hover:text-foreground"
              aria-expanded={all}
              onClick={() => setAll(!all)}
            >
              {all ? t("team.desk.lessBoards") : t("team.desk.showBoards")}
            </Button>
          )
        }
      />
      <TeamStateView
        rows={2}
        loading={boards.isLoading}
        problem={boards.error}
        onRetry={() => void boards.refetch()}
      >
        <div className="mt-3 grid grid-cols-1 gap-3 @sm/stack:grid-cols-2 @lg/stack:grid-cols-3">
          {items.slice(0, all ? items.length : 3).map((board) => {
            const count = board.postCount ?? 0;
            return (
              <div key={board.id} className="relative min-w-0">
                <Link
                  to={teamHref(workspaceId, "/posts")}
                  search={{ board: board.id, status: "all" }}
                  className="flex h-full min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-3.5 text-sm shadow-xs outline-none hover:border-foreground/20 hover:shadow-board-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-safe:transition-colors motion-safe:duration-100"
                >
                  <span className="flex items-center gap-2">
                    <Layers
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                    <span
                      dir="auto"
                      title={board.name}
                      className="min-w-0 flex-1 truncate font-medium"
                    >
                      {board.name}
                    </span>
                    {total > 0 && (
                      <span
                        title={t("team.desk.postsShare")}
                        className="text-xs text-muted-foreground tabular-nums"
                      >
                        {percent.format(count / total)}
                      </span>
                    )}
                  </span>
                  <Progress
                    aria-label={t("team.desk.postsShare")}
                    value={count}
                    max={total || 1}
                  >
                    <ProgressTrack className="h-1 bg-muted">
                      <ProgressIndicator className="rounded-full bg-foreground/75" />
                    </ProgressTrack>
                  </Progress>
                  <span className="truncate pe-7 text-xs text-muted-foreground">
                    {t("team.home.posts", { count })}
                  </span>
                </Link>
                {portalIds.has(board.id) && (
                  <Link
                    to={portalHref(workspaceId, "boards/" + board.id)}
                    aria-label={t("team.home.boardPortal", {
                      board: board.name,
                    })}
                    title={t("team.home.boardPortal", { board: board.name })}
                    className="absolute end-1.5 bottom-1.5 grid size-8 place-items-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ArrowUpRight className="size-4" aria-hidden />
                  </Link>
                )}
              </div>
            );
          })}
        </div>
        {!items.length && (
          <p className="text-sm text-muted-foreground">
            {t("team.desk.noBoards")}
          </p>
        )}
      </TeamStateView>
    </section>
  );
}
