import type { FetchAdminOverviewResponse } from "../../../api/team/fetch-admin-overview";

export const columns = {
  boardName: "team.desk.board",
  votesLast7d: "team.desk.votes",
  statusName: "team.desk.status",
  at: "team.desk.submitted",
  ownerName: "team.desk.owner",
  comments: "team.desk.comments",
  updatedAt: "team.desk.updated",
};
export type Column = keyof typeof columns;
export const keys = Object.keys(columns) as Column[];
export type Feedback = FetchAdminOverviewResponse["feedback"];
