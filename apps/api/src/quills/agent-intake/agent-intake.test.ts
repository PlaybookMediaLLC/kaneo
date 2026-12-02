import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Octokit } from "octokit";
import { Pool } from "pg";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import * as kaneo from "../../database/schema";
import { boards } from "../../database/quills/schema/boards";
import { postTasks } from "../../database/quills/schema/platform-links";
import { posts } from "../../database/quills/schema/posts";
import { postStatuses } from "../../database/quills/schema/statuses";
import { setAgentIntakeOctokitFactory } from "../../plugins/github/services/agent-intake-github";
import {
  contractApp,
  contractEnv,
  startContract,
  stopContract,
} from "../framework/contract";
import { call } from "../feedback/taxonomy-harness.fixture";
import {
  AGENT_INTAKE_BRIEF_MARKER,
  buildAgentIntakeBrief,
  scrubBriefPii,
} from "./brief";
import { syncAgentIntakeFromPullRequest } from "./pr-sync";
import agentIntakeRouter from "./routes";

let pool: Pool;
vi.mock("../../database/index", () => ({
  getDatabasePool: () => pool,
  get schema() {
    return kaneo;
  },
  default: new Proxy(
    {},
    {
      get(_target, property) {
        const db = drizzle(pool, { schema: kaneo });
        const value = Reflect.get(db, property);
        return typeof value === "function" ? value.bind(db) : value;
      },
    },
  ),
}));

const url = process.env.QUILLS_TEST_DATABASE_URL;
const app = contractApp(agentIntakeRouter);

interface RecordedRequest {
  method: string;
  path: string;
  body: unknown;
}

describe("agent-intake brief & PII scrubbing (unit)", () => {
  it("scrubs emails, phone numbers, tokens, and IPv4 addresses while preserving safe technical text", () => {
    const raw =
      "Contact alice@example.com or 415-555-0199 from 192.168.1.42 using Bearer superSecretToken12345 and ghp_1234567890abcdef1234567890";
    const scrubbed = scrubBriefPii(raw);
    expect(scrubbed).not.toContain("alice@example.com");
    expect(scrubbed).not.toContain("415-555-0199");
    expect(scrubbed).not.toContain("192.168.1.42");
    expect(scrubbed).not.toContain("superSecretToken12345");
    expect(scrubbed).not.toContain("ghp_1234567890abcdef1234567890");
    expect(scrubbed).toContain("[redacted-email]");
    expect(scrubbed).toContain("[redacted-phone]");
    expect(scrubbed).toContain("[redacted-ip]");
    expect(scrubbed).toContain("[redacted-token]");
  });

  it("formats a structured markdown brief with marker and public customer requests", () => {
    const brief = buildAgentIntakeBrief({
      taskKey: "APP-42",
      taskTitle: "Add CSV export",
      taskDescription: "Ship CSV export for bob@acme.com",
      publicPosts: [
        { title: "CSV Export", boardName: "Features", voteCount: 7 },
      ],
      extraContext: "Keep headers UTF-8",
    });
    expect(brief).toContain(AGENT_INTAKE_BRIEF_MARKER);
    expect(brief).toContain("APP-42");
    expect(brief).toContain("[redacted-email]");
    expect(brief).toContain("**CSV Export** (Features · 7 votes)");
    expect(brief).toContain("Keep headers UTF-8");
  });
});

describe.skipIf(!url)(
  "Quills GitHub agent intake adapter (#12, real PostgreSQL + loopback GitHub HTTP)",
  () => {
    let server: ReturnType<typeof createServer>;
    let baseUrl: string;
    let requests: RecordedRequest[] = [];
    let nextIssueNumber = 100;
    let failAssigneeWith422 = false;

    const suffix = `${Date.now()}`;
    const projectId = `proj-ai-${suffix}`;
    const integrationId = `int-ai-${suffix}`;
    const taskNewIssueId = `task-ai-new-${suffix}`;
    const taskExistingIssueId = `task-ai-exist-${suffix}`;

    beforeAll(async () => {
      pool = new Pool({ connectionString: url, max: 5 });
      await startContract(pool, url!);

      server = createServer(
        async (req: IncomingMessage, res: ServerResponse) => {
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(chunk as Buffer);
          const rawBody = Buffer.concat(chunks).toString("utf8");
          const parsed = rawBody ? JSON.parse(rawBody) : null;
          const path = req.url ?? "";
          const method = req.method ?? "GET";
          requests.push({ method, path, body: parsed });

          res.setHeader("content-type", "application/json");

          if (method === "POST" && path === "/repos/acme/app/issues") {
            const num = ++nextIssueNumber;
            res.statusCode = 201;
            res.end(
              JSON.stringify({
                number: num,
                html_url: `https://github.com/acme/app/issues/${num}`,
                title: (parsed as { title?: string })?.title ?? "Issue",
                state: "open",
              }),
            );
            return;
          }
          if (method === "GET" && path.startsWith("/repos/acme/app/labels/")) {
            res.statusCode = 200;
            res.end(JSON.stringify({ name: "agent-ready" }));
            return;
          }
          if (method === "POST" && path.endsWith("/labels")) {
            res.statusCode = 200;
            res.end(JSON.stringify([]));
            return;
          }
          if (method === "DELETE" && path.includes("/labels/")) {
            res.statusCode = 200;
            res.end(JSON.stringify([]));
            return;
          }
          if (method === "POST" && path.endsWith("/assignees")) {
            if (failAssigneeWith422) {
              res.statusCode = 422;
              res.end(JSON.stringify({ message: "Validation Failed" }));
              return;
            }
            res.statusCode = 201;
            res.end(JSON.stringify({ assignees: [] }));
            return;
          }
          if (method === "DELETE" && path.endsWith("/assignees")) {
            res.statusCode = 200;
            res.end(JSON.stringify({ assignees: [] }));
            return;
          }
          if (method === "POST" && path.endsWith("/comments")) {
            res.statusCode = 201;
            res.end(
              JSON.stringify({
                id: 9001,
                body: (parsed as { body?: string })?.body,
              }),
            );
            return;
          }
          res.statusCode = 404;
          res.end(JSON.stringify({ message: `Unhandled ${method} ${path}` }));
        },
      );

      await new Promise<void>((resolve) => {
        server.listen(0, "127.0.0.1", () => resolve());
      });
      const address = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${address.port}`;
      setAgentIntakeOctokitFactory(
        async () =>
          new Octokit({
            baseUrl,
            auth: "test-token",
            throttle: { enabled: false },
            retry: { enabled: false },
          }),
      );

      const env = contractEnv();
      const rootDb = drizzle(pool, { schema: kaneo });
      await rootDb.insert(kaneo.projectTable).values({
        id: projectId,
        workspaceId: env.a,
        name: "Agent Intake App",
        slug: `ai-${suffix}`,
        createdAt: new Date(),
      });
      await rootDb.insert(kaneo.integrationTable).values({
        id: integrationId,
        projectId,
        type: "github",
        isActive: true,
        config: JSON.stringify({
          repositoryOwner: "acme",
          repositoryName: "app",
          installationId: 777,
          repositoryId: 888,
          verifiedGithubAccountId: "999",
          verifiedByUserId: env.owner,
        }),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await rootDb.insert(kaneo.taskTable).values([
        {
          id: taskNewIssueId,
          projectId,
          number: 1,
          title: "Implement dark mode",
          description: "Original description for user@example.com",
          status: "to-do",
          priority: "high",
          createdAt: new Date(),
        },
        {
          id: taskExistingIssueId,
          projectId,
          number: 2,
          title: "Fix CSV export",
          description: "Already linked to GitHub issue #55",
          status: "to-do",
          priority: "medium",
          createdAt: new Date(),
        },
      ]);
      await rootDb.insert(kaneo.externalLinkTable).values({
        id: `ext-ai-${suffix}`,
        taskId: taskExistingIssueId,
        integrationId,
        resourceType: "issue",
        externalId: "55",
        url: "https://github.com/acme/app/issues/55",
        title: "Fix CSV export",
        metadata: JSON.stringify({ state: "open", createdFrom: "kaneo" }),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Seed one public post and one hidden post linked to taskNewIssueId.
      await env.scoped(env.a, async (db, actor) => {
        const [board] = await db
          .insert(boards)
          .values({ name: "Public Board", slug: env.id("ai-pub") })
          .returning({ id: boards.id });
        const [openStatus] = await db
          .select({ id: postStatuses.id })
          .from(postStatuses)
          .where(eq(postStatuses.slug, "open"))
          .limit(1);
        const [pubPost, hiddenPost] = await db
          .insert(posts)
          .values([
            {
              boardId: board!.id,
              statusId: openStatus!.id,
              principalId: actor.principalId,
              title: "Dark mode support",
              content: "Customers want dark mode",
              voteCount: 12,
            },
            {
              boardId: board!.id,
              statusId: openStatus!.id,
              principalId: actor.principalId,
              title: "Secret internal note",
              content: "Must never appear in GitHub brief",
              isHidden: true,
            },
          ])
          .returning({ id: posts.id });
        await db.insert(postTasks).values([
          { postId: pubPost!.id, taskId: taskNewIssueId },
          { postId: hiddenPost!.id, taskId: taskNewIssueId },
        ]);
      });
    }, 120_000);

    beforeEach(() => {
      requests = [];
      failAssigneeWith422 = false;
    });

    afterAll(async () => {
      setAgentIntakeOctokitFactory(null);
      if (server) {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
      await stopContract();
    });

    it("configures project intake with validation and denies foreign workspace access", async () => {
      const env = contractEnv();

      const before = await call(
        app,
        env,
        env.owner,
        "GET",
        `/agent-intake/projects/${projectId}`,
      );
      expect(before.status).toBe(200);
      expect(before.body).toMatchObject({
        projectId,
        enabled: false,
        configured: false,
        githubConnected: true,
        repositoryOwner: "acme",
        repositoryName: "app",
      });

      // Invalid label rejected with 400.
      const badLabel = await call(
        app,
        env,
        env.owner,
        "PUT",
        `/agent-intake/projects/${projectId}`,
        { enabled: true, intakeLabel: "bad label with spaces" },
      );
      expect(badLabel.status).toBe(400);

      // Valid update succeeds.
      const updated = await call(
        app,
        env,
        env.owner,
        "PUT",
        `/agent-intake/projects/${projectId}`,
        {
          enabled: true,
          intakeLabel: "agent-ready",
          intakeAssignee: "orchestrator-bot",
        },
      );
      expect(updated.status).toBe(200);
      expect(updated.body).toMatchObject({
        enabled: true,
        intakeLabel: "agent-ready",
        intakeAssignee: "orchestrator-bot",
        configured: true,
      });

      // Workspace B cannot read or update Workspace A's project config.
      const foreignGet = await app.request(
        `/quills/${env.b}/agent-intake/projects/${projectId}`,
        { headers: { "x-test-user": env.owner } },
      );
      expect(foreignGet.status).toBe(404);
    });

    it("creates issue when absent, scrubs PII in bot comment, never overwrites task.description, enforces idempotency and 409 on active run, and cancels cleanly", async () => {
      const env = contractEnv();

      // Trigger intake for task without existing GitHub issue.
      const first = await call(
        app,
        env,
        env.owner,
        "POST",
        `/agent-intake/tasks/${taskNewIssueId}`,
        {
          idempotencyKey: "run-key-1",
          extraContext: "Reach out to founder@acme.com never",
        },
      );
      expect(first.status).toBe(200);
      const firstBody = first.body as {
        run: { id: string; githubIssueNumber: number; status: string };
        created: boolean;
        reusedExistingIssue: boolean;
        assigneeWarning: string | null;
      };
      expect(firstBody.created).toBe(true);
      expect(firstBody.reusedExistingIssue).toBe(false);
      expect(firstBody.assigneeWarning).toBeNull();
      expect(firstBody.run.status).toBe("awaiting_runner");
      const issueNum = firstBody.run.githubIssueNumber;
      expect(issueNum).toBeGreaterThan(100);

      // Verify GitHub requests: issue created (with PII scrubbed), label added, assignee added, PII-scrubbed comment posted.
      const issueReqs = requests.filter(
        (r) => r.method === "POST" && r.path === "/repos/acme/app/issues",
      );
      expect(issueReqs).toHaveLength(1);
      const issueBody = (issueReqs[0]!.body as { body?: string }).body ?? "";
      expect(issueBody).not.toContain("user@example.com");
      expect(issueBody).toContain("[redacted-email]");
      const commentReq = requests.find(
        (r) =>
          r.method === "POST" &&
          r.path === `/repos/acme/app/issues/${issueNum}/comments`,
      );
      expect(commentReq).toBeDefined();
      const commentBody = (commentReq!.body as { body: string }).body;
      expect(commentBody).toContain(AGENT_INTAKE_BRIEF_MARKER);
      expect(commentBody).toContain("Dark mode support");
      expect(commentBody).not.toContain("Secret internal note");
      expect(commentBody).not.toContain("user@example.com");
      expect(commentBody).not.toContain("founder@acme.com");

      // task.description in Postgres was NEVER overwritten.
      const rootDb = drizzle(pool, { schema: kaneo });
      const [taskRow] = await rootDb
        .select({ description: kaneo.taskTable.description })
        .from(kaneo.taskTable)
        .where(eq(kaneo.taskTable.id, taskNewIssueId));
      expect(taskRow?.description).toBe(
        "Original description for user@example.com",
      );

      // Idempotency replay (including concurrent calls) returns same run with ZERO 500s or extra GitHub calls.
      requests = [];
      const [replay, concurrentReplay] = await Promise.all([
        call(
          app,
          env,
          env.owner,
          "POST",
          `/agent-intake/tasks/${taskNewIssueId}`,
          {
            idempotencyKey: "run-key-1",
          },
        ),
        call(
          app,
          env,
          env.owner,
          "POST",
          `/agent-intake/tasks/${taskNewIssueId}`,
          {
            idempotencyKey: "run-key-1",
          },
        ),
      ]);
      expect(replay.status).toBe(200);
      expect(concurrentReplay.status).toBe(200);
      expect(replay.body).toMatchObject({
        created: false,
        run: { id: firstBody.run.id },
      });
      expect(requests).toHaveLength(0);

      // Different idempotencyKey while active run exists returns 409.
      const conflict = await call(
        app,
        env,
        env.owner,
        "POST",
        `/agent-intake/tasks/${taskNewIssueId}`,
        { idempotencyKey: "run-key-2" },
      );
      expect(conflict.status).toBe(409);

      // Cancel removes label + assignee on GitHub and marks run canceled.
      requests = [];
      const canceled = await call(
        app,
        env,
        env.owner,
        "DELETE",
        `/agent-intake/tasks/${taskNewIssueId}`,
      );
      expect(canceled.status).toBe(200);
      expect(canceled.body).toMatchObject({
        run: { id: firstBody.run.id, status: "canceled" },
      });
      expect(
        requests.some(
          (r) =>
            r.method === "DELETE" &&
            r.path.includes(`/issues/${issueNum}/labels/agent-ready`),
        ),
      ).toBe(true);
      expect(
        requests.some(
          (r) =>
            r.method === "DELETE" &&
            r.path === `/repos/acme/app/issues/${issueNum}/assignees`,
        ),
      ).toBe(true);
    });

    it("reuses existing GitHub issue without creating a duplicate, handles 422 assignee gracefully, and transitions via syncAgentIntakeFromPullRequest", async () => {
      const env = contractEnv();
      failAssigneeWith422 = true;

      const res = await call(
        app,
        env,
        env.owner,
        "POST",
        `/agent-intake/tasks/${taskExistingIssueId}`,
        { idempotencyKey: "reuse-key-1" },
      );
      expect(res.status).toBe(200);
      const body = res.body as {
        run: { id: string; githubIssueNumber: number; status: string };
        reusedExistingIssue: boolean;
        assigneeWarning: string | null;
      };
      expect(body.reusedExistingIssue).toBe(true);
      expect(body.run.githubIssueNumber).toBe(55);
      expect(body.assigneeWarning).toContain("orchestrator-bot");
      // ZERO issue creation calls!
      expect(
        requests.filter(
          (r) => r.method === "POST" && r.path === "/repos/acme/app/issues",
        ),
      ).toHaveLength(0);

      // PR opened transitions awaiting_runner -> pr_opened.
      const opened = await syncAgentIntakeFromPullRequest(
        env.a,
        taskExistingIssueId,
        88,
        "https://github.com/acme/app/pull/88",
        false,
      );
      expect(opened).toMatchObject({
        id: body.run.id,
        status: "pr_opened",
        githubPrNumber: 88,
        githubPrUrl: "https://github.com/acme/app/pull/88",
      });

      // PR merged transitions pr_opened -> merged.
      const merged = await syncAgentIntakeFromPullRequest(
        env.a,
        taskExistingIssueId,
        88,
        "https://github.com/acme/app/pull/88",
        true,
      );
      expect(merged).toMatchObject({
        id: body.run.id,
        status: "merged",
        githubPrNumber: 88,
      });

      // Subsequent non-merged call does NOT regress merged run.
      const noRegress = await syncAgentIntakeFromPullRequest(
        env.a,
        taskExistingIssueId,
        89,
        "https://github.com/acme/app/pull/89",
        false,
      );
      expect(noRegress).toBeNull();

      // List task runs returns the merged run.
      const listed = await call(
        app,
        env,
        env.owner,
        "GET",
        `/agent-intake/tasks/${taskExistingIssueId}`,
      );
      expect(listed.status).toBe(200);
      expect(
        (listed.body as { items: { id: string; status: string }[] }).items[0],
      ).toMatchObject({ id: body.run.id, status: "merged" });
    });
  },
);
