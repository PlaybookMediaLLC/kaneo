import type { HcInsightsTablesProps } from "./parts/hc-insights-tables";

function cell(value: string | number) {
  const text = String(value);
  // Quoting alone does not prevent formula evaluation in spreadsheet readers.
  const safe = /^[\s\p{Cc}]*[+\-=@]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function insightsCsv({ terms, articles }: HcInsightsTablesProps) {
  const rows = [
    ["query", "searches", "zero_result_searches"],
    ...terms.map((row) => [row.term, row.searches, row.zeroResultSearches]),
    [],
    ["article", "views", "helpful", "not_helpful"],
    ...articles.map((row) => [
      row.title,
      row.viewCount,
      row.helpfulCount,
      row.notHelpfulCount,
    ]),
  ];
  return rows.map((row) => row.map(cell).join(",")).join("\r\n");
}
export function exportInsights(rows: HcInsightsTablesProps, days: number) {
  const url = URL.createObjectURL(
    new Blob([insightsCsv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "help-center-" + days + "d.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
