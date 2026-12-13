const DEFAULT_POOL_MAX = 10;
// Session-lock holders pin one client while their work queries through the
// pool, so a single client could never serve both.
const MIN_POOL_MAX = 2;

const DEFAULT_STATEMENT_TIMEOUT_MS = 30_000;
const DEFAULT_LOCK_TIMEOUT_MS = 10_000;
const DEFAULT_IDLE_IN_TX_TIMEOUT_MS = 60_000;

export type DatabasePoolTimeouts = {
  statementTimeoutMs: number;
  lockTimeoutMs: number;
  idleInTransactionSessionTimeoutMs: number;
};

function resolveNonNegativeMs(envName: string, fallback: number): number {
  const raw = process.env[envName]?.trim();
  if (!raw) {
    return fallback;
  }
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(value)) {
    throw new Error(`${envName} must be a non-negative integer (milliseconds)`);
  }
  return value;
}

export function resolveDatabasePoolTimeouts(): DatabasePoolTimeouts {
  return {
    statementTimeoutMs: resolveNonNegativeMs(
      "DATABASE_STATEMENT_TIMEOUT_MS",
      DEFAULT_STATEMENT_TIMEOUT_MS,
    ),
    lockTimeoutMs: resolveNonNegativeMs(
      "DATABASE_LOCK_TIMEOUT_MS",
      DEFAULT_LOCK_TIMEOUT_MS,
    ),
    idleInTransactionSessionTimeoutMs: resolveNonNegativeMs(
      "DATABASE_IDLE_IN_TX_TIMEOUT_MS",
      DEFAULT_IDLE_IN_TX_TIMEOUT_MS,
    ),
  };
}

export function resolveDatabasePoolMax(): number {
  const raw = process.env.DATABASE_POOL_MAX?.trim();
  if (!raw) {
    return DEFAULT_POOL_MAX;
  }

  const value = Number(raw);
  if (
    !/^[1-9]\d*$/.test(raw) ||
    !Number.isSafeInteger(value) ||
    value < MIN_POOL_MAX
  ) {
    throw new Error(
      `DATABASE_POOL_MAX must be an integer of at least ${MIN_POOL_MAX}`,
    );
  }

  return value;
}
