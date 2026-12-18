// Route-module helper: the reporting router owns the API declarations.
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { principal } from "../../database/quills/schema/auth";
import {
  conversations as c,
  conversationTagAssignments as links,
  conversationTags as tags,
} from "../../database/quills/schema/conversation";
import { emailLog } from "../../database/quills/schema/email-log";
import { itemShares } from "../../database/quills/schema/item-shares";
import { teams } from "../../database/quills/schema/teams";
import type { Database, QuillsActor } from "../framework/define-route";
import { notSpam } from "./conversation-list";
import { notTestConversation } from "./conversation-model";
import { conversationVisibilitySql } from "./visibility";
import { resolveAllowedTeamIds } from "./team-scope";
import type { CsatFilters, CsatResponseFilters } from "./csat-report-schema";

type Scope = {
  db: Database;
  workspaceId: string;
  actor: QuillsActor;
  actions: ReadonlySet<string>;
  isLimitedCollaborator?: boolean;
  query: CsatFilters;
};

// The rating snapshot is authoritative even if it was unassigned. Only
// unanswered email requests use the current conversation assignment.
function attribution(snapshot: SQL, current: SQL) {
  return or(
    and(isNotNull(c.csatRating), snapshot),
    and(isNull(c.csatRating), current),
  );
}

function assignment({ teamId, agentPrincipalId: agent }: CsatFilters) {
  return and(
    teamId &&
      attribution(
        teamId === "unassigned"
          ? isNull(c.csatTeamId)
          : eq(c.csatTeamId, teamId),
        teamId === "unassigned"
          ? isNull(c.assignedTeamId)
          : eq(c.assignedTeamId, teamId),
      ),
    agent &&
      attribution(
        agent === "unassigned"
          ? isNull(c.csatAgentPrincipalId)
          : eq(c.csatAgentPrincipalId, agent),
        agent === "unassigned"
          ? isNull(c.assignedAgentPrincipalId)
          : eq(c.assignedAgentPrincipalId, agent),
      ),
  );
}

async function visible({
  db,
  workspaceId,
  actor,
  actions,
  isLimitedCollaborator,
  query,
}: Scope) {
  const allowed = await resolveAllowedTeamIds(db, workspaceId, actor, actions);
  // Current team governs access even if another team received the rating.
  const scope = isLimitedCollaborator
    ? exists(
        db
          .select({ id: itemShares.id })
          .from(itemShares)
          .where(
            and(
              eq(itemShares.conversationId, c.id),
              eq(itemShares.kaneoUserId, actor.userId),
            ),
          ),
      )
    : allowed
      ? inArray(c.assignedTeamId, allowed)
      : undefined;
  return and(
    notSpam,
    notTestConversation,
    conversationVisibilitySql(actor.principalId),
    scope,
    assignment(query),
    query.channel ? eq(c.channel, query.channel) : undefined,
    query.tagId
      ? exists(
          db
            .select({ id: links.conversationId })
            .from(links)
            .where(
              and(
                eq(links.conversationId, c.id),
                eq(links.conversationTagId, query.tagId),
              ),
            ),
        )
      : undefined,
  )!;
}

function rated(scope: SQL, query: CsatFilters) {
  return and(
    scope,
    isNotNull(c.csatRating),
    gte(c.csatSubmittedAt, new Date(query.from)),
    lt(c.csatSubmittedAt, new Date(query.to)),
  )!;
}

const metrics = {
  ratings: count(),
  average: sql<number | null>`avg(${c.csatRating})::float8`,
  positiveRate: sql<number | null>`avg((${c.csatRating}>=4)::integer)::float8`,
};

async function summary(
  db: Database,
  scope: SQL,
  where: SQL,
  query: CsatFilters,
) {
  const [scores] = await db
    .select({
      ...metrics,
      negativeRate: sql<
        number | null
      >`avg((${c.csatRating}<=2)::integer)::float8`,
    })
    .from(c)
    .where(where);
  const [cohort] = await db
    .select({
      requested: sql<number>`count(distinct ${c.id})::integer`,
      answered: sql<number>`count(distinct ${c.id}) filter (where ${c.csatRating} is not null)::integer`,
    })
    .from(c)
    .innerJoin(emailLog, eq(emailLog.conversationId, c.id))
    .where(
      and(
        scope,
        eq(emailLog.direction, "outbound"),
        eq(emailLog.emailType, "CsatRequestEmail"),
        eq(emailLog.status, "sent"),
        gte(emailLog.createdAt, new Date(query.from)),
        lt(emailLog.createdAt, new Date(query.to)),
      ),
    );
  const requested = cohort!.requested;
  return {
    ...scores!,
    requested,
    responseRate: requested ? cohort!.answered / requested : null,
  };
}

const agentName = sql<string>`coalesce(${principal.displayName},'Former teammate')`;
const teamName = sql<string>`coalesce(${teams.name},'Former team')`;
function groupName<T extends { id: string | null; name: string }>(row: T) {
  return {
    ...row,
    id: row.id ?? "unassigned",
    name: row.id ? row.name : "Unassigned",
  };
}
async function groups(db: Database, where: SQL) {
  const agents = await db
    .select({ id: c.csatAgentPrincipalId, name: agentName, ...metrics })
    .from(c)
    .leftJoin(principal, eq(c.csatAgentPrincipalId, principal.id))
    .where(where)
    .groupBy(c.csatAgentPrincipalId, principal.displayName)
    .orderBy(desc(count()), c.csatAgentPrincipalId)
    .limit(51);
  const teamRows = await db
    .select({ id: c.csatTeamId, name: teamName, ...metrics })
    .from(c)
    .leftJoin(teams, eq(c.csatTeamId, teams.id))
    .where(where)
    .groupBy(c.csatTeamId, teams.name)
    .orderBy(desc(count()), c.csatTeamId)
    .limit(51);
  const channels = await db
    .select({ id: c.channel, name: c.channel, ...metrics })
    .from(c)
    .where(where)
    .groupBy(c.channel)
    .orderBy(desc(count()), c.channel)
    .limit(51);
  const tagRows = await db
    .select({ id: tags.id, name: tags.name, ...metrics })
    .from(c)
    .innerJoin(links, eq(links.conversationId, c.id))
    .innerJoin(tags, eq(links.conversationTagId, tags.id))
    .where(where)
    .groupBy(tags.id, tags.name)
    .orderBy(desc(count()), tags.id)
    .limit(51);
  return {
    byAgent: agents.slice(0, 50).map(groupName),
    byTeam: teamRows.slice(0, 50).map(groupName),
    byTag: tagRows.slice(0, 50),
    byChannel: channels.slice(0, 50),
    truncated: [agents, teamRows, channels, tagRows].some(
      (rows) => rows.length > 50,
    ),
  };
}

export async function csatReport(input: Scope) {
  const { db, query } = input;
  const scope = await visible(input);
  const where = rated(scope, query);
  const week = sql<string>`to_char(date_trunc('week', ${c.csatSubmittedAt} at time zone 'UTC'),'YYYY-MM-DD')`;
  const weekly = await db
    .select({ week, ...metrics })
    .from(c)
    .where(where)
    .groupBy(week)
    .orderBy(asc(week))
    .limit(59);
  const buckets = await db
    .select({ rating: c.csatRating, count: count() })
    .from(c)
    .where(where)
    .groupBy(c.csatRating)
    .limit(5);
  const distribution = [1, 2, 3, 4, 5].map((rating) => ({
    rating,
    count: buckets.find((row) => row.rating === rating)?.count ?? 0,
  }));
  return {
    summary: await summary(db, scope, where, query),
    weekly,
    distribution,
    ...(await groups(db, where)),
  };
}

function responseFilter(scope: SQL, query: CsatResponseFilters) {
  return and(
    rated(scope, query),
    query.rating ? eq(c.csatRating, Number(query.rating)) : undefined,
    query.withComment === "true"
      ? isNotNull(c.csatComment)
      : query.withComment === "false"
        ? isNull(c.csatComment)
        : undefined,
  )!;
}

export async function csatResponses(
  input: Scope & { query: CsatResponseFilters },
) {
  const { db, query } = input;
  const where = responseFilter(await visible(input), query);
  // Re-read the cursor in the visible result set to keep database timestamp precision.
  const tuple = sql`(${c.csatSubmittedAt}, ${c.id})`;
  const after = query.cursor
    ? sql`${tuple} < (select ${c.csatSubmittedAt},${c.id} from ${c} where ${and(where, eq(c.id, query.cursor))})`
    : undefined;
  const visitor = db
    .select({ id: principal.id, displayName: principal.displayName })
    .from(principal)
    .as("visitor");
  const rows = await db
    .select({
      conversationId: c.id,
      rating: c.csatRating,
      comment: c.csatComment,
      submittedAt: c.csatSubmittedAt,
      channel: c.channel,
      subject: c.subject,
      visitorName: visitor.displayName,
      agentId: c.csatAgentPrincipalId,
      agentName,
      teamId: c.csatTeamId,
      teamName,
    })
    .from(c)
    .leftJoin(visitor, eq(visitor.id, c.visitorPrincipalId))
    .leftJoin(principal, eq(principal.id, c.csatAgentPrincipalId))
    .leftJoin(teams, eq(teams.id, c.csatTeamId))
    .where(and(where, after))
    .orderBy(desc(c.csatSubmittedAt), desc(c.id))
    .limit(query.limit + 1);
  const items = rows
    .slice(0, query.limit)
    .map(({ agentId, agentName, teamId, teamName, ...row }) => ({
      ...row,
      rating: row.rating!,
      submittedAt: row.submittedAt!,
      agent: agentId ? { id: agentId, name: agentName } : null,
      team: teamId ? { id: teamId, name: teamName } : null,
    }));
  return {
    items,
    nextCursor: rows.length > query.limit ? items.at(-1)!.conversationId : null,
  };
}
