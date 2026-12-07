const WORKERS = ["w1", "w2"];
const MAX_ATTEMPTS = 2;

function makeInitialState() {
  return {
    jobStatus: "pending",
    attempts: 0,
    nextToken: 0,
    lease: null,
    workers: {
      w1: { token: null, phase: "idle" },
      w2: { token: null, phase: "idle" },
    },
    ledger: "none",
    externalCommits: 0,
    fencedViolation: false,
    terminalReverted: false,
  };
}

function hasValidLease(state, w) {
  const lease = state.lease;
  const worker = state.workers[w];
  return (
    state.jobStatus === "running" &&
    lease !== null &&
    lease.worker === w &&
    lease.token === worker.token &&
    !lease.expired
  );
}

function setWorker(state, w, patch) {
  return {
    ...state.workers,
    [w]: { ...state.workers[w], ...patch },
  };
}

function buildLeaseActions() {
  return [
    {
      name: "Claim",
      next: (s) => {
        if (s.jobStatus !== "pending" || s.attempts >= MAX_ATTEMPTS) return [];
        const results = [];
        for (const w of WORKERS) {
          if (s.workers[w].phase !== "idle") continue;
          const token = s.nextToken + 1;
          results.push({
            label: `Claim(${w},tok=${token})`,
            state: {
              ...s,
              jobStatus: "running",
              attempts: s.attempts + 1,
              nextToken: token,
              lease: { worker: w, token, expired: false },
              workers: setWorker(s, w, { token, phase: "claimed" }),
            },
          });
        }
        return results;
      },
    },
    {
      name: "ExpireLease",
      next: (s) => {
        if (s.jobStatus !== "running" || !s.lease || s.lease.expired) return [];
        return [{ ...s, lease: { ...s.lease, expired: true } }];
      },
    },
    {
      name: "ReapExpiredLease",
      next: (s) => {
        if (s.jobStatus !== "running" || !s.lease?.expired) return [];
        const nextStatus = s.attempts < MAX_ATTEMPTS ? "pending" : "failed";
        return [{ ...s, jobStatus: nextStatus, lease: null }];
      },
    },
  ];
}

function stepBeginEffect(s, w, unfencedComplete) {
  const valid = hasValidLease(s, w);
  if (!valid && !unfencedComplete) {
    return {
      label: `BeginEffectLeaseLost(${w})`,
      state: { ...s, workers: setWorker(s, w, { token: null, phase: "idle" }) },
    };
  }
  const violated = !valid;
  if (s.ledger === "none" || s.ledger === "failed") {
    return {
      label: `BeginExternalEffect(${w})`,
      state: {
        ...s,
        ledger: "processing",
        externalCommits: s.externalCommits + 1,
        fencedViolation: s.fencedViolation || violated,
        workers: setWorker(s, w, { phase: "in_flight" }),
      },
    };
  }
  if (s.ledger === "completed") {
    return {
      label: `SkipCompletedEffect(${w})`,
      state: {
        ...s,
        fencedViolation: s.fencedViolation || violated,
        workers: setWorker(s, w, { phase: "ready_succeed" }),
      },
    };
  }
  return {
    label: `MarkUncertainEffect(${w})`,
    state: {
      ...s,
      ledger: "uncertain",
      fencedViolation: s.fencedViolation || violated,
      workers: setWorker(s, w, { phase: "ready_fail_perm" }),
    },
  };
}

function resolveFinishedStatus(phase, attempts) {
  if (phase === "ready_succeed") return "succeeded";
  if (phase === "ready_retry" && attempts < MAX_ATTEMPTS) return "pending";
  return "failed";
}

function stepFinishJob(s, w, unfencedComplete) {
  const valid = hasValidLease(s, w);
  if (!valid && !unfencedComplete) {
    return {
      label: `FinishLeaseLost(${w})`,
      state: { ...s, workers: setWorker(s, w, { token: null, phase: "idle" }) },
    };
  }
  const wasTerminal = s.jobStatus === "succeeded" || s.jobStatus === "failed";
  const nextStatus = resolveFinishedStatus(s.workers[w].phase, s.attempts);
  return {
    label: `FinishJob(${w},${nextStatus})`,
    state: {
      ...s,
      jobStatus: nextStatus,
      lease: null,
      fencedViolation: s.fencedViolation || !valid,
      terminalReverted:
        s.terminalReverted || (wasTerminal && nextStatus !== s.jobStatus),
      workers: setWorker(s, w, { token: null, phase: "idle" }),
    },
  };
}

function buildEffectAndFinishActions({ unfencedComplete }) {
  return [
    {
      name: "BeginExternalEffect",
      next: (s) =>
        WORKERS.filter((w) => s.workers[w].phase === "claimed").map((w) =>
          stepBeginEffect(s, w, unfencedComplete),
        ),
    },
    {
      name: "CompleteExternalSuccess",
      next: (s) =>
        WORKERS.filter((w) => s.workers[w].phase === "in_flight").map((w) => ({
          label: `CompleteExternalSuccess(${w})`,
          state: {
            ...s,
            ledger: s.ledger === "processing" ? "completed" : s.ledger,
            workers: setWorker(s, w, { phase: "ready_succeed" }),
          },
        })),
    },
    {
      name: "CompleteExternalFailure",
      next: (s) =>
        WORKERS.filter((w) => s.workers[w].phase === "in_flight").map((w) => ({
          label: `CompleteExternalFailure(${w})`,
          state: {
            ...s,
            ledger: s.ledger === "processing" ? "failed" : s.ledger,
            externalCommits:
              s.ledger === "processing"
                ? Math.max(0, s.externalCommits - 1)
                : s.externalCommits,
            workers: setWorker(s, w, { phase: "ready_retry" }),
          },
        })),
    },
    {
      name: "WorkerCrash",
      next: (s) =>
        WORKERS.filter((w) => s.workers[w].phase === "in_flight").map((w) => ({
          label: `WorkerCrash(${w})`,
          state: {
            ...s,
            workers: setWorker(s, w, { token: null, phase: "idle" }),
          },
        })),
    },
    {
      name: "FinishJob",
      next: (s) => {
        const ready = new Set([
          "ready_succeed",
          "ready_retry",
          "ready_fail_perm",
        ]);
        return WORKERS.filter((w) => ready.has(s.workers[w].phase)).map((w) =>
          stepFinishJob(s, w, unfencedComplete),
        );
      },
    },
  ];
}

const INVARIANTS = [
  {
    name: "NoDoubleExternalCommit",
    check: (s) => s.externalCommits <= 1,
  },
  {
    name: "FencedCompletionOnly",
    check: (s) => !s.fencedViolation,
  },
  {
    name: "TerminalStateIrreversible",
    check: (s) => !s.terminalReverted,
  },
];

function isTerminalState(s) {
  return (
    (s.jobStatus === "succeeded" || s.jobStatus === "failed") &&
    s.workers.w1.phase === "idle" &&
    s.workers.w2.phase === "idle"
  );
}

const LIVENESS = [
  {
    name: "JobEventuallyCompletes",
    kind: "alwaysCanReach",
    target: isTerminalState,
  },
];

function createQuillsJobModel({ name, description, unfencedComplete }) {
  return {
    name,
    description,
    tlaSpec: "verification/formal/quills-job-worker-lease.tla",
    tlaConfig: "verification/formal/quills-job-worker-lease.cfg",
    bounds: {
      jobs: 1,
      workers: 2,
      maxAttempts: MAX_ATTEMPTS,
    },
    assumptions: [
      "PostgreSQL FOR UPDATE SKIP LOCKED assigns unique monotonic lease tokens per claim",
      "External side-effect ledger row is checked/updated before calling external providers",
      "Workers may pause past lease expiration or crash mid-delivery",
    ],
    initialStates: () => [makeInitialState()],
    actions: [
      ...buildLeaseActions(),
      ...buildEffectAndFinishActions({ unfencedComplete }),
    ],
    invariants: INVARIANTS,
    livenessProperties: LIVENESS,
    allowTerminal: isTerminalState,
  };
}

export const positiveModel = createQuillsJobModel({
  name: "quills-job-worker-lease",
  description:
    "Quills job queue worker lease fencing and external side-effect ledger verifying single external commit, fenced completion, and irreversible terminal states.",
  unfencedComplete: false,
});

export const negativeModel = {
  ...createQuillsJobModel({
    name: "quills-job-unfenced-complete-bug",
    description:
      "Defective variant omitting leaseToken and expiration checks when a stale worker commits or finishes a job after reclaim.",
    unfencedComplete: true,
  }),
  expectedViolation: "FencedCompletionOnly",
  defectDescription:
    "Allows worker 1 with an expired/reclaimed lease to execute external effects or finish the job after worker 2 claimed a new lease.",
};
