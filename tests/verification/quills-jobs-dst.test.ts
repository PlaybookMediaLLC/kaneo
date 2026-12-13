import { describe, expect, it } from "vite-plus/test";
import { createRng } from "./property-engine";

/**
 * Deterministic Simulation Test (DST) for Quills job leases and external delivery ledger.
 * Simulates virtual time, concurrent workers, lease expiry, worker crashes mid-delivery,
 * ambiguous `uncertain` outcomes, and `reclaimVerified` recovery across 500 seeded timelines.
 */
type JobStatus = "pending" | "running" | "completed" | "failed";
type LedgerOutcome =
  | "none"
  | "processing"
  | "completed"
  | "failed"
  | "uncertain";

type SimJob = {
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  leaseToken: number;
  lockedUntil: number;
};

type WorkerHandle = {
  id: number;
  heldToken: number | null;
  startedExternal: boolean;
  externalDelivered: boolean;
};

class QuillsDeliverySimulator {
  clock = 0;
  nextToken = 1;
  job: SimJob = {
    status: "pending",
    attempts: 0,
    maxAttempts: 3,
    leaseToken: 0,
    lockedUntil: 0,
  };
  ledger: LedgerOutcome = "none";
  externalDeliveryCount = 0;
  workers: WorkerHandle[] = [
    {
      id: 1,
      heldToken: null,
      startedExternal: false,
      externalDelivered: false,
    },
    {
      id: 2,
      heldToken: null,
      startedExternal: false,
      externalDelivered: false,
    },
  ];

  private hasValidLease(w: WorkerHandle): boolean {
    return (
      w.heldToken !== null &&
      this.job.status === "running" &&
      this.job.leaseToken === w.heldToken &&
      this.clock < this.job.lockedUntil
    );
  }

  claim(workerIdx: number): void {
    const w = this.workers[workerIdx]!;
    if (w.heldToken !== null) return;
    if (this.job.status === "running" && this.clock >= this.job.lockedUntil) {
      // Lease expired: requeue or permanently fail if max attempts exhausted.
      this.job.status =
        this.job.attempts >= this.job.maxAttempts ? "failed" : "pending";
      this.job.leaseToken = 0;
    }
    if (this.job.status !== "pending") return;
    const token = this.nextToken++;
    this.job.status = "running";
    this.job.attempts += 1;
    this.job.leaseToken = token;
    this.job.lockedUntil = this.clock + 300;
    w.heldToken = token;
    w.startedExternal = false;
    w.externalDelivered = false;
  }

  beginExternalCall(workerIdx: number, willDeliver: boolean): void {
    const w = this.workers[workerIdx]!;
    if (!this.hasValidLease(w) || w.startedExternal) return;

    // Fenced claimDelivery logic (SPEC-03 + ledger.ts contract):
    if (this.ledger === "completed") {
      this.job.status = "completed";
      w.heldToken = null;
      return;
    }
    if (this.ledger === "processing") {
      // Prior attempt crashed mid-call: transition to uncertain and refuse auto-resend.
      this.ledger = "uncertain";
      return;
    }
    if (this.ledger === "uncertain") {
      // Only reclaimVerified (after probing external system & confirming 0 deliveries) may retry.
      if (this.externalDeliveryCount === 0) {
        this.ledger = "processing";
      } else {
        this.ledger = "completed";
        this.job.status = "completed";
        w.heldToken = null;
        return;
      }
    } else {
      // none or failed -> safe to start delivery
      this.ledger = "processing";
    }

    w.startedExternal = true;
    if (willDeliver) {
      this.externalDeliveryCount += 1;
      w.externalDelivered = true;
    }
  }

  settle(workerIdx: number): void {
    const w = this.workers[workerIdx]!;
    if (!w.startedExternal) return;
    // Fenced settlement: stale worker with expired/lost lease MUST NOT mutate ledger or job.
    if (!this.hasValidLease(w)) {
      w.heldToken = null;
      w.startedExternal = false;
      return;
    }
    if (w.externalDelivered) {
      this.ledger = "completed";
      this.job.status = "completed";
    } else {
      this.ledger = "failed";
      this.job.status =
        this.job.attempts >= this.job.maxAttempts ? "failed" : "pending";
    }
    w.heldToken = null;
    w.startedExternal = false;
  }

  crashWorker(workerIdx: number): void {
    const w = this.workers[workerIdx]!;
    w.heldToken = null;
    w.startedExternal = false;
    w.externalDelivered = false;
  }

  advanceClock(delta: number): void {
    this.clock += delta;
  }
}

describe("Deterministic Simulation Test: Quills Job Lease & External Delivery Ledger", () => {
  it("preserves at-most-once external delivery and terminal irreversibility across 500 seeded crash/expiry timelines", () => {
    for (let seed = 1; seed <= 500; seed += 1) {
      const rng = createRng(seed * 7919);
      const sim = new QuillsDeliverySimulator();
      let sawCompleted = false;
      let sawFailed = false;

      for (let tick = 0; tick < 60; tick += 1) {
        const op = rng.int(0, 4);
        const workerIdx = rng.int(0, 1);
        if (op === 0) sim.claim(workerIdx);
        else if (op === 1) sim.beginExternalCall(workerIdx, rng.bool());
        else if (op === 2) sim.settle(workerIdx);
        else if (op === 3) sim.crashWorker(workerIdx);
        else sim.advanceClock(rng.int(50, 400));

        // Core DST invariants checked on EVERY virtual tick:
        expect(
          sim.externalDeliveryCount,
          `Seed ${seed} tick ${tick}: duplicate external delivery detected!`,
        ).toBeLessThanOrEqual(1);

        if (sawCompleted) {
          expect(sim.job.status).toBe("completed");
          expect(sim.ledger).toBe("completed");
        }
        if (sawFailed) {
          expect(sim.job.status).toBe("failed");
        }
        if (sim.job.status === "completed") sawCompleted = true;
        if (sim.job.status === "failed") sawFailed = true;
      }
    }
  });
});
