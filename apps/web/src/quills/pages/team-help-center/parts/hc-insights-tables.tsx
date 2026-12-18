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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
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
        <CardContent>
          {!terms.length ? (
            <p className="text-sm text-muted-foreground">
              {t("hcInsights.noTerms")}
            </p>
          ) : (
            <Table className="text-left">
              <TableHeader>
                <TableRow className="text-xs text-muted-foreground">
                  <TableHead className="h-auto px-0 py-2">
                    {t("content-admin.hc.insights.colQuery")}
                  </TableHead>
                  <TableHead className="h-auto px-0 py-2 text-right">
                    {t("content-admin.hc.insights.colSearches")}
                  </TableHead>
                  <TableHead className="h-auto px-0 py-2 text-right">
                    {t("content-admin.hc.insights.colZeroResults")}
                  </TableHead>
                  {create && (
                    <TableHead scope="col" className="h-auto px-0 py-2">
                      <span className="sr-only">{t("hcInsights.create")}</span>
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {terms.map((row) => (
                  <TableRow key={row.normalizedQuery}>
                    <TableCell className="max-w-64 whitespace-normal break-words px-0 py-2 leading-normal">
                      {row.term}
                    </TableCell>
                    <TableCell className="px-0 py-2 text-right">
                      {row.searches}
                    </TableCell>
                    <TableCell className="px-0 py-2 text-right">
                      {row.zeroResultSearches}
                    </TableCell>
                    {create && (
                      <TableCell className="px-0 py-2 text-right">
                        {row.zeroResultSearches > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => create(row.term)}
                          >
                            {t("hcInsights.create")}
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <HcPerformance articles={articles} inspect={inspect} />
    </div>
  );
}
