// Route-module helper: runs inside the caller's Quills transaction.
import { eq, sql } from "drizzle-orm";
import { principal } from "../../database/quills/schema/auth";
import { conversations } from "../../database/quills/schema/conversation";
import type { Database, QuillsActor } from "../framework/define-route";
import {
  listFilters,
  matchesListFilters,
  visibleList,
} from "./conversation-list";
import { resolveAllowedTeamIds } from "./team-scope";

type PinnedView = {
  id: string;
  isPinned: boolean;
  filters: { rules: { field: string; value?: unknown }[] };
};

// Match the inbox list's supported rule subset. Ticket and attribute rules stay stored.
function inboxFilters(view: PinnedView) {
  const query: Record<string, unknown> = {};
  for (const { field, value } of view.filters.rules) {
    if (["product", "team", "tag"].includes(field)) {
      query[field + "Id"] = value;
      continue;
    }
    switch (field) {
      case "status":
      case "priority":
      case "source":
        query[field] = value;
        break;

      case "assignee":
        query.assignee = value === "me" ? "mine" : value;
        break;
      case "waiting":
      case "unread":
        query[`${field}Only`] = "true";
        break;
      case "archived":
        query.view = "archived";
        break;
    }
  }
  return listFilters.safeParse(query);
}

export async function countPinnedViews(
  db: Database,
  actor: QuillsActor,
  workspaceId: string,
  actions: ReadonlySet<string>,
  items: PinnedView[],
) {
  const pins = items.filter((item) => item.isPinned);
  const counts = new Map<string, number>();
  if (!pins.length) return counts;
  const teams = await resolveAllowedTeamIds(db, workspaceId, actor, actions);
  const expressions = pins.map((pin) => {
    const filters = inboxFilters(pin);
    return filters.success
      ? sql`count(*) filter (where ${matchesListFilters(db, actor, filters.data)})::int`
      : sql`0`;
  });
  // One scan of the caller's visible conversations, independent of pin count.
  const [row] = await db
    .select({ counts: sql<number[]>`array[${sql.join(expressions, sql`, `)}]` })
    .from(conversations)
    .innerJoin(principal, eq(principal.id, conversations.visitorPrincipalId))
    .where(visibleList(actor, teams));
  pins.forEach((pin, index) => counts.set(pin.id, row!.counts[index]!));
  return counts;
}
