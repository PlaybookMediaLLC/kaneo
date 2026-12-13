import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  resolveDatabasePoolMax,
  resolveDatabasePoolTimeouts,
} from "../../../apps/api/src/database/pool-config";

describe("pool-config", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("defaults the pool size to 10 when DATABASE_POOL_MAX is unset or empty", () => {
    vi.stubEnv("DATABASE_POOL_MAX", undefined);
    expect(resolveDatabasePoolMax()).toBe(10);

    vi.stubEnv("DATABASE_POOL_MAX", " ");
    expect(resolveDatabasePoolMax()).toBe(10);
  });

  it("uses DATABASE_POOL_MAX as the pool size", () => {
    vi.stubEnv("DATABASE_POOL_MAX", "2");
    expect(resolveDatabasePoolMax()).toBe(2);

    vi.stubEnv("DATABASE_POOL_MAX", " 25 ");
    expect(resolveDatabasePoolMax()).toBe(25);
  });

  it("rejects a DATABASE_POOL_MAX that is not an integer of at least 2", () => {
    for (const value of [
      "1",
      "0",
      "-1",
      "2.5",
      "1e1",
      "ten",
      "05",
      "9007199254740993",
      "9".repeat(309),
    ]) {
      vi.stubEnv("DATABASE_POOL_MAX", value);
      expect(() => resolveDatabasePoolMax()).toThrow(
        "DATABASE_POOL_MAX must be an integer of at least 2",
      );
    }
  });

  it("resolves default and overridden PG session timeout bounds", () => {
    vi.stubEnv("DATABASE_STATEMENT_TIMEOUT_MS", undefined);
    vi.stubEnv("DATABASE_LOCK_TIMEOUT_MS", undefined);
    vi.stubEnv("DATABASE_IDLE_IN_TX_TIMEOUT_MS", undefined);
    expect(resolveDatabasePoolTimeouts()).toEqual({
      statementTimeoutMs: 30_000,
      lockTimeoutMs: 10_000,
      idleInTransactionSessionTimeoutMs: 60_000,
    });

    vi.stubEnv("DATABASE_STATEMENT_TIMEOUT_MS", "5000");
    vi.stubEnv("DATABASE_LOCK_TIMEOUT_MS", "0");
    vi.stubEnv("DATABASE_IDLE_IN_TX_TIMEOUT_MS", "15000");
    expect(resolveDatabasePoolTimeouts()).toEqual({
      statementTimeoutMs: 5_000,
      lockTimeoutMs: 0,
      idleInTransactionSessionTimeoutMs: 15_000,
    });

    vi.stubEnv("DATABASE_STATEMENT_TIMEOUT_MS", "-1");
    expect(() => resolveDatabasePoolTimeouts()).toThrow(
      "DATABASE_STATEMENT_TIMEOUT_MS must be a non-negative integer",
    );
  });
});
