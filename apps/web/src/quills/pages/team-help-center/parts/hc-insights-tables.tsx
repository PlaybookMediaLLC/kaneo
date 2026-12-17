import { HcPerformance } from "./hc-performance";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterArticlePerformanceResponse } from "../../../api/team/list-help-center-article-performance";
import type { ListHelpCenterSearchTermsResponse } from "../../../api/team/list-help-center-search-terms";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../../ui/upstream";

export interface HcInsightsTablesProps {
  terms: ListHelpCenterSearchTermsResponse["terms"];
  articles: ListHelpCenterArticlePerformanceResponse["articles"];
  create?: (term: string) => void;
  inspect?: (article: { id: string; title: string }) => void;
}

export function HcInsightsTables({
  terms,
  articles,
  create,
  inspect,
}: HcInsightsTablesProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{t("content-admin.hc.insights.topTermsTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {!terms.length ? (
            <p className="text-sm text-muted-foreground">
              {t("hcInsights.noTerms")}
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="py-2">
                    {t("content-admin.hc.insights.colQuery")}
                  </th>
                  <th className="py-2 text-right">
                    {t("content-admin.hc.insights.colSearches")}
                  </th>
                  <th className="py-2 text-right">
                    {t("content-admin.hc.insights.colZeroResults")}
                  </th>
                  {create && (
                    <th className="sr-only">{t("hcInsights.create")}</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y">
                {terms.map((row) => (
                  <tr key={row.normalizedQuery}>
                    <td className="max-w-64 break-words py-2">{row.term}</td>
                    <td className="py-2 text-right">{row.searches}</td>
                    <td className="py-2 text-right">
                      {row.zeroResultSearches}
                    </td>
                    {create && (
                      <td className="py-2 text-right">
                        {row.zeroResultSearches > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => create(row.term)}
                          >
                            {t("hcInsights.create")}
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
      <HcPerformance articles={articles} inspect={inspect} />
    </div>
  );
}
