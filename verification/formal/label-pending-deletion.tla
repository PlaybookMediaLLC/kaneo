---- MODULE LabelPendingDeletion ----
\* Formal specification of Kaneo durable label deletion outbox and PostgreSQL guard trigger
\* Reference: apps/api/drizzle/0078_durable_label_deletion_effects.sql
\*            apps/api/src/label/controllers/delete-label.ts
\*            apps/api/src/label/complete-label-deletion.ts

EXTENDS FiniteSets

CONSTANTS
    Tasks \* {1, 2}

VARIABLES
    rootStatus,              \* "active" | "pending_deletion" | "deleted"
    taskCopy,                \* [Tasks -> BOOLEAN]
    outboxPresent,           \* [Tasks -> BOOLEAN]
    outboxEffects,           \* [Tasks -> SUBSET {"provider", "event"}]
    workerActive,            \* BOOLEAN: deletion batch request in progress
    reassignedWhilePending,  \* BOOLEAN
    rowDeletedWithEffects    \* BOOLEAN

vars == <<rootStatus, taskCopy, outboxPresent, outboxEffects,
          workerActive, reassignedWhilePending, rowDeletedWithEffects>>

AllEffects == {"provider", "event"}

TypeOK ==
    /\ rootStatus \in {"active", "pending_deletion", "deleted"}
    /\ taskCopy \in [Tasks -> BOOLEAN]
    /\ outboxPresent \in [Tasks -> BOOLEAN]
    /\ outboxEffects \in [Tasks -> SUBSET AllEffects]
    /\ workerActive \in BOOLEAN
    /\ reassignedWhilePending \in BOOLEAN
    /\ rowDeletedWithEffects \in BOOLEAN

Init ==
    /\ rootStatus = "active"
    /\ taskCopy = [t \in Tasks |-> (t = 1)]
    /\ outboxPresent = [t \in Tasks |-> FALSE]
    /\ outboxEffects = [t \in Tasks |-> {}]
    /\ workerActive = FALSE
    /\ reassignedWhilePending = FALSE
    /\ rowDeletedWithEffects = FALSE

\* Guarded by BEFORE INSERT trigger guard_pending_label_deletion():
\* blocks assignment if root is pending_deletion OR label_deletion outbox exists for (task, name).
AssignLabel(t) ==
    /\ rootStatus # "deleted"
    /\ ~taskCopy[t]
    /\ rootStatus # "pending_deletion"
    /\ ~outboxPresent[t]
    /\ taskCopy' = [taskCopy EXCEPT ![t] = TRUE]
    /\ UNCHANGED <<rootStatus, outboxPresent, outboxEffects,
                   workerActive, reassignedWhilePending, rowDeletedWithEffects>>

\* Single-task label unassign/delete while root is active
DeleteTaskCopyDirectly(t) ==
    /\ rootStatus = "active"
    /\ taskCopy[t]
    /\ ~outboxPresent[t]
    /\ taskCopy' = [taskCopy EXCEPT ![t] = FALSE]
    /\ outboxPresent' = [outboxPresent EXCEPT ![t] = TRUE]
    /\ outboxEffects' = [outboxEffects EXCEPT ![t] = AllEffects]
    /\ UNCHANGED <<rootStatus, workerActive, reassignedWhilePending, rowDeletedWithEffects>>

\* Mark root label deletion_started_at (snapshot boundary)
StartRootDeletion ==
    /\ rootStatus = "active"
    /\ rootStatus' = "pending_deletion"
    /\ workerActive' = TRUE
    /\ UNCHANGED <<taskCopy, outboxPresent, outboxEffects,
                   reassignedWhilePending, rowDeletedWithEffects>>

\* Batch stage: atomically delete task copy and insert label_deletion outbox row
StageTaskCopyToOutbox(t) ==
    /\ rootStatus = "pending_deletion"
    /\ workerActive
    /\ taskCopy[t]
    /\ ~outboxPresent[t]
    /\ taskCopy' = [taskCopy EXCEPT ![t] = FALSE]
    /\ outboxPresent' = [outboxPresent EXCEPT ![t] = TRUE]
    /\ outboxEffects' = [outboxEffects EXCEPT ![t] = AllEffects]
    /\ UNCHANGED <<rootStatus, workerActive, reassignedWhilePending, rowDeletedWithEffects>>

\* Drain one pending effect via array_remove(pending_effects, effect)
ProcessOutboxEffect(t, eff) ==
    /\ outboxPresent[t]
    /\ (rootStatus = "active" \/ workerActive)
    /\ eff \in outboxEffects[t]
    /\ outboxEffects' = [outboxEffects EXCEPT ![t] = outboxEffects[t] \ {eff}]
    /\ UNCHANGED <<rootStatus, taskCopy, outboxPresent,
                   workerActive, reassignedWhilePending, rowDeletedWithEffects>>

\* Delete outbox row only after all pending effects have been acknowledged/removed
DeleteOutboxRow(t) ==
    /\ outboxPresent[t]
    /\ (rootStatus = "active" \/ workerActive)
    /\ outboxEffects[t] = {}
    /\ outboxPresent' = [outboxPresent EXCEPT ![t] = FALSE]
    /\ UNCHANGED <<rootStatus, taskCopy, outboxEffects,
                   workerActive, reassignedWhilePending, rowDeletedWithEffects>>

\* Simulate request disconnect or process crash mid-deletion
WorkerCrash ==
    /\ rootStatus = "pending_deletion"
    /\ workerActive
    /\ workerActive' = FALSE
    /\ UNCHANGED <<rootStatus, taskCopy, outboxPresent, outboxEffects,
                   reassignedWhilePending, rowDeletedWithEffects>>

\* Retry DELETE request resumes draining from persisted deletion_started_at + outbox rows
ResumeDeletion ==
    /\ rootStatus = "pending_deletion"
    /\ ~workerActive
    /\ workerActive' = TRUE
    /\ UNCHANGED <<rootStatus, taskCopy, outboxPresent, outboxEffects,
                   reassignedWhilePending, rowDeletedWithEffects>>

\* Finalize root label deletion only when all task copies and outbox rows are gone
DeleteRoot ==
    /\ rootStatus = "pending_deletion"
    /\ workerActive
    /\ \A t \in Tasks : ~taskCopy[t] /\ ~outboxPresent[t]
    /\ rootStatus' = "deleted"
    /\ workerActive' = FALSE
    /\ UNCHANGED <<taskCopy, outboxPresent, outboxEffects,
                   reassignedWhilePending, rowDeletedWithEffects>>

Next ==
    \/ StartRootDeletion
    \/ WorkerCrash
    \/ ResumeDeletion
    \/ DeleteRoot
    \/ \E t \in Tasks :
        \/ AssignLabel(t)
        \/ DeleteTaskCopyDirectly(t)
        \/ StageTaskCopyToOutbox(t)
        \/ DeleteOutboxRow(t)
        \/ \E eff \in AllEffects : ProcessOutboxEffect(t, eff)

Spec == Init /\ [][Next]_vars

\* Safety Invariants
NoReassignWhilePendingDeletion ==
    /\ ~reassignedWhilePending
    /\ \A t \in Tasks : ~(taskCopy[t] /\ outboxPresent[t])

RootDeletedOnlyWhenOutboxEmpty ==
    rootStatus = "deleted" => \A t \in Tasks : ~taskCopy[t] /\ ~outboxPresent[t]

EffectsRemovedBeforeRowDeleted ==
    ~rowDeletedWithEffects

====
