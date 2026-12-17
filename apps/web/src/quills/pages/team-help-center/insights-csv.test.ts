import { it, expect } from "vite-plus/test";
import { insightsCsv } from "./insights-csv";
it("quotes visitors' search terms and prevents spreadsheet formulas", () => {
  const csv = insightsCsv({
    terms: [
      {
        term: ' =SUM("1",2)',
        normalizedQuery: "term",
        searches: 2,
        zeroResultSearches: 1,
        lastSearchedAt: "2026-10-20T00:00:00Z",
      },
    ],
    articles: [],
  });
  expect(csv).toContain(`"' =SUM(""1"",2)","2","1"`);
});
