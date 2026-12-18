import { useTranslation } from "react-i18next";
import type { ListHelpCenterArticlePerformanceResponse } from "../../../api/team/list-help-center-article-performance";

import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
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
      <CardContent>
        {!articles.length ? (
          <p className="text-sm text-muted-foreground">
            {t("hcInsights.noArticles")}
          </p>
        ) : (
          <Table className="text-left">
            <TableHeader>
              <TableRow className="text-xs text-muted-foreground">
                <TableHead className="h-auto px-0 py-2">
                  {t("content-admin.hc.insights.colArticle")}
                </TableHead>
                <TableHead className="h-auto px-0 py-2 text-right">
                  {t("content-admin.hc.insights.colViews")}
                </TableHead>
                <TableHead className="h-auto px-0 py-2 text-right">
                  {t("content-admin.hc.insights.colHelpful")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {articles.map((row) => {
                const total = row.helpfulCount + row.notHelpfulCount;
                return (
                  <TableRow key={row.id}>
                    <TableCell className="max-w-64 whitespace-normal break-words px-0 py-2 leading-normal">
                      {row.title}
                    </TableCell>
                    <TableCell className="px-0 py-2 text-right">
                      {row.viewCount}
                    </TableCell>
                    <TableCell className="whitespace-normal px-0 py-2 text-right leading-normal">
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
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
