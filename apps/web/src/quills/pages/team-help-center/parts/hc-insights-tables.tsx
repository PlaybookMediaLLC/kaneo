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
  zeroClickQueries?: ReadonlyArray<{ query: string; searches: number }>;
  create?: (term: string) => void;
  onAddSynonym?: (term: string) => void;
  inspect?: (article: { id: string; title: string }) => void;
}

export function HcInsightsTables({
  terms,
  articles,
  zeroClickQueries = [],
  create,
  onAddSynonym,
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
                  {(create || onAddSynonym) && (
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
                    {(create || onAddSynonym) && (
                      <TableCell className="space-x-1.5 px-0 py-2 text-right">
                        {row.zeroResultSearches > 0 && onAddSynonym && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => onAddSynonym(row.term)}
                          >
                            {t("hcInsights.addSynonym", {
                              defaultValue: "Add synonym",
                            })}
                          </Button>
                        )}
                        {row.zeroResultSearches > 0 && create && (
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
      {zeroClickQueries.length > 0 && (
        <ZeroClickQueriesCard
          items={zeroClickQueries}
          onAddSynonym={onAddSynonym}
        />
      )}
      <HcPerformance articles={articles} inspect={inspect} />
    </div>
  );
}

function ZeroClickQueriesCard({
  items,
  onAddSynonym,
}: {
  items: ReadonlyArray<{ query: string; searches: number }>;
  onAddSynonym?: (term: string) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {t("hcInsights.zeroClickTitle", {
            defaultValue: "Zero-click searches",
          })}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1.5 text-sm">
        {items.map((item) => (
          <div
            key={item.query}
            className="flex items-center justify-between gap-2"
          >
            <span className="truncate">{item.query}</span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                {item.searches}
              </span>
              {onAddSynonym && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onAddSynonym(item.query)}
                >
                  {t("hcInsights.addSynonym", { defaultValue: "Add synonym" })}
                </Button>
              )}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
