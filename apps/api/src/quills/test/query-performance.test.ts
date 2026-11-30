import { readFileSync } from "node:fs";
import { toUuid } from "@kaneo/ids";
import { sql } from "drizzle-orm";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { boards } from "../../database/quills/schema/boards";
import { posts } from "../../database/quills/schema/posts";
import { harness } from "../jobs/handlers/harness.fixture";

type ExplainNode = {
  "Node Type"?: string;
  "Relation Name"?: string;
  "Shared Hit Blocks"?: number;
  "Shared Read Blocks"?: number;
  Plans?: ExplainNode[];
};

const url = process.env.QUILLS_TEST_DATABASE_URL;
const h = harness("qperf");
let pool: Pool;

vi.mock("../../database/index", () => ({
  getDatabasePool: () => pool,
}));

function collectSeqScans(node: ExplainNode, tables: Set<string>) {
  if (node["Node Type"] === "Seq Scan" && node["Relation Name"]) {
    tables.add(node["Relation Name"]);
  }
  for (const child of node.Plans ?? []) {
    collectSeqScans(child, tables);
  }
}

describe.skipIf(!url)("Quills RLS query performance guardrails", () => {
  let boardAId = "";
  let boardBId = "";

  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 4 });
    await h.start(pool, url as string);

    const principalA = await h.principal(h.a, h.owner);
    const principalB = await h.principal(h.b, h.outsider);

    const [boardA] = await h.as(h.a, h.owner, async (tx) =>
      tx
        .insert(boards)
        .values({
          workspaceId: h.a,
          name: "Perf Board A",
          slug: "perf-board-a",
        })
        .returning(),
    );
    const [boardB] = await h.as(h.b, h.outsider, async (tx) =>
      tx
        .insert(boards)
        .values({
          workspaceId: h.b,
          name: "Perf Board B",
          slug: "perf-board-b",
        })
        .returning(),
    );
    if (!boardA || !boardB) {
      throw new Error("Failed to seed Quills boards for performance test");
    }
    boardAId = boardA.id;
    boardBId = boardB.id;

    await h.as(h.a, h.owner, async (tx) => {
      const batch = Array.from({ length: 400 }, (_, idx) => ({
        workspaceId: h.a,
        boardId: boardA.id,
        principalId: principalA,
        title: `Workspace A feedback post ${idx}`,
        content: `Detailed customer feedback content for post ${idx}`,
        voteCount: idx % 50,
      }));
      await tx.insert(posts).values(batch);
    });

    await h.as(h.b, h.outsider, async (tx) => {
      const batch = Array.from({ length: 400 }, (_, idx) => ({
        workspaceId: h.b,
        boardId: boardB.id,
        principalId: principalB,
        title: `Workspace B private feedback post ${idx}`,
        content: `Tenant B isolated feedback ${idx}`,
        voteCount: idx % 50,
      }));
      await tx.insert(posts).values(batch);
    });

    await pool.query("ANALYZE quills.posts");
  }, 120_000);

  afterAll(async () => {
    await h.stop();
    await pool?.end();
  });

  it("enforces EXPLAIN budget and bidirectional RLS tenant isolation under quills_runtime", async () => {
    const budgetsUrl = new URL(
      "../../../../../scripts/guardrails/budgets.json",
      import.meta.url,
    );
    const budgets = JSON.parse(readFileSync(budgetsUrl, "utf8")) as {
      sqlQueries: Record<
        string,
        {
          warnMs: number;
          failMs: number;
          maxSharedBlocks: number;
          forbidSeqScanOn: string[];
        }
      >;
    };
    const budget = budgets.sqlQueries.quills_posts_by_board;
    if (!budget) {
      throw new Error("Missing quills_posts_by_board entry in budgets.json");
    }

    const boardAUuid = toUuid(boardAId);
    const boardBUuid = toUuid(boardBId);
    const { roleName, explain, visibleWorkspaces, count, foreignRows } =
      await h.as(h.a, h.owner, async (tx) => {
        const roleResult = await tx.execute<{ current_user: string }>(
          sql`SELECT current_user`,
        );
        const planResult = await tx.execute<{
          "QUERY PLAN": Array<{ Plan: ExplainNode; "Execution Time": number }>;
        }>(sql`
          EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
          SELECT id, title, vote_count, created_at
          FROM quills.posts
          WHERE board_id = ${boardAUuid}::uuid AND deleted_at IS NULL
          ORDER BY created_at DESC
          LIMIT 25
        `);

        const rowsResult = await tx.execute<{ workspace_id: string }>(sql`
          SELECT DISTINCT workspace_id FROM quills.posts LIMIT 10
        `);
        const countResult = await tx.execute<{ count: string }>(sql`
          SELECT count(*)::text AS count FROM quills.posts WHERE board_id = ${boardAUuid}::uuid
        `);
        const foreignResult = await tx.execute<{ id: string }>(sql`
          SELECT id FROM quills.posts WHERE board_id = ${boardBUuid}::uuid LIMIT 5
        `);

        return {
          roleName: roleResult.rows[0]?.current_user,
          explain: planResult.rows[0]?.["QUERY PLAN"]?.[0],
          visibleWorkspaces: rowsResult.rows.map((r) => r.workspace_id),
          count: Number(countResult.rows[0]?.count ?? 0),
          foreignRows: foreignResult.rows,
        };
      });

    const reverseForeignRows = await h.as(h.b, h.outsider, async (tx) => {
      const res = await tx.execute<{ id: string }>(sql`
        SELECT id FROM quills.posts WHERE board_id = ${boardAUuid}::uuid LIMIT 5
      `);
      return res.rows;
    });

    expect(roleName).toBe("quills_runtime");
    expect(visibleWorkspaces).toEqual([h.a]);
    expect(count).toBe(400);
    expect(foreignRows).toEqual([]);
    expect(reverseForeignRows).toEqual([]);

    if (!explain?.Plan) {
      throw new Error("EXPLAIN returned no plan for quills.posts query");
    }

    const seqScans = new Set<string>();
    collectSeqScans(explain.Plan, seqScans);
    const totalSharedBlocks =
      (explain.Plan["Shared Hit Blocks"] ?? 0) +
      (explain.Plan["Shared Read Blocks"] ?? 0);

    expect(explain["Execution Time"]).toBeLessThanOrEqual(budget.failMs);
    expect(totalSharedBlocks).toBeLessThanOrEqual(budget.maxSharedBlocks);
    for (const table of budget.forbidSeqScanOn) {
      expect([...seqScans]).not.toContain(table);
    }
  });
});
