---- MODULE WorkspaceOwnershipTransfer ----
\* Formal specification of Kaneo workspace ownership transfer workflow
\* Reference: apps/api/src/workspace/ownership-transfer-service.ts
\*            apps/api/src/workspace/ownership-transfer-confirm.ts
\*            apps/api/src/workspace/ownership-transfer-helpers.ts

EXTENDS FiniteSets, Naturals, Sequences

CONSTANTS
    Users \* {1, 2, 3}

VARIABLES
    member,               \* [Users -> BOOLEAN]
    role,                 \* [Users -> {"owner", "admin", "member", "limited"}]
    banned,               \* [Users -> BOOLEAN]
    pendingTransfers,     \* Seq of [from: Users, to: Users, expired: BOOLEAN]
    limitedPromotedOwner  \* BOOLEAN

vars == <<member, role, banned, pendingTransfers, limitedPromotedOwner>>

Owners ==
    {u \in Users : member[u] /\ role[u] = "owner"}

ValidTarget(u) ==
    /\ member[u]
    /\ ~banned[u]
    /\ role[u] \notin {"limited", "owner"}

TypeOK ==
    /\ member \in [Users -> BOOLEAN]
    /\ role \in [Users -> {"owner", "admin", "member", "limited"}]
    /\ banned \in [Users -> BOOLEAN]
    /\ limitedPromotedOwner \in BOOLEAN

Init ==
    /\ member = [u \in Users |-> TRUE]
    /\ role = [u \in Users |-> IF u = 1 THEN "owner" ELSE IF u = 2 THEN "member" ELSE "limited"]
    /\ banned = [u \in Users |-> FALSE]
    /\ pendingTransfers = <<>>
    /\ limitedPromotedOwner = FALSE

InitiateTransfer(fromU, toU) ==
    /\ fromU # toU
    /\ Len(pendingTransfers) = 0
    /\ member[fromU] /\ role[fromU] = "owner" /\ ~banned[fromU]
    /\ ValidTarget(toU)
    /\ pendingTransfers' = <<[from |-> fromU, to |-> toU, expired |-> FALSE]>>
    /\ UNCHANGED <<member, role, banned, limitedPromotedOwner>>

\* Confirm/accept under lockWorkspace: re-validates recipient membership, role, and ban status
AcceptTransfer ==
    /\ Len(pendingTransfers) = 1
    /\ LET t == Head(pendingTransfers) IN
       /\ ~t.expired
       /\ IF member[t.from] /\ role[t.from] = "owner" /\ member[t.to] /\ ~banned[t.to] /\ role[t.to] # "limited"
          THEN /\ role' = [u \in Users |->
                            IF u = t.to THEN "owner"
                            ELSE IF role[u] = "owner" THEN "admin"
                            ELSE role[u]]
               /\ pendingTransfers' = <<>>
          ELSE /\ UNCHANGED role
               /\ pendingTransfers' = <<>>
    /\ UNCHANGED <<member, banned, limitedPromotedOwner>>

DeclineTransfer ==
    /\ Len(pendingTransfers) = 1
    /\ pendingTransfers' = <<>>
    /\ UNCHANGED <<member, role, banned, limitedPromotedOwner>>

CancelTransfer ==
    /\ Len(pendingTransfers) = 1
    /\ pendingTransfers' = <<>>
    /\ UNCHANGED <<member, role, banned, limitedPromotedOwner>>

ExpireTransfer ==
    /\ Len(pendingTransfers) = 1
    /\ ~Head(pendingTransfers).expired
    /\ LET t == Head(pendingTransfers) IN
       pendingTransfers' = <<[from |-> t.from, to |-> t.to, expired |-> TRUE]>>
    /\ UNCHANGED <<member, role, banned, limitedPromotedOwner>>

ReapExpiredTransfer ==
    /\ Len(pendingTransfers) = 1
    /\ Head(pendingTransfers).expired
    /\ pendingTransfers' = <<>>
    /\ UNCHANGED <<member, role, banned, limitedPromotedOwner>>

\* Global user ban (occurs out-of-band in user table; AcceptTransfer must re-check!)
BanNonOwner(u) ==
    /\ member[u] /\ role[u] # "owner" /\ ~banned[u]
    /\ banned' = [banned EXCEPT ![u] = TRUE]
    /\ UNCHANGED <<member, role, pendingTransfers, limitedPromotedOwner>>

UnbanUser(u) ==
    /\ banned[u]
    /\ banned' = [banned EXCEPT ![u] = FALSE]
    /\ UNCHANGED <<member, role, pendingTransfers, limitedPromotedOwner>>

\* Member removal auto-cancels any pending transfer targeting that member
RemoveMember(u) ==
    /\ member[u] /\ role[u] # "owner"
    /\ member' = [member EXCEPT ![u] = FALSE]
    /\ pendingTransfers' =
        IF Len(pendingTransfers) = 1 /\ Head(pendingTransfers).to = u
        THEN <<>>
        ELSE pendingTransfers
    /\ UNCHANGED <<role, banned, limitedPromotedOwner>>

ReaddMember(u) ==
    /\ ~member[u]
    /\ member' = [member EXCEPT ![u] = TRUE]
    /\ role' = [role EXCEPT ![u] = "member"]
    /\ UNCHANGED <<banned, pendingTransfers, limitedPromotedOwner>>

\* Role change to limited collaborator auto-cancels pending transfer targeting that member
DemoteToLimited(u) ==
    /\ member[u] /\ role[u] \in {"member", "admin"}
    /\ role' = [role EXCEPT ![u] = "limited"]
    /\ pendingTransfers' =
        IF Len(pendingTransfers) = 1 /\ Head(pendingTransfers).to = u
        THEN <<>>
        ELSE pendingTransfers
    /\ UNCHANGED <<member, banned, limitedPromotedOwner>>

PromoteFromLimited(u) ==
    /\ member[u] /\ role[u] = "limited"
    /\ role' = [role EXCEPT ![u] = "member"]
    /\ UNCHANGED <<member, banned, pendingTransfers, limitedPromotedOwner>>

Next ==
    \/ AcceptTransfer
    \/ DeclineTransfer
    \/ CancelTransfer
    \/ ExpireTransfer
    \/ ReapExpiredTransfer
    \/ \E u, v \in Users : InitiateTransfer(u, v)
    \/ \E u \in Users :
        \/ BanNonOwner(u)
        \/ UnbanUser(u)
        \/ RemoveMember(u)
        \/ ReaddMember(u)
        \/ DemoteToLimited(u)
        \/ PromoteFromLimited(u)

Spec == Init /\ [][Next]_vars

\* Safety Invariants
AtLeastOneWorkspaceOwner ==
    Cardinality(Owners) >= 1

AtMostOnePendingTransfer ==
    Len(pendingTransfers) <= 1

NoBannedOrLimitedOwner ==
    /\ ~limitedPromotedOwner
    /\ \A u \in Users : role[u] = "owner" => (member[u] /\ ~banned[u])

====
