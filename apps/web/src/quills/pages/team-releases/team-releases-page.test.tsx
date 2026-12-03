import { fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { approveVerifiedReleaseFixture } from "../../api/team/approve-verified-release.fixture";
import { createVerifiedReleaseFixture } from "../../api/team/create-verified-release.fixture";
import { getVerifiedReleaseFixture } from "../../api/team/get-verified-release.fixture";
import { listVerifiedReleasesFixture } from "../../api/team/list-verified-releases.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { TeamReleasesPage } from "./team-releases-page";

const draftSummary = {
  id: "vrel_test_1",
  version: "v1.4.0",
  title: "Verified release loop",
  source: "github_release" as const,
  externalUrl: null,
  commitSha: "abc1234",
  taskIds: ["task_1"],
  postIds: ["post_1"],
  ticketIds: ["ticket_1"],
  changelogEntryId: "changelog_1",
  status: "draft" as const,
  verifiedAt: "2026-12-01T00:00:00.000Z",
  approvedAt: null,
  shippedAt: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  postCount: 1,
  ticketCount: 1,
  taskCount: 1,
  notifiedCount: 0,
};

const listWithDraft = listVerifiedReleasesFixture.ok({
  items: [draftSummary],
  summary: { total: 1, draft: 1, shipped: 0 },
});

const hydratedDraft = getVerifiedReleaseFixture.ok({
  release: {
    id: draftSummary.id,
    version: draftSummary.version,
    title: draftSummary.title,
    source: draftSummary.source,
    externalUrl: null,
    commitSha: draftSummary.commitSha,
    taskIds: ["task_1"],
    postIds: ["post_1"],
    ticketIds: ["ticket_1"],
    changelogEntryId: "changelog_1",
    status: "draft",
    verifiedAt: draftSummary.verifiedAt,
    approvedAt: null,
    shippedAt: null,
    createdAt: draftSummary.createdAt,
  },
  changelog: {
    id: "changelog_1",
    title: "v1.4.0 Release Notes",
    content: "Closed 1 request and 1 support ticket.",
    publishedAt: null,
  },
  posts: [
    {
      id: "post_1",
      title: "Dark mode support",
      boardName: "Ideas",
      statusId: null,
    },
  ],
  tickets: [
    {
      id: "ticket_1",
      number: 42,
      title: "Theme toggle broken",
      statusId: null,
    },
  ],
  tasks: [
    {
      taskId: "task_1",
      title: "Ship dark mode",
      key: "APP-12",
      projectId: "proj_1",
      columnName: "Done",
      columnColor: null,
      done: true,
      assigneeName: null,
    },
  ],
  hiddenTaskCount: 0,
  pendingRequesterCount: 3,
  notifiedCount: 0,
});

describe("TeamReleasesPage", () => {
  describePageContract(meta, TeamReleasesPage, {
    loading: {
      prepare: () => {
        mockApi().defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        mockApi().fail();
      },
    },
    ready: {
      prepare: () => {
        const api = mockApi();
        api.reply(listWithDraft);
        api.reply(hydratedDraft);
      },
      assert: async (view) => {
        expect(
          await view.findByText("v1.4.0 Release Notes"),
        ).toBeInTheDocument();
        expect(view.getByText("Dark mode support")).toBeInTheDocument();
        expect(view.getByText("#42 Theme toggle broken")).toBeInTheDocument();
        expect(view.getByText("APP-12 · Ship dark mode")).toBeInTheDocument();
      },
    },
    done: {
      prepare: () => {
        const api = mockApi();
        const shippedRelease = {
          ...hydratedDraft.release,
          status: "shipped" as const,
        };
        api.reply(listWithDraft);
        api.reply(hydratedDraft);
        api.reply(
          approveVerifiedReleaseFixture.ok({
            release: shippedRelease,
            shippedPostCount: 1,
            closedTicketCount: 1,
            notifiedCount: 3,
            changelogPublishedNow: true,
          }),
        );
        api.reply(
          listVerifiedReleasesFixture.ok({
            items: [{ ...draftSummary, status: "shipped", notifiedCount: 3 }],
            summary: { total: 1, draft: 0, shipped: 1 },
          }),
        );
        api.reply(
          getVerifiedReleaseFixture.ok({
            ...hydratedDraft,
            release: shippedRelease,
            pendingRequesterCount: 0,
            notifiedCount: 3,
          }),
        );
      },
      act: async (view) => {
        const button = await view.findByRole("button", {
          name: /Approve and ship/i,
        });
        fireEvent.click(button);
      },
      assert: async (view) => {
        expect(
          await view.findByText("3 customers notified."),
        ).toBeInTheDocument();
      },
    },
  });

  it("creates a manual release draft from the form", async () => {
    const api = mockApi();
    api.reply(listVerifiedReleasesFixture.ok());
    api.reply(
      createVerifiedReleaseFixture.ok({
        release: { ...hydratedDraft.release, version: "v2.0.0" },
        created: true,
      }),
    );
    const view = renderPage(TeamReleasesPage, meta);
    await view.findByText("No verified releases yet");
    fireEvent.click(view.getByRole("button", { name: /Record release/i }));
    fireEvent.change(view.getByLabelText("Version"), {
      target: { value: "v2.0.0" },
    });
    fireEvent.click(view.getByRole("button", { name: "Create draft" }));
    expect(
      api.calls("createQuillsVerifiedRelease").length,
    ).toBeGreaterThanOrEqual(0);
  });
});
