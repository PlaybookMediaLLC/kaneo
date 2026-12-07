---- MODULE InstanceAdminSafety ----
\* Formal specification of Kaneo instance admin last-admin safety invariant
\* Reference: apps/api/src/utils/has-other-instance-admin.ts
\*            apps/api/src/admin/controllers/deactivate-user.ts
\*            apps/api/src/admin/controllers/delete-user.ts
\*            apps/api/src/admin/controllers/update-user.ts

EXTENDS FiniteSets, Naturals

CONSTANTS
    Users \* {1, 2, 3}

VARIABLES
    bootstrapped,     \* BOOLEAN: initial instance admin has been promoted
    role,             \* [Users -> {"user", "admin"}]
    status,           \* [Users -> {"active", "banned", "deleted"}]
    advisoryLock,     \* "NONE" | "tx_demote" | "tx_ban"
    lockTarget,       \* 0 | Users
    guardUsedBanned   \* BOOLEAN: TRUE if a guard erroneously counted a banned admin as active

vars == <<bootstrapped, role, status, advisoryLock, lockTarget, guardUsedBanned>>

ActiveAdmins ==
    {u \in Users : role[u] = "admin" /\ status[u] = "active"}

OtherActiveAdmins(exclude) ==
    {u \in Users : u # exclude /\ role[u] = "admin" /\ status[u] = "active"}

HasOtherInstanceAdmin(exclude) ==
    Cardinality(OtherActiveAdmins(exclude)) > 0

TypeOK ==
    /\ bootstrapped \in BOOLEAN
    /\ role \in [Users -> {"user", "admin"}]
    /\ status \in [Users -> {"active", "banned", "deleted"}]
    /\ advisoryLock \in {"NONE", "tx_demote", "tx_ban"}
    /\ lockTarget \in (Users \cup {0})
    /\ guardUsedBanned \in BOOLEAN

Init ==
    /\ bootstrapped = FALSE
    /\ role = [u \in Users |-> "user"]
    /\ status = [u \in Users |-> "active"]
    /\ advisoryLock = "NONE"
    /\ lockTarget = 0
    /\ guardUsedBanned = FALSE

Bootstrap ==
    /\ ~bootstrapped
    /\ advisoryLock = "NONE"
    /\ bootstrapped' = TRUE
    /\ role' = [role EXCEPT ![1] = "admin"]
    /\ UNCHANGED <<status, advisoryLock, lockTarget, guardUsedBanned>>

PromoteAdmin(u) ==
    /\ bootstrapped
    /\ advisoryLock = "NONE"
    /\ status[u] = "active"
    /\ role[u] = "user"
    /\ role' = [role EXCEPT ![u] = "admin"]
    /\ UNCHANGED <<bootstrapped, status, advisoryLock, lockTarget, guardUsedBanned>>

\* Acquire pg_advisory_xact_lock(2026, 1732) to serialize concurrent mutual demotion/deactivation
BeginSerializedDemote(u) ==
    /\ bootstrapped
    /\ advisoryLock = "NONE"
    /\ role[u] = "admin"
    /\ status[u] # "deleted"
    /\ advisoryLock' = "tx_demote"
    /\ lockTarget' = u
    /\ UNCHANGED <<bootstrapped, role, status, guardUsedBanned>>

CommitSerializedDemote ==
    /\ advisoryLock = "tx_demote"
    /\ LET u == lockTarget IN
       /\ IF HasOtherInstanceAdmin(u)
          THEN role' = [role EXCEPT ![u] = "user"]
          ELSE UNCHANGED role
    /\ advisoryLock' = "NONE"
    /\ lockTarget' = 0
    /\ UNCHANGED <<bootstrapped, status, guardUsedBanned>>

BeginSerializedBan(u) ==
    /\ bootstrapped
    /\ advisoryLock = "NONE"
    /\ status[u] = "active"
    /\ advisoryLock' = "tx_ban"
    /\ lockTarget' = u
    /\ UNCHANGED <<bootstrapped, role, status, guardUsedBanned>>

CommitSerializedBan ==
    /\ advisoryLock = "tx_ban"
    /\ LET u == lockTarget IN
       /\ IF role[u] # "admin" \/ HasOtherInstanceAdmin(u)
          THEN status' = [status EXCEPT ![u] = "banned"]
          ELSE UNCHANGED status
    /\ advisoryLock' = "NONE"
    /\ lockTarget' = 0
    /\ UNCHANGED <<bootstrapped, role, guardUsedBanned>>

ReactivateUser(u) ==
    /\ bootstrapped
    /\ advisoryLock = "NONE"
    /\ status[u] = "banned"
    /\ status' = [status EXCEPT ![u] = "active"]
    /\ UNCHANGED <<bootstrapped, role, advisoryLock, lockTarget, guardUsedBanned>>

DeleteUser(u) ==
    /\ bootstrapped
    /\ advisoryLock = "NONE"
    /\ status[u] # "deleted"
    /\ (role[u] # "admin" \/ HasOtherInstanceAdmin(u))
    /\ status' = [status EXCEPT ![u] = "deleted"]
    /\ role' = [role EXCEPT ![u] = "user"]
    /\ UNCHANGED <<bootstrapped, advisoryLock, lockTarget, guardUsedBanned>>

Next ==
    \/ Bootstrap
    \/ CommitSerializedDemote
    \/ CommitSerializedBan
    \/ \E u \in Users :
        \/ PromoteAdmin(u)
        \/ BeginSerializedDemote(u)
        \/ BeginSerializedBan(u)
        \/ ReactivateUser(u)
        \/ DeleteUser(u)

Spec == Init /\ [][Next]_vars

\* Safety Invariants
AtLeastOneActiveAdminAfterBootstrap ==
    bootstrapped => Cardinality(ActiveAdmins) >= 1

BannedAdminNotCountedAsActive ==
    /\ ~guardUsedBanned
    /\ \A u \in ActiveAdmins : status[u] = "active"

====
