import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Pool, PoolClient } from "pg";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const activePools = new WeakSet<Pool>();

export type SqlQueryBudget = {
  warnMs: number;
  failMs: number;
  maxSharedBlocks: number;
  forbidSeqScanOn: string[];
};

export type ApiEndpointBudget = {
  p95WarnMs: number;
  p95FailMs: number;
  maxFailMs: number;
};

export type GuardrailBudgets = {
  sqlQueries: Record<string, SqlQueryBudget>;
  queryCounts: Record<string, number>;
  apiLatency: {
    samples: number;
    endpoints: Record<string, ApiEndpointBudget>;
    burst: {
      concurrency: number;
      p95FailMs: number;
      wallFailMs: number;
      maxErrors: number;
    };
  };
};

type ExplainPlanNode = {
  "Node Type"?: string;
  "Relation Name"?: string;
  "Shared Hit Blocks"?: number;
  "Shared Read Blocks"?: number;
  Plans?: ExplainPlanNode[];
};

export type ExplainMetrics = {
  executionTimeMs: number;
  planningTimeMs: number;
  sharedHitBlocks: number;
  sharedReadBlocks: number;
  totalSharedBlocks: number;
  seqScanTables: string[];
  nodeTypes: string[];
};

export function loadGuardrailBudgets(): GuardrailBudgets {
  return JSON.parse(
    readFileSync(resolve(ROOT, "scripts/guardrails/budgets.json"), "utf8"),
  ) as GuardrailBudgets;
}

function collectPlanDetails(
  node: ExplainPlanNode,
  seqScanTables: Set<string>,
  nodeTypes: Set<string>,
) {
  const nodeType = node["Node Type"];
  if (nodeType) nodeTypes.add(nodeType);
  if (nodeType === "Seq Scan" && node["Relation Name"]) {
    seqScanTables.add(node["Relation Name"]);
  }
  for (const child of node.Plans ?? []) {
    collectPlanDetails(child, seqScanTables, nodeTypes);
  }
}

export async function explainQuery(
  executor: Pick<Pool, "query"> | Pick<PoolClient, "query">,
  queryText: string,
  params: unknown[] = [],
): Promise<ExplainMetrics> {
  const result = await executor.query<{
    "QUERY PLAN": Array<{
      Plan: ExplainPlanNode;
      "Execution Time": number;
      "Planning Time": number;
    }>;
  }>(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${queryText}`, params);

  const root = result.rows[0]?.["QUERY PLAN"]?.[0];
  if (!root?.Plan) {
    throw new Error(`EXPLAIN returned no plan for query: ${queryText}`);
  }
  const seqScanTables = new Set<string>();
  const nodeTypes = new Set<string>();
  collectPlanDetails(root.Plan, seqScanTables, nodeTypes);

  const sharedHitBlocks = root.Plan["Shared Hit Blocks"] ?? 0;
  const sharedReadBlocks = root.Plan["Shared Read Blocks"] ?? 0;
  return {
    executionTimeMs: Number(root["Execution Time"].toFixed(2)),
    planningTimeMs: Number(root["Planning Time"].toFixed(2)),
    sharedHitBlocks,
    sharedReadBlocks,
    totalSharedBlocks: sharedHitBlocks + sharedReadBlocks,
    seqScanTables: [...seqScanTables].sort(),
    nodeTypes: [...nodeTypes].sort(),
  };
}

function extractSqlPreview(firstArg: unknown): string {
  if (typeof firstArg === "string") {
    return firstArg.replace(/\s+/g, " ").trim().slice(0, 140);
  }
  if (firstArg && typeof firstArg === "object" && "text" in firstArg) {
    return String((firstArg as { text: unknown }).text)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 140);
  }
  return "<query>";
}

function restoreDescriptor(
  target: object,
  key: string,
  descriptor: PropertyDescriptor | undefined,
) {
  if (descriptor) {
    Object.defineProperty(target, key, descriptor);
  } else {
    delete (target as Record<string, unknown>)[key];
  }
}

type AnyFn = (...args: unknown[]) => unknown;

function createClientPatcher(
  record: (firstArg: unknown) => void,
  clientRestorers: Map<PoolClient, () => void>,
  isActive: () => boolean,
) {
  return (client: PoolClient) => {
    if (!isActive() || clientRestorers.has(client)) return;
    const queryDesc = Object.getOwnPropertyDescriptor(client, "query");
    const releaseDesc = Object.getOwnPropertyDescriptor(client, "release");
    const origClientQuery = client.query as unknown as AnyFn;
    const origRelease = client.release as unknown as AnyFn;

    const restore = () => {
      restoreDescriptor(client, "query", queryDesc);
      restoreDescriptor(client, "release", releaseDesc);
      clientRestorers.delete(client);
    };
    clientRestorers.set(client, restore);

    (client as unknown as { query: AnyFn }).query = (...qArgs: unknown[]) => {
      record(qArgs[0]);
      return origClientQuery.apply(client, qArgs);
    };
    (client as unknown as { release: AnyFn }).release = (
      ...rArgs: unknown[]
    ) => {
      restore();
      return origRelease.apply(client, rArgs);
    };
  };
}

function createPoolConnectWrapper(
  pool: Pool,
  origPoolConnect: AnyFn,
  isInsidePoolQuery: () => boolean,
  patchClient: (client: PoolClient) => void,
): AnyFn {
  return (...args: unknown[]) => {
    if (isInsidePoolQuery()) return origPoolConnect.apply(pool, args);
    const callback = args.find((a) => typeof a === "function") as
      | ((err: unknown, client: PoolClient, done: AnyFn) => void)
      | undefined;
    if (callback) {
      const wrappedArgs = args.map((arg) =>
        arg === callback
          ? (err: unknown, client: PoolClient, done: AnyFn) => {
              if (!err && client) patchClient(client);
              const wrappedDone: AnyFn = (...doneArgs: unknown[]) => {
                if (client) return client.release(...(doneArgs as [boolean?]));
                return done(...doneArgs);
              };
              callback(err, client, wrappedDone);
            }
          : arg,
      );
      return origPoolConnect.apply(pool, wrappedArgs);
    }
    const pending = origPoolConnect.apply(pool, args);
    if (
      pending &&
      typeof (pending as Promise<PoolClient>).then === "function"
    ) {
      return (pending as Promise<PoolClient>).then((client) => {
        patchClient(client);
        return client;
      });
    }
    return pending;
  };
}

export async function countPoolQueries<T>(
  pool: Pool,
  run: () => Promise<T>,
): Promise<{ result: T; queryCount: number; queries: string[] }> {
  if (activePools.has(pool)) {
    throw new Error(
      "Concurrent countPoolQueries calls on the same Pool are not supported.",
    );
  }
  activePools.add(pool);

  const queries: string[] = [];
  const poolQueryDesc = Object.getOwnPropertyDescriptor(pool, "query");
  const poolConnectDesc = Object.getOwnPropertyDescriptor(pool, "connect");
  const origPoolQuery = pool.query as unknown as AnyFn;
  const origPoolConnect = pool.connect as unknown as AnyFn;
  const clientRestorers = new Map<PoolClient, () => void>();
  let insidePoolQuery = false;
  let active = true;

  const record = (firstArg: unknown) => {
    const preview = extractSqlPreview(firstArg);
    if (!/^(BEGIN|COMMIT|ROLLBACK|SET LOCAL)\b/i.test(preview)) {
      queries.push(preview);
    }
  };
  const patchClient = createClientPatcher(
    record,
    clientRestorers,
    () => active,
  );

  (pool as unknown as { query: AnyFn }).query = (...args: unknown[]) => {
    record(args[0]);
    insidePoolQuery = true;
    try {
      return origPoolQuery.apply(pool, args);
    } finally {
      insidePoolQuery = false;
    }
  };
  (pool as unknown as { connect: AnyFn }).connect = createPoolConnectWrapper(
    pool,
    origPoolConnect,
    () => insidePoolQuery,
    patchClient,
  );

  try {
    const result = await run();
    return { result, queryCount: queries.length, queries };
  } finally {
    active = false;
    restoreDescriptor(pool, "query", poolQueryDesc);
    restoreDescriptor(pool, "connect", poolConnectDesc);
    for (const restore of [...clientRestorers.values()]) restore();
    activePools.delete(pool);
  }
}

export function percentile(sortedValues: number[], pct: number): number {
  if (sortedValues.length === 0) return 0;
  const idx = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.ceil((pct / 100) * sortedValues.length) - 1),
  );
  return Number((sortedValues[idx] ?? 0).toFixed(2));
}

export function writeGuardrailReport(fileName: string, payload: unknown) {
  const dir = resolve(ROOT, ".cache/guardrails");
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    resolve(dir, fileName),
    `${JSON.stringify(payload, null, 2)}\n`,
    "utf8",
  );
}
