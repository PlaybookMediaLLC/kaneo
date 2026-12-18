import { listSettingsFixture } from "../../api/team/list-settings.fixture";
import { getCsatReportFixture } from "../../api/team/get-csat-report.fixture";
import { listCsatResponsesFixture } from "../../api/team/list-csat-responses.fixture";
import { fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { getFeedbackInsightsFixture } from "../../api/team/get-feedback-insights.fixture";
import { press } from "../../test/actions";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { TeamInsightsPage } from "./team-insights-page";

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

describe("TeamInsightsPage", () => {
  describePageContract(meta, TeamInsightsPage, {
    loading: {
      prepare: () => {
        const api = mockApi();
        api.defer(() => undefined);
        api.defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        const api = mockApi();
        api.fail();
        api.reply(listSettingsFixture.ok());
      },
    },
    ready: {
      prepare: () => {
        const api = mockApi();
        api.reply(getFeedbackInsightsFixture.ok());
        api.reply(listSettingsFixture.ok());
      },
    },
  });

  describe("behavior", () => {
    it("opens support only when enabled, without requesting settings for a viewer", async () => {
      const api = mockApi();
      api.reply(getFeedbackInsightsFixture.ok());
      api.reply(
        listSettingsFixture.ok({
          modules: { ...listSettingsFixture.ok().modules, supportInbox: true },
        }),
      );
      api.reply({});
      api.reply(getCsatReportFixture.ok());
      api.reply(listCsatResponsesFixture.ok());
      const view = renderPage(TeamInsightsPage, meta, {
        permissions: { manageSettings: false },
      });
      fireEvent.click(await view.findByRole("button", { name: "Support" }));
      await view.findByText(/No ratings in this period/);
      const search = new URL(api.calls("getQuillsCsatReport")[0]!.url)
        .searchParams;
      expect(search.get("from")).toBe(daysAgo(29) + "T00:00:00.000Z");
      expect(search.get("to")).toBe(daysAgo(-1) + "T00:00:00.000Z");
      expect(api.calls("getQuillsCsatSettings")).toHaveLength(0);
      fireEvent.click(view.getByRole("button", { name: "Feedback" }));
      await view.findByText("No feedback in this range");
    });
    it("shows the topics, the sentiment, the weekly trend and the top posts", async () => {
      const api = mockApi();
      api.reply(
        getFeedbackInsightsFixture.ok({
          tags: [
            { id: "tag_test_1", name: "Billing", color: "", count: 3 },
            { id: "tag_test_2", name: "Exports", color: "", count: 1 },
          ],
          sentiment: { positive: 2, neutral: 1, negative: 1 },
          weeks: [{ week: "2026-11-09", posts: 4, votes: 6 }],
          topPosts: [
            {
              id: "post_test_1",
              title: "Dark mode",
              boardName: "Ideas",
              newVotes: 5,
            },
          ],
        }),
      );
      api.reply(listSettingsFixture.ok());
      const view = renderPage(TeamInsightsPage, meta);
      expect(
        await view.findByRole("meter", { name: "Billing" }),
      ).toHaveAttribute("aria-valuenow", "3");
      expect(view.getByRole("meter", { name: "Billing" })).toHaveAttribute(
        "aria-valuemax",
        "3",
      );
      expect(view.getByRole("meter", { name: "Negative" })).toHaveAttribute(
        "aria-valuemax",
        "4",
      );
      expect(view.getByRole("row", { name: "Nov 9 4 6" })).toBeInTheDocument();
      expect(view.getByRole("link", { name: /Dark mode/ })).toHaveAttribute(
        "href",
        "/feedback/workspace_test_1/posts/post_test_1",
      );
      expect(view.getByText("Ideas · +5 votes")).toBeInTheDocument();
      expect(
        view.getByText("Oct 15, 2026 to Nov 13, 2026 (UTC)"),
      ).toBeInTheDocument();
    });

    it("asks for the last 30 days, then for the chosen range", async () => {
      const api = mockApi();
      api.reply(getFeedbackInsightsFixture.ok());
      api.reply(listSettingsFixture.ok());
      api.reply(
        getFeedbackInsightsFixture.ok({
          weeks: [{ week: "2026-11-09", posts: 1, votes: 0 }],
        }),
      );
      const view = renderPage(TeamInsightsPage, meta);
      // No post or vote in the range: the empty state, not empty sections.
      await view.findByText("No feedback in this range");
      expect(
        view.queryByText("No new post has a tag in this range."),
      ).toBeNull();
      expect(view.queryByRole("button", { name: "Support" })).toBeNull();
      expect(api.calls("getQuillsCsatReport")).toHaveLength(0);
      press("Filters");
      expect(
        await view.findByRole("menuitemradio", { name: "Last 30 days" }),
      ).toHaveAttribute("aria-checked", "true");
      expect(view.getByRole("group", { name: "Range" })).toBeInTheDocument();
      fireEvent.click(
        view.getByRole("menuitemradio", { name: "Last 180 days" }),
      );
      await view.findByText("No new post has a tag in this range.");
      const [first, second] = api
        .calls("getQuillsFeedbackInsights")
        .map((request) => new URL(request.url).searchParams.get("from"));
      expect(first).toBe(daysAgo(29));
      expect(second).toBe(daysAgo(179));
      expect(view.getByText("No new post has a sentiment yet.")).toBeVisible();
      expect(view.getByText("No post got a vote in this range.")).toBeVisible();
    });
  });
});
