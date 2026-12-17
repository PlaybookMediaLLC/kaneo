import { fireEvent, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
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
  votesLast7d: 9,
  comments: 2,
  ownerName: null,
  updatedAt: "2026-11-01T00:00:00.000Z",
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
  beforeEach(() => localStorage.clear());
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
        api.reply({
          notifications: [],
          total: 0,
          hasMore: false,
          unreadCount: 0,
        });
      },
    },
  });

  describe("behavior", () => {
    it.each([false, true])(
      "only offers editors the creator can use (update %s)",
      async (update) => {
        const api = mockApi();
        api.reply(fetchAdminOverviewFixture.ok());
        api.reply(listBoardsFixture.ok());
        api.reply(getTeamCountsFixture.ok());
        api.reply(getSetupStateFixture.ok());
        api.reply({
          notifications: [],
          total: 0,
          hasMore: false,
          unreadCount: 0,
        });
        const view = renderPage(TeamHomePage, meta, {
          permissions: { create: true, update },
        });
        fireEvent.click(await view.findByRole("button", { name: "Create" }));
        const menu = within(await view.findByRole("menu"));
        expect(menu.getByText("New request")).toBeInTheDocument();
        for (const name of ["New article", "New entry"])
          expect(Boolean(menu.queryByText(name))).toBe(update);
      },
    );

    it("shows what waits for the team, links each post to its page and each board to its requests across all statuses", async () => {
      const api = mockApi();
      api.reply(
        fetchAdminOverviewFixture.ok({
          feedback: {
            reviewStatusId: "status_1",
            reviewLast7d: 8,
            oldestUnannouncedUpdate: null,
            reviewCount: 12,
            completeCount: 1,
            review: [{ ...post, id: "post_test_1", title: "Dark mode" }],
            announce: [{ ...post, id: "post_test_2", title: "CSV export" }],
          },
          momentum: [
            {
              postId: "post_test_3",
              title: "Slack alerts",
              votesLast7d: 5,
              votesPrevious7d: 2,
            },
          ],
        }),
      );
      api.reply(listBoardsFixture.ok({ items: [board] }));
      api.reply(
        getTeamCountsFixture.ok({ pendingSignals: 4, pendingDuplicates: 2 }),
      );
      api.reply(getSetupStateFixture.ok());
      api.reply({ items: [{ id: board.id }] });
      api.reply({
        notifications: [],
        total: 0,
        hasMore: false,
        unreadCount: 0,
      });
      const view = renderPage(TeamHomePage, meta);
      expect(
        await view.findByRole("heading", { name: "New feedback" }),
      ).toBeInTheDocument();
      expect(view.getByRole("link", { name: /^Dark mode/ })).toHaveAttribute(
        "href",
        "/feedback/workspace_test_1/posts/post_test_1",
      );
      expect(
        view.getByRole("heading", {
          name: "Ready to announce",
        }),
      ).toBeInTheDocument();
      expect(view.getByText("CSV export")).toBeInTheDocument();
      expect(view.getByRole("link", { name: /^Slack alerts/ })).toHaveAttribute(
        "href",
        "/feedback/workspace_test_1/posts/post_test_3",
      );
      expect(view.getByText("5 votes")).toBeInTheDocument();
      expect(
        view.getByRole("link", { name: /12 new requests need review/ }),
      ).toBeVisible();
      expect(
        view.getByRole("button", {
          name: /1 shipped change is ready to share/,
        }),
      ).toBeVisible();
      expect(view.getByRole("link", { name: /^Ideas/ })).toHaveAttribute(
        "href",
        "/feedback/workspace_test_1/posts?board=board_test_1&status=all",
      );
      expect(
        await view.findByRole("link", { name: "Open Ideas in portal" }),
      ).toHaveAttribute("href", "/portal/workspace_test_1/boards/board_test_1");
      expect(view.getByText("3 posts")).toBeInTheDocument();
      expect(view.queryByRole("navigation", { name: "Views" })).toBeNull();
      const more = await view.findByRole("button", { name: /Show \d+ more/ });
      expect(more).toHaveAttribute("aria-expanded", "false");
      expect(
        view.queryByRole("link", { name: /Review in Autopilot/ }),
      ).toBeNull();
      fireEvent.click(more);
      expect(more).toHaveAttribute("aria-expanded", "true");
      expect(
        await view.findByRole("link", { name: /Review in Autopilot/ }),
      ).toHaveAttribute("href", "/feedback/workspace_test_1/autopilot");
      expect(view.getByRole("link", { name: /Start triage/ })).toHaveAttribute(
        "href",
        "/feedback/workspace_test_1/posts?statusId=status_1",
      );
      fireEvent.click(view.getByRole("button", { name: "Show less" }));
      expect(
        view.queryByRole("link", { name: /Review in Autopilot/ }),
      ).toBeNull();
      expect(view.getByRole("cell", { name: "9" })).toBeVisible();
      expect(view.getByText("+3")).toBeVisible();
      expect(view.getByRole("button", { name: "Search" })).toBeVisible();
      expect(view.getByRole("button", { name: "Customize" })).toBeVisible();
      const boards = new URL(api.calls("listQuillsBoards")[0].url);
      expect(boards.searchParams.get("counts")).toBe("true");
    });

    it("opens the draft picker on HTTP and reuses its key after a failed save", async () => {
      const api = mockApi();
      const listing = fetchAdminOverviewFixture.ok();
      const data = {
        ...listing,
        feedback: {
          ...listing.feedback,
          completeCount: 1,
          announce: [{ ...post, id: "post_11", title: "CSV export" }],
        },
      };
      api.reply(data);
      api.reply(listBoardsFixture.ok());
      api.reply(getTeamCountsFixture.ok());
      api.reply(getSetupStateFixture.ok());
      api.reply({
        notifications: [],
        total: 0,
        unreadCount: 0,
        hasMore: false,
      });
      const view = renderPage(TeamHomePage, meta);
      const button = await view.findByRole("button", {
        name: /Unannounced changes/,
      });
      api.reply(data);
      const descriptor = Object.getOwnPropertyDescriptor(crypto, "randomUUID");
      Object.defineProperty(crypto, "randomUUID", {
        value: undefined,
        configurable: true,
      });
      try {
        fireEvent.click(button);
        const box = await view.findByRole("checkbox", { name: "CSV export" });
        fireEvent.click(box);
        const save = await view.findByRole("button", {
          name: "Save draft (1)",
        });
        for (let i = 0; i < 2; i++) {
          api.fail();
          fireEvent.click(save);
          await vi.waitFor(() =>
            expect(api.calls().filter((r) => r.method === "POST")).toHaveLength(
              i + 1,
            ),
          );
          await vi.waitFor(() => expect(save).toBeEnabled());
        }
        const payloads = await Promise.all(
          api
            .calls()
            .filter((r) => r.method === "POST")
            .map((r) => r.json()),
        );
        expect(payloads[0]).toMatchObject({
          idempotencyKey: expect.stringMatching(/^[a-f0-9]{32}$/),
          linkedPostIds: ["post_11"],
          publishState: { type: "draft" },
        });
        expect(payloads[1]).toEqual(payloads[0]);
      } finally {
        if (descriptor) Object.defineProperty(crypto, "randomUUID", descriptor);
        else Reflect.deleteProperty(crypto, "randomUUID");
      }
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
      api.reply({
        notifications: [],
        total: 0,
        hasMore: false,
        unreadCount: 0,
      });
      const view = renderPage(TeamHomePage, meta);
      expect(
        await view.findByRole("heading", { name: "New feedback" }),
      ).toBeInTheDocument();
      expect(
        view.getByText("All new requests have been reviewed."),
      ).toBeVisible();
      expect(
        view.getByText("No customers are waiting for a reply."),
      ).toBeVisible();
      expect(
        view.getByText("All shipped requests have a changelog entry."),
      ).toBeVisible();
      expect(view.getByText(/Requests will appear/)).toBeVisible();
      // A refused count request leaves the counts out, not the page.
      expect(
        view.queryByRole("link", { name: /Review in Autopilot/ }),
      ).toBeNull();
      expect(view.getByText(/Some workspace details/)).toBeVisible();
      expect(view.queryByText(/All caught up/)).toBeNull();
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
      api.reply({
        notifications: [],
        total: 0,
        hasMore: false,
        unreadCount: 0,
      });
      const view = renderPage(TeamHomePage, meta);
      const card = (
        await view.findByRole("heading", { name: "Set up your support desk" })
      ).closest("section")!;
      expect(within(card).getByText("50%")).toBeVisible();
      fireEvent.click(within(card).getByText("View all steps"));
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
      api.reply({
        notifications: [],
        total: 0,
        hasMore: false,
        unreadCount: 0,
      });
      const view = renderPage(TeamHomePage, meta);
      expect(
        await view.findByRole("heading", { name: "New feedback" }),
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
      api.reply({
        notifications: [],
        total: 0,
        hasMore: false,
        unreadCount: 0,
      });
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
      expect(within(card).getByText("25%")).toBeVisible();
      fireEvent.click(within(card).getByText("View all steps"));
      expect(within(card).getByText("Connect inbound email")).toBeVisible();
      expect(within(card).queryAllByRole("link")).toHaveLength(0);
    });
  });
});
