import { useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  GetCsatReportRequest,
  GetCsatReportResponse,
} from "../../../api/team/get-csat-report";
import { Button } from "../../../ui/upstream";
import { calendarDate } from "../../../core/calendar-date";

export type CsatBreakdownProps = {
  report: GetCsatReportResponse;
  onFilter: (filter: {
    name: string;
    query: Partial<GetCsatReportRequest["query"]>;
  }) => void;
};
const labels = {
  weekly: "insights.csat.weekly",
  byAgent: "insights.csat.agent",
  byTeam: "insights.csat.team",
  byTag: "insights.csat.tag",
  byChannel: "insights.csat.channel",
} as const;
type Group = keyof typeof labels;
const keys = {
  byAgent: "agentPrincipalId",
  byTeam: "teamId",
  byTag: "tagId",
  byChannel: "channel",
} as const;

export function CsatBreakdown({ report, onFilter }: CsatBreakdownProps) {
  const { t, i18n } = useTranslation("quills");
  const [group, setGroup] = useState<Group>("weekly");
  const rows =
    group === "weekly"
      ? report.weekly.map((row) => ({
          ...row,
          id: row.week,
          name: calendarDate(row.week, i18n.language, true),
        }))
      : report[group].map((row) =>
          row.id === "unassigned"
            ? { ...row, name: t("insights.csat.unassigned") }
            : row,
        );
  const rate = new Intl.NumberFormat(i18n.language, {
    style: "percent",
    maximumFractionDigits: 1,
  });
  const number = new Intl.NumberFormat(i18n.language, {
    maximumFractionDigits: 2,
  });
  return (
    <section className="space-y-3">
      <div
        className="flex flex-wrap gap-1"
        role="group"
        aria-label={t("insights.csat.group")}
      >
        {(Object.keys(labels) as Group[]).map((key) => (
          <Button
            type="button"
            key={key}
            variant={group === key ? "secondary" : "ghost"}
            aria-pressed={group === key}
            size="sm"
            onClick={() => setGroup(key)}
          >
            {t(labels[key])}
          </Button>
        ))}
      </div>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table
            aria-label={t(labels[group])}
            className="w-full text-right text-sm tabular-nums"
          >
            <thead>
              <tr className="border-b text-muted-foreground">
                <th className="py-2 text-left" scope="col">
                  {t(labels[group])}
                </th>
                <th scope="col">{t("insights.csat.ratingCount")}</th>
                <th scope="col">{t("insights.csat.average")}</th>
                <th scope="col">{t("insights.positive")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b">
                  <th scope="row" className="py-2 text-left font-normal">
                    {group === "weekly" ? (
                      row.name
                    ) : (
                      <button
                        type="button"
                        className="text-left underline underline-offset-4"
                        onClick={() =>
                          onFilter({
                            name: row.name,
                            query: { [keys[group]]: row.id },
                          })
                        }
                      >
                        {row.name}
                      </button>
                    )}
                  </th>
                  <td>{row.ratings}</td>
                  <td>
                    {row.ratings < 5 ? (
                      <span className="text-muted-foreground">
                        {t("insights.csat.few")}
                      </span>
                    ) : row.average === null ? (
                      "—"
                    ) : (
                      number.format(row.average)
                    )}
                  </td>
                  <td>
                    {row.positiveRate === null
                      ? "—"
                      : rate.format(row.positiveRate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t("insights.csat.noGroups")}
        </p>
      )}
      {report.truncated && (
        <p className="text-sm text-muted-foreground">
          {t("insights.csat.truncated")}
        </p>
      )}
    </section>
  );
}
