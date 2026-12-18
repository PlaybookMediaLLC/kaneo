import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { FetchAdminOverviewResponse } from "../../../api/team/fetch-admin-overview";
import { teamHref } from "../../../team/team-href";
import { useTeamRuntime } from "../../../team/runtime";
import {
  Progress,
  ProgressIndicator,
  ProgressTrack,
} from "../../../ui/upstream";

export interface TrendingProps {
  items: FetchAdminOverviewResponse["momentum"];
}

export function Trending({ items }: TrendingProps) {
  const { workspaceId } = useTeamRuntime();
  const { t } = useTranslation("quills");
  const peak = Math.max(1, ...items.map((item) => item.votesLast7d));
  return (
    <section className="min-w-0 desk-trending">
      <h2 className="border-b pb-2.5 text-base font-semibold">
        {t("team.desk.trending")}
      </h2>
      <p className="pt-2 text-xs text-muted-foreground">
        {t("team.desk.votesCompare")}
      </p>
      {items.map((item) => {
        const delta = item.votesLast7d - item.votesPrevious7d;
        return (
          <Link
            key={item.postId}
            className="desk-row flex min-h-11 min-w-0 items-center gap-3 border-b border-border/60 py-2.5 text-sm last:border-0 hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring motion-safe:transition-colors motion-safe:duration-100 desk-trend flex-wrap gap-y-1"
            to={teamHref(workspaceId, "/posts/" + item.postId)}
          >
            <span dir="auto" className="line-clamp-2 min-w-0 flex-1">
              {item.title}
            </span>
            <span className="shrink-0 text-end tabular-nums">
              <span className="text-sm font-medium">
                {t("team.home.votes", { count: item.votesLast7d })}
              </span>
              <span
                className="text-xs text-muted-foreground block"
                data-gain={delta > 0}
              >
                {delta > 0 ? "+" : ""}
                {delta}
              </span>
            </span>
            <Progress aria-hidden value={item.votesLast7d} max={peak}>
              <ProgressTrack className="h-1 bg-muted">
                <ProgressIndicator className="rounded-full bg-foreground/70" />
              </ProgressTrack>
            </Progress>
          </Link>
        );
      })}
      {!items.length && (
        <p className="py-4 text-sm text-muted-foreground">
          {t("team.desk.noVotes")}
        </p>
      )}
    </section>
  );
}
