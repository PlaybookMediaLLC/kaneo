import { useTranslation } from "react-i18next";
import type { GetQaMetricsResponse } from "../../api/team/qa-monitors";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  cn,
} from "../../ui/upstream";

export interface QaMetricsStripProps {
  metrics: GetQaMetricsResponse | undefined;
  loading: boolean;
}

export function QaMetricsStrip({ metrics, loading }: QaMetricsStripProps) {
  const { t } = useTranslation("quills");
  const total = metrics?.totalEvaluations ?? 0;
  const passRate = Math.round((metrics?.passRate ?? 0) * 100);
  const avgScore = Math.round(metrics?.averageScore ?? 0);
  const flagged = metrics?.flaggedCount ?? 0;

  const items = [
    {
      key: "total",
      label: t("qa-releases.qa.metrics.totalEvaluations"),
      value: loading ? "—" : String(total),
      highlight: false,
    },
    {
      key: "passRate",
      label: t("qa-releases.qa.metrics.passRate"),
      value: loading ? "—" : `${passRate}%`,
      highlight: false,
    },
    {
      key: "averageScore",
      label: t("qa-releases.qa.metrics.averageScore"),
      value: loading
        ? "—"
        : t("qa-releases.qa.metrics.scoreOutOf100", { score: avgScore }),
      highlight: false,
    },
    {
      key: "flagged",
      label: t("qa-releases.qa.metrics.flaggedCount"),
      value: loading ? "—" : String(flagged),
      highlight: !loading && flagged > 0,
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <Card key={item.key}>
          <CardHeader className="pb-1.5">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {item.label}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p
              className={cn(
                "text-2xl font-semibold tabular-nums",
                item.highlight && "text-warning-foreground",
              )}
            >
              {item.value}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
