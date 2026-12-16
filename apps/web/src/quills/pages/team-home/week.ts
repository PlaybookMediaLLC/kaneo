import { addDays, differenceInCalendarDays, startOfDay } from "date-fns";
import type { FetchAdminOverviewResponse } from "../../api/team/fetch-admin-overview";
import type { SetupModules } from "./parts/setup-checklist";

export type Entry = {
  at: string;
  title: string;
  path: string;
  label: "waitingDay" | "requestDay" | "shippedDay" | "scheduledDay";
};

function recentWork(data: FetchAdminOverviewResponse, modules?: SetupModules) {
  const entries: Entry[] = [];
  if (modules?.supportInbox !== false) {
    for (const row of data.support.waiting) {
      if (row.waitingSince)
        entries.push({
          at: row.waitingSince,
          title: row.title,
          path: "/conversations/" + row.id,
          label: "waitingDay",
        });
    }
  }
  if (modules?.feedback !== false) {
    for (const row of data.feedback.review)
      entries.push({
        at: row.at,
        title: row.title,
        path: "/posts/" + row.id,
        label: "requestDay",
      });
    if (modules?.changelog !== false) {
      for (const row of data.feedback.announce)
        entries.push({
          at: row.at,
          title: row.title,
          path: "/posts/" + row.id,
          label: "shippedDay",
        });
    }
  }
  return entries;
}
export function overviewWeek(
  now: number,
  data: FetchAdminOverviewResponse,
  modules?: SetupModules,
) {
  const today = startOfDay(now);
  const entries = recentWork(data, modules);
  let ahead = 0;
  if (modules?.changelog !== false) {
    for (const row of data.changelog.drafts) {
      if (row.status !== "scheduled" || !row.publishedAt) continue;
      const distance = differenceInCalendarDays(
        new Date(row.publishedAt),
        today,
      );
      if (distance > 3) continue;
      ahead = Math.max(ahead, distance);
      entries.push({
        at: row.publishedAt,
        title: row.title,
        path: "/changelog/" + row.id,
        label: "scheduledDay",
      });
    }
  }
  // Keep the previous six days visible unless a scheduled release needs room.
  const days = Array.from({ length: 7 }, (_, index) => {
    const offset = index - 6 + ahead;
    return {
      date: addDays(today, offset),
      today: offset === 0,
      items: [] as Entry[],
    };
  });
  for (const entry of entries) {
    const index =
      differenceInCalendarDays(new Date(entry.at), today) + 6 - ahead;
    days[index]?.items.push(entry);
  }
  return days;
}
