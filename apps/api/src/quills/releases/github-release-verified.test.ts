import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import * as kaneo from "../../database/schema";
import * as relations from "../../database/relations";
import { withQuillsSystemWorkspace } from "../../database/quills/client";
import { runQuillsMigrations } from "../../database/quills/migrate";
import { events } from "../../database/quills/schema/events";
import { principal, user } from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import {
  changelogEntries,
  changelogEntryPosts,
} from "../../database/quills/schema/changelog";
import { postTasks } from "../../database/quills/schema/platform-links";
import { posts } from "../../database/quills/schema/posts";
import { verifiedReleases } from "../../database/quills/schema/releases";
import { postStatuses } from "../../database/quills/schema/statuses";
import { seedSystemData } from "../../database/quills/seed-system";
import { registerQuillsWaker } from "../jobs/wake-hook";
import {
  handleDeploymentStatus,
  handleReleasePublished,
  handleTagPush,
} from "../../plugins/github/webhooks/release-verified";

let pool: Pool;
const fullSchema = { ...kaneo, ...relations };
vi.mock("../../database/index", () => ({
  getDatabasePool: () => pool,
  get schema() {
    return fullSchema;
  },
  default: new Proxy(
    {},
    {
      get(_target, property) {
        const db = drizzle(pool, { schema: fullSchema });
        const value = Reflect.get(db, property);
        return typeof value === "function" ? value.bind(db) : value;
      },
    },
  ),
}));

const url = process.env.QUILLS_TEST_DATABASE_URL;

describe.skipIf(!url)(
  "GitHub verified release webhooks (real PostgreSQL)",
  () => {
    const suffix = `${Date.now()}`;
    const wsActive = `ws-gh-rel-active-${suffix}`;
    const wsArchived = `ws-gh-rel-archived-${suffix}`;
    const repoOwner = `acme-${suffix}`;
    const repoName = `widget-${suffix}`;
    const repositoryId = Number(suffix.slice(-7));
    const installationId = Number(suffix.slice(-6)) + 1000;
    const repoRef = {
      repository: {
        id: repositoryId,
        owner: { login: repoOwner },
        name: repoName,
      },
      installation: { id: installationId },
    };
    const projectId = `proj-gh-rel-${suffix}`;
    const archivedProjectId = `proj-gh-rel-arch-${suffix}`;
    const integrationId = `int-gh-rel-${suffix}`;
    const archivedIntegrationId = `int-gh-rel-arch-${suffix}`;
    const task1 = `task-gh-1-${suffix}`;
    const task2 = `task-gh-2-${suffix}`;
    const sha1 = "1".repeat(40);
    const sha2 = "2".repeat(40);
    const sha3 = "3".repeat(40);

    beforeAll(async () => {
      pool = new Pool({ connectionString: url, max: 6 });
      await runQuillsMigrations(
        url!,
        new URL("../../../drizzle/quills", import.meta.url).pathname,
      );
      const rootDb = drizzle(pool, { schema: kaneo });
      await rootDb.insert(kaneo.workspaceTable).values([
        {
          id: wsActive,
          name: "GH Active",
          slug: wsActive,
          createdAt: new Date(),
        },
        {
          id: wsArchived,
          name: "GH Archived",
          slug: wsArchived,
          archivedAt: new Date(),
          createdAt: new Date(),
        },
      ]);
      await rootDb.insert(kaneo.projectTable).values([
        {
          id: projectId,
          workspaceId: wsActive,
          name: "Active Repo",
          slug: "active-repo",
          createdAt: new Date(),
        },
        {
          id: archivedProjectId,
          workspaceId: wsArchived,
          name: "Archived Repo",
          slug: "archived-repo",
          createdAt: new Date(),
        },
      ]);
      const bindingConfig = JSON.stringify({
        repositoryOwner: repoOwner,
        repositoryName: repoName,
        repositoryId,
        installationId,
        verifiedGithubAccountId: "99999",
        verifiedByUserId: `verifier-${suffix}`,
      });
      await rootDb.insert(kaneo.integrationTable).values([
        {
          id: integrationId,
          projectId,
          type: "github",
          config: bindingConfig,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: archivedIntegrationId,
          projectId: archivedProjectId,
          type: "github",
          config: bindingConfig,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);
      await rootDb.insert(kaneo.taskTable).values([
        {
          id: task1,
          projectId,
          number: 1,
          title: "Fix billing export",
          status: "done",
          priority: "high",
          createdAt: new Date(),
        },
        {
          id: task2,
          projectId,
          number: 2,
          title: "Add SSO metadata refresh",
          status: "done",
          priority: "medium",
          createdAt: new Date(),
        },
      ]);

      await withQuillsSystemWorkspace(wsActive, async (tx) => {
        await seedSystemData(tx);
        const [custUser] = await tx
          .insert(user)
          .values({
            name: "GH Customer",
            email: `gh-cust-${suffix}@example.com`,
          })
          .returning({ id: user.id });
        const [custP] = await tx
          .insert(principal)
          .values({
            userId: custUser!.id,
            type: "user",
            role: "user",
            displayName: "GH Customer",
            createdAt: new Date(),
          })
          .returning({ id: principal.id });
        const [board] = await tx
          .insert(boards)
          .values({ name: "Features", slug: "features" })
          .returning({ id: boards.id });
        const [openStatus] = await tx
          .select({ id: postStatuses.id })
          .from(postStatuses)
          .where(eq(postStatuses.slug, "open"))
          .limit(1);
        const [p1, p2] = await tx
          .insert(posts)
          .values([
            {
              boardId: board!.id,
              statusId: openStatus!.id,
              principalId: custP!.id,
              title: "Billing export fix",
              content: "Need clean CSV export",
            },
            {
              boardId: board!.id,
              statusId: openStatus!.id,
              principalId: custP!.id,
              title: "SSO metadata refresh",
              content: "Refresh IdP cert automatically",
            },
          ])
          .returning({ id: posts.id });
        await tx.insert(postTasks).values([
          { postId: p1!.id, taskId: task1 },
          { postId: p2!.id, taskId: task2 },
        ]);
      });
    }, 120_000);

    afterAll(async () => {
      registerQuillsWaker(null);
      if (pool) {
        await pool.query("DELETE FROM public.workspace WHERE id IN ($1, $2)", [
          wsActive,
          wsArchived,
        ]);
        await pool.end();
      }
    });

    it("deduplicates by exact shipped_refs across releases, re-includes reopened task 2nd PR, upgrades concurrent tag+release without orphan changelogs, and emits outbox + wakeup", async () => {
      const rootDb = drizzle(pool, { schema: kaneo });
      const woken: string[] = [];
      registerQuillsWaker((wsId) => woken.push(wsId));

      // PR #1 merged for task1
      await rootDb.insert(kaneo.externalLinkTable).values({
        id: `ext-pr-1-${suffix}`,
        taskId: task1,
        integrationId,
        resourceType: "pull_request",
        externalId: "101",
        url: "https://github.com/acme/widget/pull/101",
        title: "PR 101",
        metadata: JSON.stringify({ merged: true, mergeCommitSha: sha1 }),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Production deployment_status matches exact mergeCommitSha and does not steal from release.published.
      await handleDeploymentStatus({
        ...repoRef,
        deployment_status: {
          state: "success",
          environment: "production",
          target_url: "https://deploy.example.com/1",
        },
        deployment: { sha: sha1, ref: "main", environment: "production" },
      });

      // Concurrent push (tag) + release.published for v1.0.0: zero 23505 errors, zero orphan changelogs.
      await Promise.all([
        handleTagPush({
          ...repoRef,
          ref: "refs/tags/v1.0.0",
          after: sha1,
          compare: "https://github.com/acme/widget/compare/v0.9.0...v1.0.0",
        }),
        handleReleasePublished({
          ...repoRef,
          action: "published",
          release: {
            tag_name: "v1.0.0",
            name: "Autumn Billing Release",
            body: "## Highlights\n- Fixed billing CSV exports.",
            html_url: "https://github.com/acme/widget/releases/tag/v1.0.0",
            target_commitish: "main",
          },
        }),
      ]);

      // If release.published won first, firing tag push again is a no-op; if tag won first, release upgraded it.
      // Run release.published once more to confirm idempotent upgrade if tag finished second.
      await handleReleasePublished({
        ...repoRef,
        action: "published",
        release: {
          tag_name: "v1.0.0",
          name: "Autumn Billing Release",
          body: "## Highlights\n- Fixed billing CSV exports.",
          html_url: "https://github.com/acme/widget/releases/tag/v1.0.0",
          target_commitish: "main",
        },
      });

      await withQuillsSystemWorkspace(wsActive, async (tx) => {
        const allReleases = await tx.select().from(verifiedReleases);
        const v1 = allReleases.find((r) => r.version === "v1.0.0");
        expect(v1).toBeDefined();
        expect(v1!.source).toBe("github_release");
        expect(v1!.title).toBe("Autumn Billing Release");
        expect(v1!.externalUrl).toBe(
          "https://github.com/acme/widget/releases/tag/v1.0.0",
        );
        // Never stores branch name "main" as commitSha.
        expect(v1!.commitSha).not.toBe("main");
        expect(v1!.taskIds).toEqual([task1]);
        expect(v1!.shippedRefs).toEqual([`ext-pr-1-${suffix}`]);

        // Exactly one changelog entry per verified release (zero orphans).
        const entries = await tx.select().from(changelogEntries);
        expect(entries).toHaveLength(allReleases.length);
        const v1Entry = entries.find((e) => e.id === v1!.changelogEntryId);
        expect(v1Entry?.content).toContain("Fixed billing CSV exports.");

        // Outbox recorded release.verified with system actor.
        const relEvents = await tx
          .select()
          .from(events)
          .where(eq(events.type, "release.verified"));
        expect(relEvents.some((e) => e.entityId === v1!.id)).toBe(true);
      });
      expect(woken).toContain(wsActive);

      // Now task1 is reopened with a 2nd merged PR (new external_link.id) + task2 gets PR #2.
      await rootDb.insert(kaneo.externalLinkTable).values([
        {
          id: `ext-pr-1b-${suffix}`,
          taskId: task1,
          integrationId,
          resourceType: "pull_request",
          externalId: "102",
          url: "https://github.com/acme/widget/pull/102",
          title: "PR 102 (follow-up fix on task1)",
          metadata: JSON.stringify({ merged: true, mergeCommitSha: sha2 }),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: `ext-pr-2-${suffix}`,
          taskId: task2,
          integrationId,
          resourceType: "pull_request",
          externalId: "103",
          url: "https://github.com/acme/widget/pull/103",
          title: "PR 103 (task2)",
          metadata: JSON.stringify({ merged: true, mergeCommitSha: sha3 }),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      await handleReleasePublished({
        ...repoRef,
        action: "published",
        release: {
          tag_name: "v1.1.0",
          name: "SSO & Follow-up Release",
          html_url: "https://github.com/acme/widget/releases/tag/v1.1.0",
          target_commitish: sha3,
        },
      });

      await withQuillsSystemWorkspace(wsActive, async (tx) => {
        const [v11] = await tx
          .select()
          .from(verifiedReleases)
          .where(eq(verifiedReleases.version, "v1.1.0"));
        expect(v11).toBeDefined();
        expect(v11!.commitSha).toBe(sha3);
        expect(v11!.taskIds.sort()).toEqual([task1, task2].sort());
        // Old PR #1 excluded; new PR #1b and PR #2 included!
        expect(v11!.shippedRefs.sort()).toEqual(
          [`ext-pr-1b-${suffix}`, `ext-pr-2-${suffix}`].sort(),
        );
        const linked = await tx
          .select()
          .from(changelogEntryPosts)
          .where(
            eq(changelogEntryPosts.changelogEntryId, v11!.changelogEntryId!),
          );
        expect(linked).toHaveLength(2);
      });

      // Tag push with no new unshipped PRs creates zero empty drafts.
      await handleTagPush({
        ...repoRef,
        ref: "refs/tags/v1.1.1",
        after: sha3,
      });
      await withQuillsSystemWorkspace(wsActive, async (tx) => {
        const [emptyTag] = await tx
          .select()
          .from(verifiedReleases)
          .where(eq(verifiedReleases.version, "v1.1.1"));
        expect(emptyTag).toBeUndefined();
      });
    });
  },
);
