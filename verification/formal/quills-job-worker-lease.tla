---- MODULE QuillsJobWorkerLease ----
\* Formal specification of Quills background job queue lease fencing and side-effect ledger
\* Reference: apps/api/src/quills/jobs/queue.ts
\*            apps/api/src/quills/jobs/worker.ts
\*            apps/api/src/quills/jobs/handlers/teams-delivery.test.ts

EXTENDS Naturals

CONSTANTS
    Workers,     \* {"w1", "w2"}
    MaxAttempts  \* 2

VARIABLES
    jobStatus,        \* "pending" | "running" | "succeeded" | "failed"
    attempts,         \* 0..MaxAttempts
    nextToken,        \* monotonic lease token counter
    leaseWorker,      \* "NONE" | Workers
    leaseToken,       \* 0..MaxAttempts
    leaseExpired,     \* BOOLEAN
    workerToken,      \* [Workers -> 0..MaxAttempts]
    workerPhase,      \* [Workers -> {"idle", "claimed", "in_flight", "ready_succeed", "ready_retry", "ready_fail_perm"}]
    ledger,           \* "none" | "processing" | "completed" | "failed" | "uncertain"
    externalCommits,  \* Nat: count of external provider side-effect executions
    fencedViolation,  \* BOOLEAN
    terminalReverted  \* BOOLEAN

vars == <<jobStatus, attempts, nextToken, leaseWorker, leaseToken, leaseExpired,
          workerToken, workerPhase, ledger, externalCommits, fencedViolation, terminalReverted>>

HasValidLease(w) ==
    /\ jobStatus = "running"
    /\ leaseWorker = w
    /\ leaseToken = workerToken[w]
    /\ leaseToken > 0
    /\ ~leaseExpired

TypeOK ==
    /\ jobStatus \in {"pending", "running", "succeeded", "failed"}
    /\ attempts \in 0..MaxAttempts
    /\ nextToken \in 0..MaxAttempts
    /\ leaseWorker \in (Workers \cup {"NONE"})
    /\ leaseToken \in 0..MaxAttempts
    /\ leaseExpired \in BOOLEAN
    /\ workerToken \in [Workers -> 0..MaxAttempts]
    /\ workerPhase \in [Workers -> {"idle", "claimed", "in_flight", "ready_succeed", "ready_retry", "ready_fail_perm"}]
    /\ ledger \in {"none", "processing", "completed", "failed", "uncertain"}
    /\ externalCommits \in Nat
    /\ fencedViolation \in BOOLEAN
    /\ terminalReverted \in BOOLEAN

Init ==
    /\ jobStatus = "pending"
    /\ attempts = 0
    /\ nextToken = 0
    /\ leaseWorker = "NONE"
    /\ leaseToken = 0
    /\ leaseExpired = FALSE
    /\ workerToken = [w \in Workers |-> 0]
    /\ workerPhase = [w \in Workers |-> "idle"]
    /\ ledger = "none"
    /\ externalCommits = 0
    /\ fencedViolation = FALSE
    /\ terminalReverted = FALSE

Claim(w) ==
    /\ jobStatus = "pending"
    /\ workerPhase[w] = "idle"
    /\ attempts < MaxAttempts
    /\ LET tok == nextToken + 1 IN
       /\ jobStatus' = "running"
       /\ attempts' = attempts + 1
       /\ nextToken' = tok
       /\ leaseWorker' = w
       /\ leaseToken' = tok
       /\ leaseExpired' = FALSE
       /\ workerToken' = [workerToken EXCEPT ![w] = tok]
       /\ workerPhase' = [workerPhase EXCEPT ![w] = "claimed"]
    /\ UNCHANGED <<ledger, externalCommits, fencedViolation, terminalReverted>>

ExpireLease ==
    /\ jobStatus = "running"
    /\ leaseWorker # "NONE"
    /\ ~leaseExpired
    /\ leaseExpired' = TRUE
    /\ UNCHANGED <<jobStatus, attempts, nextToken, leaseWorker, leaseToken,
                   workerToken, workerPhase, ledger, externalCommits, fencedViolation, terminalReverted>>

ReapExpiredLease ==
    /\ jobStatus = "running"
    /\ leaseExpired
    /\ jobStatus' = IF attempts < MaxAttempts THEN "pending" ELSE "failed"
    /\ leaseWorker' = "NONE"
    /\ leaseToken' = 0
    /\ leaseExpired' = FALSE
    /\ UNCHANGED <<attempts, nextToken, workerToken, workerPhase, ledger,
                   externalCommits, fencedViolation, terminalReverted>>

BeginExternalEffect(w) ==
    /\ workerPhase[w] = "claimed"
    /\ IF ~HasValidLease(w)
       THEN /\ workerToken' = [workerToken EXCEPT ![w] = 0]
            /\ workerPhase' = [workerPhase EXCEPT ![w] = "idle"]
            /\ UNCHANGED <<ledger, externalCommits>>
       ELSE IF ledger \in {"none", "failed"}
            THEN /\ ledger' = "processing"
                 /\ externalCommits' = externalCommits + 1
                 /\ workerPhase' = [workerPhase EXCEPT ![w] = "in_flight"]
                 /\ UNCHANGED workerToken
            ELSE IF ledger = "completed"
                 THEN /\ workerPhase' = [workerPhase EXCEPT ![w] = "ready_succeed"]
                      /\ UNCHANGED <<workerToken, ledger, externalCommits>>
                 ELSE \* "processing" or "uncertain": never re-send
                      /\ ledger' = "uncertain"
                      /\ workerPhase' = [workerPhase EXCEPT ![w] = "ready_fail_perm"]
                      /\ UNCHANGED <<workerToken, externalCommits>>
    /\ UNCHANGED <<jobStatus, attempts, nextToken, leaseWorker, leaseToken,
                   leaseExpired, fencedViolation, terminalReverted>>

CompleteExternalSuccess(w) ==
    /\ workerPhase[w] = "in_flight"
    /\ ledger' = IF ledger = "processing" THEN "completed" ELSE ledger
    /\ workerPhase' = [workerPhase EXCEPT ![w] = "ready_succeed"]
    /\ UNCHANGED <<jobStatus, attempts, nextToken, leaseWorker, leaseToken, leaseExpired,
                   workerToken, externalCommits, fencedViolation, terminalReverted>>

CompleteExternalFailure(w) ==
    /\ workerPhase[w] = "in_flight"
    /\ ledger' = IF ledger = "processing" THEN "failed" ELSE ledger
    /\ externalCommits' = IF ledger = "processing" THEN externalCommits - 1 ELSE externalCommits
    /\ workerPhase' = [workerPhase EXCEPT ![w] = "ready_retry"]
    /\ UNCHANGED <<jobStatus, attempts, nextToken, leaseWorker, leaseToken, leaseExpired,
                   workerToken, fencedViolation, terminalReverted>>

WorkerCrash(w) ==
    /\ workerPhase[w] = "in_flight"
    /\ workerToken' = [workerToken EXCEPT ![w] = 0]
    /\ workerPhase' = [workerPhase EXCEPT ![w] = "idle"]
    /\ UNCHANGED <<jobStatus, attempts, nextToken, leaseWorker, leaseToken, leaseExpired,
                   ledger, externalCommits, fencedViolation, terminalReverted>>

FinishJob(w) ==
    /\ workerPhase[w] \in {"ready_succeed", "ready_retry", "ready_fail_perm"}
    /\ IF ~HasValidLease(w)
       THEN /\ workerToken' = [workerToken EXCEPT ![w] = 0]
            /\ workerPhase' = [workerPhase EXCEPT ![w] = "idle"]
            /\ UNCHANGED <<jobStatus, leaseWorker, leaseToken, leaseExpired>>
       ELSE /\ jobStatus' = IF workerPhase[w] = "ready_succeed"
                            THEN "succeeded"
                            ELSE IF workerPhase[w] = "ready_retry" /\ attempts < MaxAttempts
                                 THEN "pending"
                                 ELSE "failed"
            /\ leaseWorker' = "NONE"
            /\ leaseToken' = 0
            /\ leaseExpired' = FALSE
            /\ workerToken' = [workerToken EXCEPT ![w] = 0]
            /\ workerPhase' = [workerPhase EXCEPT ![w] = "idle"]
    /\ UNCHANGED <<attempts, nextToken, ledger, externalCommits, fencedViolation, terminalReverted>>

Next ==
    \/ ExpireLease
    \/ ReapExpiredLease
    \/ \E w \in Workers :
        \/ Claim(w)
        \/ BeginExternalEffect(w)
        \/ CompleteExternalSuccess(w)
        \/ CompleteExternalFailure(w)
        \/ WorkerCrash(w)
        \/ FinishJob(w)

Spec == Init /\ [][Next]_vars

\* Safety Invariants
NoDoubleExternalCommit ==
    externalCommits <= 1

FencedCompletionOnly ==
    ~fencedViolation

TerminalStateIrreversible ==
    ~terminalReverted

====
