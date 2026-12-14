import { useTranslation } from "react-i18next";
import type { ListHelpCenterArticlePerformanceResponse } from "../../../api/team/list-help-center-article-performance";
import type { ListHelpCenterSearchTermsResponse } from "../../../api/team/list-help-center-search-terms";
import { Card, CardContent, CardHeader, CardTitle } from "../../../ui/upstream";

export interface HcInsightsTablesProps {
  terms: ListHelpCenterSearchTermsResponse["terms"];
  articles: ListHelpCenterArticlePerformanceResponse["articles"];
}

export function HcInsightsTables({ terms, articles }: HcInsightsTablesProps) {
  const { t } = useTranslation("quills");

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>{t("content-admin.hc.insights.topTermsTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th className="py-2 font-medium">
                  {t("content-admin.hc.insights.colQuery")}
                </th>
                <th className="py-2 text-right font-medium">
                  {t("content-admin.hc.insights.colSearches")}
                </th>
                <th className="py-2 text-right font-medium">
                  {t("content-admin.hc.insights.colZeroResults")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {terms.map((row) => (
                <tr key={row.normalizedQuery}>
                  <td className="py-2 text-foreground">{row.term}</td>
                  <td className="py-2 text-right text-muted-foreground">
                    {row.searches}
                  </td>
                  <td className="py-2 text-right text-muted-foreground">
                    {row.zeroResultSearches}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            {t("content-admin.hc.insights.articleAnalyticsTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th className="py-2 font-medium">
                  {t("content-admin.hc.insights.colArticle")}
                </th>
                <th className="py-2 text-right font-medium">
                  {t("content-admin.hc.insights.colViews")}
                </th>
                <th className="py-2 text-right font-medium">
                  {t("content-admin.hc.insights.colHelpful")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {articles.map((row) => (
                <tr key={row.id}>
                  <td className="py-2 text-foreground">{row.title}</td>
                  <td className="py-2 text-right text-muted-foreground">
                    {row.viewCount}
                  </td>
                  <td className="py-2 text-right text-muted-foreground">
                    {t("content-admin.hc.insights.helpfulRatio", {
                      helpful: row.helpfulCount,
                      notHelpful: row.notHelpfulCount,
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
