import { useTranslation } from "react-i18next";
import type { GetCsatReportResponse } from "../../../api/team/get-csat-report";
import { MeterList } from "./meter-list";

export type CsatSummaryProps = { report: GetCsatReportResponse };
export function CsatSummary({ report }: CsatSummaryProps) {
  const { t, i18n } = useTranslation("quills");
  const { summary, distribution } = report;
  const number = new Intl.NumberFormat(i18n.language, {
    maximumFractionDigits: 2,
  });
  const rate = new Intl.NumberFormat(i18n.language, {
    style: "percent",
    maximumFractionDigits: 1,
  });
  const format = (value: number | null, formatter = rate) =>
    value === null ? "—" : formatter.format(value);
  const metrics = [
    [t("insights.csat.ratingCount"), number.format(summary.ratings)],
    [t("insights.csat.average"), format(summary.average, number)],
    [t("insights.positive"), format(summary.positiveRate)],
    [t("insights.negative"), format(summary.negativeRate)],
    [t("insights.csat.requests"), number.format(summary.requested)],
    [t("insights.csat.responseRate"), format(summary.responseRate)],
  ];
  return (
    <section className="space-y-4">
      <dl className="grid grid-cols-2 gap-4 border-y py-4 sm:grid-cols-3 lg:grid-cols-6">
        {metrics.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-xl font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">
        {t("insights.csat.definition")}
      </p>
      {summary.ratings > 0 && (
        <MeterList
          titleKey="insights.csat.distribution"
          emptyKey="insights.csat.none"
          max={summary.ratings}
          items={distribution.map((row) => ({
            id: String(row.rating),
            label: t("insights.csat.score", { rating: row.rating }),
            value: row.count,
          }))}
        />
      )}
    </section>
  );
}
