import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { FetchAdminOverviewResponse } from "../../../api/team/fetch-admin-overview";
import { teamHref } from "../../../team/team-href";
import { useTeamRuntime } from "../../../team/runtime";

export function Trending({
  items,
}: {
  items: FetchAdminOverviewResponse["momentum"];
}) {
  const { workspaceId } = useTeamRuntime();
  const { t } = useTranslation("quills");
  const peak = Math.max(1, ...items.map((item) => item.votesLast7d));
  return (
    <section className="desk-panel desk-trending">
      <h2>{t("team.desk.trending")}</h2>
      <p className="desk-meta px-4 pb-3">{t("team.desk.votesCompare")}</p>
      {items.map((item) => {
        const delta = item.votesLast7d - item.votesPrevious7d;
        return (
          <Link
            key={item.postId}
            className="desk-row desk-trend"
            to={teamHref(workspaceId, "/posts/" + item.postId)}
          >
            <span dir="auto" className="line-clamp-2 min-w-0">
              {item.title}
            </span>
            <span className="shrink-0 text-end tabular-nums">
              <span className="text-[13px] font-medium">
                {t("team.home.votes", { count: item.votesLast7d })}
              </span>
              <span className="desk-meta block" data-gain={delta > 0}>
                {delta > 0 ? "+" : ""}
                {delta}
              </span>
            </span>
            <span aria-hidden className="desk-meter">
              <span
                style={{ width: String((100 * item.votesLast7d) / peak) + "%" }}
              />
            </span>
          </Link>
        );
      })}
      {!items.length && <p className="desk-empty">{t("team.desk.noVotes")}</p>}
    </section>
  );
}
