import { Link } from "@tanstack/react-router";
import { ChevronDown, CheckCircle2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import { useViewPreference } from "../../../team/use-view-preference";
import { teamHref } from "../../../team/team-href";
import { useWorkItems, type SummaryProps } from "./use-work-items";
export function WorkSummary({
  data,
  counts,
  setup,
  onAnnounce,
  now,
  metrics,
}: SummaryProps) {
  const { t } = useTranslation("quills");
  const { workspaceId } = useTeamRuntime();
  const [more, showMore] = useViewPreference("overview.actions");
  const expanded = more === "all";
  const items = useWorkItems({ data, counts, setup, now }).filter(
    (item) =>
      item.show &&
      item.value !== undefined &&
      (metrics ? !!item.hint : item.action && item.value > 0),
  );
  if (!items.length && (metrics || !data || !counts || !setup)) return null;
  const rows = items.map(
    ({ label, path, search, hash, icon: Icon, value, hint, action, task }) => {
      const content = metrics ? (
        <>
          <span className="desk-label">
            <Icon aria-hidden />
            {label}
          </span>
          <strong className="text-[28px] leading-8 font-semibold tabular-nums">
            {value}
          </strong>
          <span className="desk-meta">{hint}</span>
        </>
      ) : (
        <>
          <span className="desk-symbol" aria-hidden>
            <Icon />
          </span>
          <span className="flex-1">{task ?? label}</span>
          <span className="desk-action">{action}</span>
        </>
      );
      const className = metrics ? "desk-metric" : "desk-row";
      return path ? (
        <Link
          className={className}
          key={label}
          to={teamHref(workspaceId, path)}
          search={search}
          hash={hash}
        >
          {content}
        </Link>
      ) : (
        <button
          type="button"
          className={className}
          key={label}
          onClick={onAnnounce}
        >
          {content}
        </button>
      );
    },
  );
  if (metrics)
    return (
      <section
        className="desk-panel desk-metrics"
        aria-label={t("team.desk.metrics")}
      >
        {rows}
      </section>
    );
  return (
    <section className="desk-panel desk-attention">
      <div className="desk-heading">
        <h2>{t("team.desk.attention")}</h2>
        {rows.length > 3 && (
          <button
            type="button"
            className="desk-link flex items-center gap-1"
            aria-expanded={expanded}
            onClick={() => showMore(expanded ? null : "all")}
          >
            {expanded
              ? t("team.desk.fewer")
              : t("team.desk.more", { count: rows.length - 3 })}
            <ChevronDown
              className={expanded ? "size-4 rotate-180" : "size-4"}
              aria-hidden
            />
          </button>
        )}
      </div>
      {!items.length && (
        <p className="desk-empty">
          <CheckCircle2 aria-hidden className="inline size-4" />{" "}
          {t("team.desk.clear")}
        </p>
      )}
      {expanded ? rows : rows.slice(0, 3)}
    </section>
  );
}
