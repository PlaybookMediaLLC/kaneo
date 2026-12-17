import { fireEvent, waitFor } from "@testing-library/react";
import { vi } from "vite-plus/test";
import { describe, expect, it } from "vite-plus/test";
import { getHelpCenterSearchInsightsFixture } from "../../../api/team/get-help-center-search-insights.fixture";
import { listHelpCenterArticlePerformanceFixture } from "../../../api/team/list-help-center-article-performance.fixture";
import { listHelpCenterSearchSynonymsFixture } from "../../../api/team/list-help-center-search-synonyms.fixture";
import { listHelpCenterSearchTermsFixture } from "../../../api/team/list-help-center-search-terms.fixture";
import { mockApi } from "../../../test/mock-api";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { renderComponent } from "../../../test/render";

const teamValue = {
  workspaceId: "workspace_test_1",
  viewer: { kind: "user" as const, id: "user_test_1" },
  permissions: {
    read: true,
    create: true,
    update: true,
    delete: true,
    manageSettings: true,
    viewRevenue: true,
  },
};

import { HcInsightsTab } from "./hc-insights-tab";

describe("HcInsightsTab", () => {
  it("requests a common period, filters at the server, and offers an article from the exact term", async () => {
    const api = mockApi();
    const onDraft = vi.fn();
    const term = {
      term: "How to reset?",
      normalizedQuery: "how to reset?",
      searches: 7,
      zeroResultSearches: 2,
      lastSearchedAt: "2026-12-01T09:00:00Z",
    };
    const reply = () => {
      api.reply(getHelpCenterSearchInsightsFixture.ok());
      api.reply(
        listHelpCenterSearchTermsFixture.ok({ terms: [term], days: 7 }),
      );
      api.reply(listHelpCenterArticlePerformanceFixture.ok());
    };
    reply();
    api.reply(listHelpCenterSearchSynonymsFixture.ok());
    reply();
    api.reply(listHelpCenterSearchTermsFixture.ok({ terms: [term], days: 7 }));
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <HcInsightsTab workspaceId="workspace_test_1" onDraft={onDraft} />
      </TeamRuntimeProvider>,
    );
    await view.findByText(term.term);
    fireEvent.click(view.getByText("7 days"));
    await waitFor(() =>
      expect(api.calls("listQuillsHelpCenterArticlePerformance")).toHaveLength(
        2,
      ),
    );
    for (const op of [
      "getQuillsHelpCenterSearchInsights",
      "listQuillsHelpCenterArticlePerformance",
      "listQuillsHelpCenterSearchTerms",
    ]) {
      expect(new URL(api.calls(op)[1]!.url).searchParams.get("days")).toBe("7");
    }
    await view.findByText(term.term);
    fireEvent.click(
      view.getByRole("checkbox", { name: "Only searches with no results" }),
    );
    await waitFor(() =>
      expect(api.calls("listQuillsHelpCenterSearchTerms")).toHaveLength(3),
    );
    expect(
      new URL(
        api.calls("listQuillsHelpCenterSearchTerms")[2]!.url,
      ).searchParams.get("noResults"),
    ).toBe("true");
    fireEvent.click(
      await view.findByRole("button", { name: "Create article" }),
    );
    expect(onDraft).toHaveBeenCalledWith(term.term);
  });

  it("loads search insights, top terms, article analytics, and synonyms", async () => {
    const api = mockApi();
    api.reply(getHelpCenterSearchInsightsFixture.ok());
    api.reply(listHelpCenterSearchTermsFixture.ok());
    api.reply(listHelpCenterArticlePerformanceFixture.ok());
    api.reply(listHelpCenterSearchSynonymsFixture.ok());
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <HcInsightsTab workspaceId="workspace_test_1" />
      </TeamRuntimeProvider>,
    );
    expect(await view.findByText(/Total searches/i)).toBeInTheDocument();
  });
});
