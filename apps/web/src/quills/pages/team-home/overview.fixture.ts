import type { FetchAdminOverviewResponse } from "../../api/team/fetch-admin-overview";
import { fetchAdminOverviewFixture } from "../../api/team/fetch-admin-overview.fixture";
import { getSetupStateFixture } from "../../api/team/get-setup-state.fixture";
import { getTeamCountsFixture } from "../../api/team/get-team-counts.fixture";
import { listBoardsFixture } from "../../api/team/list-boards.fixture";
import { listNotificationsFixture } from "../../api/team/list-notifications.fixture";
import { mockApi } from "../../test/mock-api";
import { renderPage, type RenderPageOptions } from "../../test/render";
import { meta } from "./meta";
import { TeamHomePage } from "./team-home-page";

const timestamp = "2026-12-16T17:00:00.000Z";
export const now = Date.parse(timestamp);
export const entry = {
  id: "post_1",
  title: "CSV export",
  boardName: "Ideas",
  votesLast7d: 3,
  comments: 2,
  ownerName: null,
  statusName: "Open",
  mine: false,
  at: timestamp,
  updatedAt: timestamp,
};
export const message = {
  id: "conv_1",
  customer: "Jess Lee",
  title: "Team setup",
  preview: "Can I invite a colleague?",
  mine: false,
  assigneeName: null,
  priority: "high",
  waitingSince: entry.at,
};
export const sample = fetchAdminOverviewFixture.ok({
  feedback: {
    ...fetchAdminOverviewFixture.ok().feedback,
    reviewStatusId: "status_1",
    reviewCount: 1,
    review: [entry],
    completeCount: 1,
    announce: [{ ...entry, id: "post_2", title: "Folders" }],
  },
  support: { waitingCount: 1, waiting: [message] },
}) satisfies FetchAdminOverviewResponse;

export function prepareHome(modules = getSetupStateFixture.ok().modules) {
  const api = mockApi();
  api.reply(sample);
  api.reply(listBoardsFixture.ok());
  api.reply(getTeamCountsFixture.ok());
  api.reply(getSetupStateFixture.ok({ modules }));
  api.reply(listNotificationsFixture.ok());
}

export function renderHome(
  options: RenderPageOptions = {},
  modules = getSetupStateFixture.ok().modules,
) {
  prepareHome(modules);
  return renderPage(TeamHomePage, meta, options);
}
