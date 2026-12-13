const TASKS = [0, 1];
const ALL_EFFECTS = ["event", "provider"];

function makeInitialState() {
  return {
    rootStatus: "active",
    taskCopies: [true, false],
    outbox: [null, null],
    workerActive: false,
    reassignedWhilePending: false,
    rowDeletedWithEffects: false,
  };
}

function replaceAt(arr, idx, value) {
  return arr.map((item, i) => (i === idx ? value : item));
}

function buildAssignmentActions({ disablePendingTrigger }) {
  return [
    {
      name: "AssignLabel",
      next: (s) => {
        if (s.rootStatus === "deleted") return [];
        const results = [];
        for (const t of TASKS) {
          if (s.taskCopies[t]) continue;
          const blocked =
            s.rootStatus === "pending_deletion" || s.outbox[t] !== null;
          if (blocked && !disablePendingTrigger) continue;
          results.push({
            label: `AssignLabel(t${t + 1})`,
            state: {
              ...s,
              taskCopies: replaceAt(s.taskCopies, t, true),
              reassignedWhilePending: s.reassignedWhilePending || blocked,
            },
          });
        }
        return results;
      },
    },
    {
      name: "DeleteTaskCopyDirectly",
      next: (s) => {
        if (s.rootStatus !== "active") return [];
        const results = [];
        for (const t of TASKS) {
          if (!s.taskCopies[t] || s.outbox[t] !== null) continue;
          results.push({
            label: `DeleteTaskCopyDirectly(t${t + 1})`,
            state: {
              ...s,
              taskCopies: replaceAt(s.taskCopies, t, false),
              outbox: replaceAt(s.outbox, t, [...ALL_EFFECTS]),
            },
          });
        }
        return results;
      },
    },
  ];
}

function buildStartAndStageActions() {
  return [
    {
      name: "StartRootDeletion",
      next: (s) =>
        s.rootStatus === "active"
          ? [
              {
                label: "StartRootDeletion",
                state: {
                  ...s,
                  rootStatus: "pending_deletion",
                  workerActive: true,
                },
              },
            ]
          : [],
    },
    {
      name: "StageTaskCopyToOutbox",
      next: (s) => {
        if (s.rootStatus !== "pending_deletion" || !s.workerActive) return [];
        const results = [];
        for (const t of TASKS) {
          if (!s.taskCopies[t] || s.outbox[t] !== null) continue;
          results.push({
            label: `StageTaskCopyToOutbox(t${t + 1})`,
            state: {
              ...s,
              taskCopies: replaceAt(s.taskCopies, t, false),
              outbox: replaceAt(s.outbox, t, [...ALL_EFFECTS]),
            },
          });
        }
        return results;
      },
    },
  ];
}

function buildCrashAndFinalizeActions() {
  return [
    {
      name: "WorkerCrash",
      next: (s) =>
        s.rootStatus === "pending_deletion" && s.workerActive
          ? [{ label: "WorkerCrash", state: { ...s, workerActive: false } }]
          : [],
    },
    {
      name: "ResumeDeletion",
      next: (s) =>
        s.rootStatus === "pending_deletion" && !s.workerActive
          ? [{ label: "ResumeDeletion", state: { ...s, workerActive: true } }]
          : [],
    },
    {
      name: "DeleteRoot",
      next: (s) => {
        if (s.rootStatus !== "pending_deletion" || !s.workerActive) return [];
        const anyCopy = s.taskCopies.some(Boolean);
        const anyOutbox = s.outbox.some((row) => row !== null);
        if (anyCopy || anyOutbox) return [];
        return [
          {
            label: "DeleteRoot",
            state: { ...s, rootStatus: "deleted", workerActive: false },
          },
        ];
      },
    },
  ];
}

function buildRootAndBatchActions() {
  return [...buildStartAndStageActions(), ...buildCrashAndFinalizeActions()];
}

function buildOutboxDrainActions() {
  return [
    {
      name: "ProcessOutboxEffect",
      next: (s) => {
        if (s.rootStatus !== "active" && !s.workerActive) return [];
        const results = [];
        for (const t of TASKS) {
          const effects = s.outbox[t];
          if (!effects || effects.length === 0) continue;
          for (const eff of effects) {
            const remaining = effects.filter((e) => e !== eff);
            results.push({
              label: `ProcessOutboxEffect(t${t + 1},${eff})`,
              state: { ...s, outbox: replaceAt(s.outbox, t, remaining) },
            });
          }
        }
        return results;
      },
    },
    {
      name: "DeleteOutboxRow",
      next: (s) => {
        if (s.rootStatus !== "active" && !s.workerActive) return [];
        const results = [];
        for (const t of TASKS) {
          const effects = s.outbox[t];
          if (!effects || effects.length > 0) continue;
          results.push({
            label: `DeleteOutboxRow(t${t + 1})`,
            state: { ...s, outbox: replaceAt(s.outbox, t, null) },
          });
        }
        return results;
      },
    },
  ];
}

const INVARIANTS = [
  {
    name: "NoReassignWhilePendingDeletion",
    check: (s) =>
      !s.reassignedWhilePending &&
      TASKS.every((t) => !(s.taskCopies[t] && s.outbox[t] !== null)),
  },
  {
    name: "RootDeletedOnlyWhenOutboxEmpty",
    check: (s) =>
      s.rootStatus !== "deleted" ||
      TASKS.every((t) => !s.taskCopies[t] && s.outbox[t] === null),
  },
  {
    name: "EffectsRemovedBeforeRowDeleted",
    check: (s) => !s.rowDeletedWithEffects,
  },
];

const LIVENESS = [
  {
    name: "PendingDeletionCanAlwaysComplete",
    kind: "alwaysCanReach",
    from: (s) => s.rootStatus === "pending_deletion",
    target: (s) => s.rootStatus === "deleted",
  },
];

function createLabelDeletionModel({
  name,
  description,
  disablePendingTrigger,
}) {
  return {
    name,
    description,
    tlaSpec: "verification/formal/label-pending-deletion.tla",
    tlaConfig: "verification/formal/label-pending-deletion.cfg",
    bounds: {
      rootLabels: 1,
      tasks: 2,
      effects: ALL_EFFECTS,
    },
    assumptions: [
      "PostgreSQL trigger guard_pending_label_deletion locks task FOR NO KEY UPDATE and root FOR SHARE",
      "Task copy deletion and label_deletion outbox insertion occur in a single database transaction",
      "Batch deletion may crash at any point and resume via persisted deletion_started_at and outbox rows",
    ],
    initialStates: () => [makeInitialState()],
    actions: [
      ...buildAssignmentActions({ disablePendingTrigger }),
      ...buildRootAndBatchActions(),
      ...buildOutboxDrainActions(),
    ],
    invariants: INVARIANTS,
    livenessProperties: LIVENESS,
    allowTerminal: (s) => s.rootStatus === "deleted",
  };
}

export const positiveModel = createLabelDeletionModel({
  name: "label-pending-deletion",
  description:
    "Kaneo durable label deletion outbox model verifying pending-deletion assignment barrier, effect draining order, crash/resume recovery, and root deletion preconditions.",
  disablePendingTrigger: false,
});

export const negativeModel = {
  ...createLabelDeletionModel({
    name: "label-deletion-reassign-bug",
    description:
      "Defective variant disabling the guard_pending_label_deletion PostgreSQL trigger, permitting task label re-assignment mid-deletion.",
    disablePendingTrigger: true,
  }),
  expectedViolation: "NoReassignWhilePendingDeletion",
  defectDescription:
    "Disables the pending-deletion trigger guard so a task label can be re-assigned while root deletion or outbox draining is still in progress.",
};
