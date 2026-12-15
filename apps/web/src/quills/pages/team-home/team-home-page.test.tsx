import { within } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { fetchAdminOverviewFixture } from "../../api/team/fetch-admin-overview.fixture";
import { getSetupStateFixture } from "../../api/team/get-setup-state.fixture";
import { getTeamCountsFixture } from "../../api/team/get-team-counts.fixture";
import { listBoardsFixture } from "../../api/team/list-boards.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { handleUnauthorized } from "../../ui/upstream";
import { meta } from "./meta";
import { TeamHomePage } from "./team-home-page";

vi.mock("@/lib/http-error", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  handleUnauthorized: vi.fn(),
}));

const post = {
  boardName: "Ideas",
  statusName: "Open",
  at: "2026-11-01T00:00:00.000Z",
  mine: false,
};
const tier = "authenticated" as const;
const board = {
  id: "board_test_1",
  name: "Ideas",
  slug: "ideas",
  description: null,
  access: {
    view: tier,
    vote: tier,
    comment: tier,
    submit: tier,
    segments: { view: [], vote: [], comment: [], submit: [] },
    moderation: {
      anonPosts: "inherit" as const,
      signedPosts: "inherit" as const,
      comments: "inherit" as const,
    },
  },
  visibleSegmentIds: null,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
  postCount: 3,
};

describe("TeamHomePage", () => {
  describePageContract(meta, TeamHomePage, {
    loading: {
      prepare: () => {
        const api = mockApi();
        for (let i = 0; i < 4; i++) api.defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        const api = mockApi();
        for (let i = 0; i < 4; i++) api.fail();
      },
    },
    ready: {
      prepare: () => {
        const api = mockApi();
        api.reply(fetchAdminOverviewFixture.ok());
        api.reply(listBoardsFixture.ok());
        api.reply(getTeamCountsFixture.ok());
        api.reply(getSetupStateFixture.ok());
      },
    },
  });

  describe("behavior", () => {
    it("shows what waits for the team, links each post to its page and each board to its portal page", async () => {
      const api = mockApi();
      api.reply(
        fetchAdminOverviewFixture.ok({
          feedback: {
            reviewCount: 12,
            completeCount: 1,
            review: [{ ...post, id: "post_test_1", title: "Dark mode" }],
            announce: [{ ...post, id: "post_test_2", title: "CSV export" }],
          },
          momentum: [
            { postId: "post_test_3", title: "Slack alerts", votesLast7d: 5 },
          ],
        }),
      );
      api.reply(listBoardsFixture.ok({ items: [board] }));
      api.reply(getTeamCountsFixture.ok({ pendingSignals: 4 }));
      api.reply(getSetupStateFixture.ok());
      const view = renderPage(TeamHomePage, meta);
      expect(
        await view.findByRole("heading", { name: "12 new ideas to review" }),
      ).toBeInTheDocument();
      expect(view.getByRole("link", { name: /^Dark mode/ })).toHaveAttribute(
        "href",
        "/feedback/workspace_test_1/posts/post_test_1",
      );
      expect(
        view.getByRole("heading", {
          name: "1 shipped idea is not in the changelog",
        }),
      ).toBeInTheDocument();
      expect(view.getByText("CSV export")).toBeInTheDocument();
      expect(view.getByRole("link", { name: /^Slack alerts/ })).toHaveAttribute(
        "href",
        "/feedback/workspace_test_1/posts/post_test_3",
      );
      expect(view.getByText("5 votes")).toBeInTheDocument();
      expect(view.getByRole("link", { name: /^Ideas/ })).toHaveAttribute(
        "href",
        "/portal/workspace_test_1/boards/board_test_1",
      );
      expect(view.getByText("3 posts")).toBeInTheDocument();
      const views = view.getByRole("navigation", { name: "Views" });
      expect(
        await within(views).findByRole("link", { name: "Autopilot 4" }),
      ).toHaveAttribute("href", "/feedback/workspace_test_1/autopilot");
      expect(
        within(views).getByRole("link", { name: "Triage" }),
      ).toHaveAttribute("href", "/feedback/workspace_test_1/triage");
      expect(
        within(views).queryByRole("link", { name: "Overview" }),
      ).toBeNull();
      const boards = new URL(api.calls("listQuillsBoards")[0].url);
      expect(boards.searchParams.get("counts")).toBe("true");
    });

    it("starts the sign-in redirect when the session ends", async () => {
      const api = mockApi();
      for (let i = 0; i < 4; i++) api.reply({ message: "Unauthorized" }, 401);
      const view = renderPage(TeamHomePage, meta);
      await vi.waitFor(() => expect(handleUnauthorized).toHaveBeenCalled());
      expect(view.queryByRole("heading", { name: /to review/ })).toBeNull();
    });

    it("says when nothing waits", async () => {
      const api = mockApi();
      api.reply(fetchAdminOverviewFixture.ok());
      api.reply(listBoardsFixture.ok());
      api.reply(getTeamCountsFixture.problem(403).body, 403);
      api.reply(getSetupStateFixture.problem(403).body, 403);
      const view = renderPage(TeamHomePage, meta);
      expect(
        await view.findByRole("heading", { name: "0 new ideas to review" }),
      ).toBeInTheDocument();
      expect(view.getAllByText("Nothing waits here.")).toHaveLength(4);
      // A refused count request leaves the counts out, not the page.
      expect(view.getByRole("link", { name: "Autopilot" })).toBeVisible();
      expect(view.queryByRole("alert")).toBeNull();
    });

    it("ticks each support setup checklist step from readiness", async () => {
      const api = mockApi();
      api.reply(fetchAdminOverviewFixture.ok());
      api.reply(listBoardsFixture.ok());
      api.reply(getTeamCountsFixture.ok());
      api.reply(
        getSetupStateFixture.ok({
          readiness: {
            inboundEmailConnected: true,
            sendingDomainVerified: false,
            widgetInstalled: true,
            firstArticlePublished: false,
          },
        }),
      );
      const view = renderPage(TeamHomePage, meta);
      const card = (
        await view.findByRole("heading", { name: "Set up your support desk" })
      ).closest("section")!;
      expect(within(card).getByText("2/4")).toBeVisible();
      expect(
        within(card).getByRole("link", { name: /Connect inbound email/ }),
      ).toHaveTextContent("Done");
      expect(
        within(card).getByRole("link", { name: /Verify a sending domain/ }),
      ).toHaveTextContent("Not done");
      expect(
        within(card).getByRole("link", { name: /Install the widget/ }),
      ).toHaveTextContent("Done");
      expect(
        within(card).getByRole("link", {
          name: /Publish your first help article/,
        }),
      ).toHaveTextContent("Not done");
    });

    it("hides the support setup checklist automatically when all four steps are done", async () => {
      const api = mockApi();
      api.reply(fetchAdminOverviewFixture.ok());
      api.reply(listBoardsFixture.ok());
      api.reply(getTeamCountsFixture.ok());
      api.reply(
        getSetupStateFixture.ok({
          readiness: {
            inboundEmailConnected: true,
            sendingDomainVerified: true,
            widgetInstalled: true,
            firstArticlePublished: true,
          },
        }),
      );
      const view = renderPage(TeamHomePage, meta);
      expect(
        await view.findByRole("heading", { name: "0 new ideas to review" }),
      ).toBeInTheDocument();
      expect(
        view.queryByRole("heading", { name: "Set up your support desk" }),
      ).toBeNull();
    });

    it("shows the setup checklist read-only without settings links for a viewer", async () => {
      const api = mockApi();
      api.reply(fetchAdminOverviewFixture.ok());
      api.reply(listBoardsFixture.ok());
      api.reply(getTeamCountsFixture.ok());
      api.reply(
        getSetupStateFixture.ok({
          readiness: {
            inboundEmailConnected: true,
            sendingDomainVerified: false,
            widgetInstalled: false,
            firstArticlePublished: false,
          },
        }),
      );
      const view = renderPage(TeamHomePage, meta, {
        permissions: {
          read: true,
          create: false,
          update: false,
          delete: false,
          manageSettings: false,
        },
      });
      const card = (
        await view.findByRole("heading", { name: "Set up your support desk" })
      ).closest("section")!;
      expect(within(card).getByText("1/4")).toBeVisible();
      expect(within(card).getByText("Connect inbound email")).toBeVisible();
      expect(within(card).queryAllByRole("link")).toHaveLength(0);
    });
  });
});
