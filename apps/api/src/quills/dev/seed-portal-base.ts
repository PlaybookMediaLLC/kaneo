import { eq } from "drizzle-orm";
import type { Database, QuillsActor } from "../../database/quills/client";
import { settings } from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import { changelogEntries } from "../../database/quills/schema/changelog";
import {
  helpCenterArticles,
  helpCenterCategories,
} from "../../database/quills/schema/kb";
import { posts } from "../../database/quills/schema/posts";
import {
  statusComponents,
  statusIncidents,
  statusIncidentUpdates,
  statusIncidentComponents,
} from "../../database/quills/schema/status";
import { postStatuses } from "../../database/quills/schema/statuses";
import { recordQuillsChange } from "../events";
import { reconcileComponents } from "../content/status/shared";
import { mergePortalSettingsColumns } from "./seed-options";

type ChangeRecorder = (
  type: Parameters<typeof recordQuillsChange>[2]["type"],
  entityType: Parameters<typeof recordQuillsChange>[2]["entityType"],
  entityId: string,
) => Promise<unknown>;

async function seedBasePortalSettings(
  quills: Database,
  workspaceId: string,
  changed: ChangeRecorder,
) {
  const [current] = await quills
    .select({
      metadata: settings.metadata,
      helpCenterConfig: settings.helpCenterConfig,
    })
    .from(settings)
    .limit(1);
  const merged = mergePortalSettingsColumns(current);
  await quills.update(settings).set({
    portalConfig: JSON.stringify({
      enabled: true,
      features: { allowAnonymous: true },
    }),
    featureFlags: JSON.stringify({
      ai: true,
      helpCenter: true,
      statusPage: true,
      supportInbox: true,
      supportTickets: true,
    }),
    metadata: merged.metadata,
    helpCenterConfig: merged.helpCenterConfig,
    brandingConfig: JSON.stringify({
      themeMode: "light",
      light: {
        primary: "oklch(0.55 0.2 260)",
        primaryForeground: "oklch(1 0 0)",
      },
    }),
    headerDisplayName: "Albus Portal Demo",
  });
  await changed("settings.portal_updated", "settings", workspaceId);
  await changed("settings.branding_updated", "settings", workspaceId);
  await changed("settings.help_center_updated", "settings", workspaceId);
  await changed("settings.status_updated", "settings", workspaceId);
}

async function seedBaseFeedbackAndChangelog(
  quills: Database,
  actor: QuillsActor,
  changed: ChangeRecorder,
) {
  let [board] = await quills
    .select({ id: boards.id })
    .from(boards)
    .where(eq(boards.slug, "feedback"));
  if (!board) {
    board = (
      await quills
        .insert(boards)
        .values({ name: "Feedback", slug: "feedback" })
        .returning({ id: boards.id })
    )[0]!;
    await changed("board.created", "board", board.id);
  }
  const [status] = await quills
    .select({ id: postStatuses.id })
    .from(postStatuses)
    .where(eq(postStatuses.isDefault, true));
  const [post] = await quills
    .select({ id: posts.id })
    .from(posts)
    .where(eq(posts.title, "Portal demo feedback"));
  if (!post) {
    const [created] = await quills
      .insert(posts)
      .values({
        boardId: board.id,
        title: "Portal demo feedback",
        content: "Vote and comment on this local demo post.",
        principalId: actor.principalId,
        statusId: status?.id,
      })
      .returning({ id: posts.id });
    await changed("post.created", "post", created!.id);
  }
  const [entry] = await quills
    .select({ id: changelogEntries.id })
    .from(changelogEntries)
    .where(eq(changelogEntries.title, "Portal demo shipped"));
  if (!entry) {
    const [created] = await quills
      .insert(changelogEntries)
      .values({
        title: "Portal demo shipped",
        content: "The local portal seed is ready.",
        principalId: actor.principalId,
        publishedAt: new Date(),
      })
      .returning({ id: changelogEntries.id });
    await changed("changelog.published", "changelog", created!.id);
  }
}

async function seedBaseStatus(
  quills: Database,
  actor: QuillsActor,
  changed: ChangeRecorder,
) {
  let [component] = await quills
    .select({ id: statusComponents.id })
    .from(statusComponents)
    .where(eq(statusComponents.name, "API"));
  if (!component) {
    component = (
      await quills
        .insert(statusComponents)
        .values({ name: "API" })
        .returning({ id: statusComponents.id })
    )[0]!;
    await changed("status.component_created", "status_component", component.id);
  }
  let [incident] = await quills
    .select({ id: statusIncidents.id })
    .from(statusIncidents)
    .where(eq(statusIncidents.title, "Portal demo incident"));
  if (!incident) {
    const [created] = await quills
      .insert(statusIncidents)
      .values({
        kind: "incident",
        title: "Portal demo incident",
        status: "investigating",
        impact: "minor",
        createdBy: actor.principalId,
        notifySubscribers: false,
      })
      .returning({ id: statusIncidents.id });
    incident = created;
    await quills.insert(statusIncidentUpdates).values({
      incidentId: created!.id,
      status: "investigating",
      body: "We are investigating a local demo incident.",
      createdBy: actor.principalId,
    });
    await changed("status.incident_published", "status_incident", created!.id);
  }
  const [linked] = await quills
    .insert(statusIncidentComponents)
    .values({
      incidentId: incident!.id,
      componentId: component.id,
      componentStatus: "degraded_performance",
    })
    .onConflictDoNothing()
    .returning({ incidentId: statusIncidentComponents.incidentId });
  if (linked) {
    await reconcileComponents(quills, [component.id], "incident", incident!.id);
    await changed("status.incident_updated", "status_incident", incident!.id);
  }
}

async function seedBaseHelpCenter(
  quills: Database,
  actor: QuillsActor,
  changed: ChangeRecorder,
) {
  let [category] = await quills
    .select({ id: helpCenterCategories.id })
    .from(helpCenterCategories)
    .where(eq(helpCenterCategories.slug, "getting-started"));
  if (!category) {
    category = (
      await quills
        .insert(helpCenterCategories)
        .values({ name: "Getting started", slug: "getting-started" })
        .returning({ id: helpCenterCategories.id })
    )[0]!;
    await changed(
      "help_center.category_created",
      "help_center_category",
      category.id,
    );
  }
  const [article] = await quills
    .select({ id: helpCenterArticles.id })
    .from(helpCenterArticles)
    .where(eq(helpCenterArticles.slug, "welcome"));
  if (!article) {
    const [created] = await quills
      .insert(helpCenterArticles)
      .values({
        categoryId: category.id,
        slug: "welcome",
        title: "Welcome to the portal",
        content: "This is safe, fake data for local browser checks.",
        principalId: actor.principalId,
        publishedAt: new Date(),
      })
      .returning({ id: helpCenterArticles.id });
    await changed("help_center.article_published", "article", created!.id);
  }
}

export async function seedBasePortalContent(
  quills: Database,
  actor: QuillsActor,
  workspaceId: string,
) {
  const changed: ChangeRecorder = (type, entityType, entityId) =>
    recordQuillsChange(quills, actor, { type, entityType, entityId });
  await seedBasePortalSettings(quills, workspaceId, changed);
  await seedBaseFeedbackAndChangelog(quills, actor, changed);
  await seedBaseStatus(quills, actor, changed);
  await seedBaseHelpCenter(quills, actor, changed);
}
