// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { and, eq, gt, isNotNull, isNull, like, lte, sql } from "drizzle-orm";
import { z } from "../../openapi";
import {
  channelAccounts,
  emailSendingDomains,
} from "../../database/quills/schema/channel-accounts";
import { helpCenterArticles } from "../../database/quills/schema/kb";
import { kvStore } from "../../database/quills/schema/kv";
import { teams } from "../../database/quills/schema/teams";
import { visitorStatsDaily } from "../../database/quills/schema/visitor-analytics";
import type { Database } from "../framework/define-route";

export const setupReadinessSchema = z
  .object({
    inboundEmailConnected: z.boolean().openapi({
      description:
        "Whether the workspace's default team has an active inbound email route.",
      example: false,
    }),
    sendingDomainVerified: z.boolean().openapi({
      description:
        "Whether the workspace has at least one verified custom email sending domain.",
      example: false,
    }),
    widgetInstalled: z.boolean().openapi({
      description:
        "Whether the widget has recorded a first visitor identify, session, or page view.",
      example: false,
    }),
    firstArticlePublished: z.boolean().openapi({
      description:
        "Whether the workspace has at least one live published help-center article.",
      example: false,
    }),
  })
  .openapi({
    description:
      "Derived support-desk setup readiness flags from live workspace configuration.",
  });

export type SetupReadiness = z.infer<typeof setupReadinessSchema>;

async function hasInboundEmailRoute(db: Database): Promise<boolean> {
  const [team] = await db
    .select({ id: teams.id })
    .from(teams)
    .where(and(eq(teams.isDefault, true), isNull(teams.deletedAt)))
    .limit(1);
  if (!team) return false;
  const [route] = await db
    .select({ id: channelAccounts.id })
    .from(channelAccounts)
    .where(
      and(
        eq(channelAccounts.owningTeamId, team.id),
        eq(channelAccounts.channel, "email"),
        eq(channelAccounts.role, "inbound"),
        isNull(channelAccounts.deletedAt),
      ),
    )
    .limit(1);
  return Boolean(route);
}

async function hasVerifiedSendingDomain(db: Database): Promise<boolean> {
  const [domain] = await db
    .select({ id: emailSendingDomains.id })
    .from(emailSendingDomains)
    .where(eq(emailSendingDomains.status, "verified"))
    .limit(1);
  return Boolean(domain);
}

async function hasWidgetActivity(
  db: Database,
  firstSeenAt: Date | null,
): Promise<boolean> {
  if (firstSeenAt) return true;
  const [stat] = await db
    .select({ date: visitorStatsDaily.date })
    .from(visitorStatsDaily)
    .where(
      and(
        eq(visitorStatsDaily.surface, "widget"),
        gt(visitorStatsDaily.pageviews, 0),
      ),
    )
    .limit(1);
  if (stat) return true;
  // Filter on (workspace_id, workspace_key) PK prefix, then collation-safe LIKE for widget sessions.
  const [session] = await db
    .select({ key: kvStore.key })
    .from(kvStore)
    .where(
      and(eq(kvStore.workspaceKey, "_"), like(kvStore.key, "widget:session:%")),
    )
    .limit(1);
  return Boolean(session);
}

async function hasPublishedArticle(db: Database): Promise<boolean> {
  const [article] = await db
    .select({ id: helpCenterArticles.id })
    .from(helpCenterArticles)
    .where(
      and(
        isNull(helpCenterArticles.deletedAt),
        isNotNull(helpCenterArticles.publishedAt),
        lte(helpCenterArticles.publishedAt, sql`now()`),
      ),
    )
    .limit(1);
  return Boolean(article);
}

/**
 * Derives the four support-desk setup checklist booleans from live workspace tables
 * inside the caller's RLS-scoped transaction without exposing admin settings details.
 */
export async function readSetupReadiness(
  db: Database,
  widgetInstalledFirstSeenAt: Date | null,
): Promise<SetupReadiness> {
  const inboundEmailConnected = await hasInboundEmailRoute(db);
  const sendingDomainVerified = await hasVerifiedSendingDomain(db);
  const widgetInstalled = await hasWidgetActivity(
    db,
    widgetInstalledFirstSeenAt,
  );
  const firstArticlePublished = await hasPublishedArticle(db);
  return {
    inboundEmailConnected,
    sendingDomainVerified,
    widgetInstalled,
    firstArticlePublished,
  };
}
