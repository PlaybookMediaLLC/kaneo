import { useTranslation } from "react-i18next";
import type { GetFeedbackInsightsResponse } from "../../../api/team/get-feedback-insights";
import { calendarDate } from "../../../core/calendar-date";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../ui/upstream";

export interface WeeklyTrendProps {
  weeks: GetFeedbackInsightsResponse["weeks"];
}

const cell = "px-3 py-2 text-right tabular-nums";

/** New posts and votes per week, as a table. */
export function WeeklyTrend({ weeks }: WeeklyTrendProps) {
  const { t, i18n } = useTranslation("quills");
  return (
    <Table className="caption-top">
      <TableCaption className="mt-0 mb-2 text-left text-base font-semibold text-foreground">
        {t("insights.trend")}
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col" className="h-auto px-3 py-2 text-left">
            {t("insights.week")}
          </TableHead>
          <TableHead scope="col" className={`h-auto ${cell}`}>
            {t("insights.posts")}
          </TableHead>
          <TableHead scope="col" className={`h-auto ${cell}`}>
            {t("insights.votes")}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {weeks.map((week) => (
          <TableRow
            key={week.week}
            className="border-0 transition-colors duration-150 hover:bg-accent"
          >
            <TableHead
              scope="row"
              className="h-auto px-3 py-2 text-left font-normal text-foreground"
            >
              <time dateTime={week.week}>
                {calendarDate(week.week, i18n.language)}
              </time>
            </TableHead>
            <TableCell className={cell}>{week.posts}</TableCell>
            <TableCell className={cell}>{week.votes}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
