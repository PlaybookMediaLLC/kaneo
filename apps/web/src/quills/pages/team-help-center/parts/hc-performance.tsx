import { useTranslation } from "react-i18next";
import type { ListHelpCenterArticlePerformanceResponse } from "../../../api/team/list-help-center-article-performance";

import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../../ui/upstream";

export interface HcPerformanceProps {
  articles: ListHelpCenterArticlePerformanceResponse["articles"];
  inspect?: (article: { id: string; title: string }) => void;
}
export function HcPerformance({ articles, inspect }: HcPerformanceProps) {
  const { t } = useTranslation("quills");
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {t("content-admin.hc.insights.articleAnalyticsTitle")}
        </CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {!articles.length ? (
          <p className="text-sm text-muted-foreground">
            {t("hcInsights.noArticles")}
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="py-2">
                  {t("content-admin.hc.insights.colArticle")}
                </th>
                <th className="py-2 text-right">
                  {t("content-admin.hc.insights.colViews")}
                </th>
                <th className="py-2 text-right">
                  {t("content-admin.hc.insights.colHelpful")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {articles.map((row) => {
                const total = row.helpfulCount + row.notHelpfulCount;
                return (
                  <tr key={row.id}>
                    <td className="max-w-64 break-words py-2">{row.title}</td>
                    <td className="py-2 text-right">{row.viewCount}</td>
                    <td className="py-2 text-right">
                      {total
                        ? t("hcInsights.percent", {
                            percent: Math.round(
                              (row.helpfulCount * 100) / total,
                            ),
                          })
                        : t("hcInsights.noVotes")}
                      {total > 0 && (
                        <p className="text-xs text-muted-foreground">
                          {t("hcInsights.metric", {
                            helpful: row.helpfulCount,
                            negative: row.notHelpfulCount,
                          })}
                        </p>
                      )}
                      {inspect && row.notHelpfulCount > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => inspect(row)}
                        >
                          {t("hcInsights.see")}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}
