import { useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  GetCsatReportRequest,
  GetCsatReportResponse,
} from "../../../api/team/get-csat-report";
import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../ui/upstream";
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

function breakdownRows(
  report: GetCsatReportResponse,
  group: Group,
  language: string,
  unassigned: string,
) {
  return group === "weekly"
    ? report.weekly.map((row) => ({
        ...row,
        id: row.week,
        name: calendarDate(row.week, language, true),
      }))
    : report[group].map((row) =>
        row.id === "unassigned" ? { ...row, name: unassigned } : row,
      );
}

export function CsatBreakdown({ report, onFilter }: CsatBreakdownProps) {
  const { t, i18n } = useTranslation("quills");
  const [group, setGroup] = useState<Group>("weekly");
  const rows = breakdownRows(
    report,
    group,
    i18n.language,
    t("insights.csat.unassigned"),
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
        <Table
          aria-label={t(labels[group])}
          className="text-right tabular-nums"
        >
          <TableHeader>
            <TableRow>
              <TableHead className="h-auto px-0 py-2 text-left" scope="col">
                {t(labels[group])}
              </TableHead>
              <TableHead className="h-auto px-0 py-2 text-right" scope="col">
                {t("insights.csat.ratingCount")}
              </TableHead>
              <TableHead className="h-auto px-0 py-2 text-right" scope="col">
                {t("insights.csat.average")}
              </TableHead>
              <TableHead className="h-auto px-0 py-2 text-right" scope="col">
                {t("insights.positive")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableHead
                  scope="row"
                  className="h-auto px-0 py-2 text-left font-normal text-foreground"
                >
                  {group === "weekly" ? (
                    row.name
                  ) : (
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      className="h-auto p-0 font-normal underline underline-offset-4"
                      onClick={() =>
                        onFilter({
                          name: row.name,
                          query: { [keys[group]]: row.id },
                        })
                      }
                    >
                      {row.name}
                    </Button>
                  )}
                </TableHead>
                <TableCell className="px-0 py-2">{row.ratings}</TableCell>
                <TableCell className="px-0 py-2">
                  {row.ratings < 5 ? (
                    <span className="text-muted-foreground">
                      {t("insights.csat.few")}
                    </span>
                  ) : row.average === null ? (
                    "—"
                  ) : (
                    number.format(row.average)
                  )}
                </TableCell>
                <TableCell className="px-0 py-2">
                  {row.positiveRate === null
                    ? "—"
                    : rate.format(row.positiveRate)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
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
