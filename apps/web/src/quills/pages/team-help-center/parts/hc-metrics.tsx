import { useTranslation } from "react-i18next";
import type { GetHelpCenterSearchInsightsResponse } from "../../../api/team/get-help-center-search-insights";
import { Card, CardContent } from "../../../ui/upstream";
export interface HcMetricsProps {
  data: GetHelpCenterSearchInsightsResponse;
}
export function HcMetrics({ data }: HcMetricsProps) {
  const { t } = useTranslation("quills");
  const ctr = `${Math.round(data.clickThroughRate * 100)}%`;
  const metrics = [
    {
      label: t("content-admin.hc.insights.totalSearches"),
      value: String(data.totalSearches),
    },
    { label: t("content-admin.hc.insights.ctr"), value: ctr },
    {
      label: t("content-admin.hc.insights.zeroResults"),
      value: String(data.zeroResultCount),
    },
    {
      label: t("content-admin.hc.insights.zeroClicks"),
      value: String(data.zeroClickQueries.length),
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map((metric) => (
        <Card key={metric.label}>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{metric.label}</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">
              {metric.value}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
