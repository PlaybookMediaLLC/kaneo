import { createId } from "@kaneo/ids";
import { inArray, isNull } from "drizzle-orm";
import type { Database, QuillsActor } from "../../../database/quills/client";
import { principal, user } from "../../../database/quills/schema/auth";
import {
  statusComponentEvents,
  statusComponentGroups,
  statusComponents,
  statusIncidentComponents,
  statusIncidents,
  statusIncidentTemplates,
  statusIncidentUpdates,
  statusSubscriptions,
} from "../../../database/quills/schema/status";
import {
  STATUS_GROUPS_AND_COMPONENTS,
  STATUS_HISTORY_INCIDENTS,
  STATUS_SUBSCRIBER_SEEDS,
  STATUS_TEMPLATE_SEEDS,
} from "./support-ops-content";

type ComponentId = typeof statusComponents.$inferSelect.id;
type HistSeed = (typeof STATUS_HISTORY_INCIDENTS)[number];
type IncidentBundle = {
  incidents: Array<typeof statusIncidents.$inferInsert>;
  updates: Array<typeof statusIncidentUpdates.$inferInsert>;
  links: Array<typeof statusIncidentComponents.$inferInsert>;
  events: Array<typeof statusComponentEvents.$inferInsert>;
};
const DAY = 86_400_000;
const MIN = 60_000;

async function ensureGroupsAndComponents(db: Database) {
  const existingGroups = await db
    .select({ id: statusComponentGroups.id, name: statusComponentGroups.name })
    .from(statusComponentGroups);
  const groupByName = new Map(existingGroups.map((g) => [g.name, g.id]));
  const missingGroups = STATUS_GROUPS_AND_COMPONENTS.filter(
    (g) => !groupByName.has(g.group),
  );
  if (missingGroups.length) {
    const inserted = await db
      .insert(statusComponentGroups)
      .values(
        missingGroups.map((g, idx) => ({
          name: g.group,
          position: existingGroups.length + idx,
        })),
      )
      .returning({
        id: statusComponentGroups.id,
        name: statusComponentGroups.name,
      });
    for (const row of inserted) groupByName.set(row.name, row.id);
  }

  const existingComps = await db
    .select({ id: statusComponents.id, name: statusComponents.name })
    .from(statusComponents)
    .where(isNull(statusComponents.deletedAt));
  const compByName = new Map(existingComps.map((c) => [c.name, c.id]));
  const missingComps = STATUS_GROUPS_AND_COMPONENTS.flatMap((g, gIdx) =>
    g.components
      .filter((c) => !compByName.has(c.name))
      .map((c, cIdx) => ({
        groupId: groupByName.get(g.group)!,
        name: c.name,
        description: c.description,
        status: c.status,
        position: gIdx * 10 + cIdx + 1,
        showUptime: true,
      })),
  );
  if (missingComps.length) {
    const inserted = await db
      .insert(statusComponents)
      .values(missingComps)
      .returning({ id: statusComponents.id, name: statusComponents.name });
    for (const row of inserted) compByName.set(row.name, row.id);
  }
  return {
    compByName,
    groupsCreated: missingGroups.length,
    componentsCreated: missingComps.length,
  };
}

function appendHistoricalIncident(
  hist: HistSeed,
  actor: QuillsActor,
  compByName: Map<string, ComponentId>,
  now: number,
  bundle: IncidentBundle,
) {
  const id = createId("status_incident");
  const startedAt = new Date(now - hist.daysAgoStart * DAY);
  const resolvedAt = new Date(startedAt.getTime() + hist.durationMins * MIN);
  bundle.incidents.push({
    id,
    kind: "incident",
    title: hist.title,
    status: "resolved",
    impact: hist.impact,
    startedAt,
    resolvedAt,
    backfilled: true,
    notifySubscribers: false,
    notifiedAt: startedAt,
    createdBy: actor.principalId,
    createdAt: startedAt,
    updatedAt: resolvedAt,
  });
  for (const u of hist.updates) {
    bundle.updates.push({
      incidentId: id,
      status: u.status,
      body: u.body,
      createdBy: actor.principalId,
      createdAt: new Date(startedAt.getTime() + u.offsetMins * MIN),
    });
  }
  const compId = compByName.get(hist.componentName);
  if (!compId) return;
  bundle.links.push({
    incidentId: id,
    componentId: compId,
    componentStatus: hist.componentStatus,
  });
  bundle.events.push(
    {
      componentId: compId,
      status: hist.componentStatus,
      source: "incident",
      incidentId: id,
      createdAt: startedAt,
    },
    {
      componentId: compId,
      status: "operational",
      source: "incident",
      incidentId: id,
      createdAt: resolvedAt,
    },
  );
}

function buildHistoricalIncidentRows(
  actor: QuillsActor,
  compByName: Map<string, ComponentId>,
  existingTitles: Set<string>,
  now: number,
): IncidentBundle {
  const bundle: IncidentBundle = {
    incidents: [],
    updates: [],
    links: [],
    events: [...compByName.values()].map((componentId) => ({
      componentId,
      status: "operational" as const,
      source: "manual" as const,
      createdAt: new Date(now - 89 * DAY),
    })),
  };
  for (const hist of STATUS_HISTORY_INCIDENTS) {
    if (!existingTitles.has(hist.title)) {
      appendHistoricalIncident(hist, actor, compByName, now, bundle);
    }
  }
  return bundle;
}

function appendMaintenanceRows(
  actor: QuillsActor,
  compByName: Map<string, ComponentId>,
  existingTitles: Set<string>,
  now: number,
  bundle: IncidentBundle,
) {
  const maintTitle = "PostgreSQL 17 minor upgrade and index maintenance";
  if (existingTitles.has(maintTitle)) return;
  const id = createId("status_incident");
  const start = new Date(now + 3 * DAY);
  const end = new Date(start.getTime() + 120 * MIN);
  bundle.incidents.push({
    id,
    kind: "maintenance",
    title: maintTitle,
    status: "scheduled",
    impact: "maintenance",
    scheduledStartAt: start,
    scheduledEndAt: end,
    startedAt: start,
    notifySubscribers: false,
    notifiedAt: new Date(now),
    createdBy: actor.principalId,
  });
  bundle.updates.push({
    incidentId: id,
    status: "scheduled",
    body: "Scheduled 2-hour maintenance window for PostgreSQL 17 minor patching and zero-downtime index rebuilds.",
    createdBy: actor.principalId,
  });
  const coreId = compByName.get("Core API");
  if (coreId) {
    bundle.links.push({
      incidentId: id,
      componentId: coreId,
      componentStatus: "under_maintenance",
    });
  }
}

async function ensureSubscriberPrincipals(db: Database, now: number) {
  const emails = STATUS_SUBSCRIBER_SEEDS.map((s) => s.email);
  const existingUsers = await db
    .select({ id: user.id, email: user.email })
    .from(user)
    .where(inArray(user.email, emails));
  const userByEmail = new Map(existingUsers.map((u) => [u.email ?? "", u.id]));
  const newUsers = STATUS_SUBSCRIBER_SEEDS.filter(
    (s) => !userByEmail.has(s.email),
  ).map((s) => ({
    id: createId("user"),
    name: s.name,
    email: s.email,
    updatedAt: new Date(now),
  }));
  if (newUsers.length) {
    await db.insert(user).values(newUsers).onConflictDoNothing();
    for (const u of newUsers) userByEmail.set(u.email, u.id);
  }
  const userIds = [...userByEmail.values()];
  const existingPrincipals = userIds.length
    ? await db
        .select({ id: principal.id, userId: principal.userId })
        .from(principal)
        .where(inArray(principal.userId, userIds))
    : [];
  const principalByUser = new Map(
    existingPrincipals.map((p) => [p.userId ?? "", p.id]),
  );
  const newPrincipals = STATUS_SUBSCRIBER_SEEDS.flatMap((s) => {
    const uid = userByEmail.get(s.email);
    if (!uid || principalByUser.has(uid)) return [];
    return [
      {
        id: createId("principal"),
        userId: uid,
        displayName: s.name,
        type: "user",
        role: "user",
        createdAt: new Date(now - 30 * DAY),
      },
    ];
  });
  if (newPrincipals.length) {
    await db.insert(principal).values(newPrincipals);
    for (const p of newPrincipals) principalByUser.set(p.userId, p.id);
  }
  return { userByEmail, principalByUser };
}

async function seedSubscribers(
  db: Database,
  compByName: Map<string, ComponentId>,
) {
  const now = Date.now();
  const { userByEmail, principalByUser } = await ensureSubscriberPrincipals(
    db,
    now,
  );
  const coreIds = ["Core API", "AI Customer Agent"]
    .map((n) => compByName.get(n))
    .filter((id): id is ComponentId => Boolean(id));
  const subRows = STATUS_SUBSCRIBER_SEEDS.flatMap((s, idx) => {
    const uid = userByEmail.get(s.email);
    const pid = uid ? principalByUser.get(uid) : undefined;
    if (!pid) return [];
    return [
      {
        principalId: pid,
        scope: s.scope,
        componentIds: s.scope === "components" ? coreIds : [],
        source: s.source,
        unsubscribedAt: s.unsubscribed ? new Date(now - 3 * DAY) : null,
        createdAt: new Date(now - (idx * 3 + 1) * DAY),
      },
    ];
  });
  if (subRows.length)
    await db.insert(statusSubscriptions).values(subRows).onConflictDoNothing();
  return subRows.length;
}

export async function seedStatusPageDepth(
  db: Database,
  actor: QuillsActor,
): Promise<Record<string, number>> {
  const now = Date.now();
  const { compByName, groupsCreated, componentsCreated } =
    await ensureGroupsAndComponents(db);
  const existingIncidents = await db
    .select({ title: statusIncidents.title })
    .from(statusIncidents);
  const existingTitles = new Set(existingIncidents.map((r) => r.title));
  const bundle = buildHistoricalIncidentRows(
    actor,
    compByName,
    existingTitles,
    now,
  );
  appendMaintenanceRows(actor, compByName, existingTitles, now, bundle);

  if (bundle.incidents.length)
    await db.insert(statusIncidents).values(bundle.incidents);
  if (bundle.updates.length)
    await db.insert(statusIncidentUpdates).values(bundle.updates);
  if (bundle.links.length)
    await db
      .insert(statusIncidentComponents)
      .values(bundle.links)
      .onConflictDoNothing();
  if (bundle.events.length && (await db.$count(statusComponentEvents)) <= 2) {
    await db.insert(statusComponentEvents).values(bundle.events);
  }

  const existingTemplates = await db
    .select({ name: statusIncidentTemplates.name })
    .from(statusIncidentTemplates);
  const existingTplNames = new Set(existingTemplates.map((t) => t.name));
  const newTemplates = STATUS_TEMPLATE_SEEDS.filter(
    (t) => !existingTplNames.has(t.name),
  ).map((t) => ({
    name: t.name,
    title: t.title,
    body: t.body,
    impact: t.impact,
    componentIds: t.componentNames
      .map((name) => compByName.get(name))
      .filter((id): id is ComponentId => Boolean(id)),
  }));
  if (newTemplates.length)
    await db.insert(statusIncidentTemplates).values(newTemplates);

  const statusSubscribers = await seedSubscribers(db, compByName);
  return {
    statusComponentGroups: groupsCreated,
    statusComponents: componentsCreated,
    statusIncidentsAdded: bundle.incidents.length,
    statusTemplates: newTemplates.length,
    statusSubscribers,
  };
}
