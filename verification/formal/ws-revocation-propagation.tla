---- MODULE WsRevocationPropagation ----
\* Formal specification of WebSocket authorization, upgrade TOCTOU re-validation,
\* and cross-node revocation propagation.
\* Reference: apps/api/src/ws/routes.ts, apps/api/src/ws/index.ts

EXTENDS Naturals

VARIABLES
    memberActive,        \* BOOLEAN: user still authorized for workspace/project
    upgradeApproved,     \* BOOLEAN: pre-upgrade auth check passed
    socketOpen,          \* BOOLEAN: WebSocket registered in connection registry
    revocationPending,   \* BOOLEAN: Redis pub/sub revocation message in flight
    leakedAfterRevoke    \* BOOLEAN: unauthorized message delivered after revocation

vars == <<memberActive, upgradeApproved, socketOpen, revocationPending, leakedAfterRevoke>>

TypeOK ==
    /\ memberActive \in BOOLEAN
    /\ upgradeApproved \in BOOLEAN
    /\ socketOpen \in BOOLEAN
    /\ revocationPending \in BOOLEAN
    /\ leakedAfterRevoke \in BOOLEAN

Init ==
    /\ memberActive = TRUE
    /\ upgradeApproved = FALSE
    /\ socketOpen = FALSE
    /\ revocationPending = FALSE
    /\ leakedAfterRevoke = FALSE

\* Pre-upgrade HTTP authorization succeeds while member is active.
ApproveUpgrade ==
    /\ memberActive
    /\ ~upgradeApproved
    /\ ~socketOpen
    /\ upgradeApproved' = TRUE
    /\ UNCHANGED <<memberActive, socketOpen, revocationPending, leakedAfterRevoke>>

\* Membership or API key is revoked; revocation broadcast queued across nodes.
RevokeAccess ==
    /\ memberActive
    /\ memberActive' = FALSE
    /\ revocationPending' = TRUE
    /\ UNCHANGED <<upgradeApproved, socketOpen, leakedAfterRevoke>>

\* Safe onOpen: re-validates membership before registering the socket (prevents TOCTOU).
CompleteUpgradeSafe ==
    /\ upgradeApproved
    /\ ~socketOpen
    /\ IF memberActive
       THEN /\ socketOpen' = TRUE
            /\ upgradeApproved' = FALSE
       ELSE /\ socketOpen' = FALSE
            /\ upgradeApproved' = FALSE
    /\ UNCHANGED <<memberActive, revocationPending, leakedAfterRevoke>>

\* Deliver Redis pub/sub revocation message to close any open socket.
DeliverRevocation ==
    /\ revocationPending
    /\ socketOpen' = FALSE
    /\ revocationPending' = FALSE
    /\ UNCHANGED <<memberActive, upgradeApproved, leakedAfterRevoke>>

\* Broadcast event to open socket only if member is still active (checked on fanout).
BroadcastEvent ==
    /\ socketOpen
    /\ IF ~memberActive /\ ~revocationPending
       THEN leakedAfterRevoke' = TRUE
       ELSE leakedAfterRevoke' = leakedAfterRevoke
    /\ UNCHANGED <<memberActive, upgradeApproved, socketOpen, revocationPending>>

\* Socket disconnects cleanly before or after revocation.
DisconnectSocket ==
    /\ socketOpen
    /\ socketOpen' = FALSE
    /\ UNCHANGED <<memberActive, upgradeApproved, revocationPending, leakedAfterRevoke>>

Next ==
    \/ ApproveUpgrade
    \/ RevokeAccess
    \/ CompleteUpgradeSafe
    \/ DeliverRevocation
    \/ BroadcastEvent
    \/ DisconnectSocket

Spec == Init /\ [][Next]_vars /\ WF_vars(DeliverRevocation)

NoPostRevocationLeak == ~leakedAfterRevoke
NoOpenSocketAfterSettledRevocation == (~memberActive /\ ~revocationPending) => ~socketOpen
====
