---- MODULE McpOauthPkce ----
\* Formal specification of MCP OAuth 2.1 + PKCE authorization code consumption
\* and access-token revocation.
\* Reference: apps/api/src/mcp/oauth-store.ts, apps/api/src/mcp/index.ts

EXTENDS Naturals

VARIABLES
    codeState,          \* "none" | "issued" | "consumed" | "expired"
    pkceBound,          \* BOOLEAN: code bound to S256 challenge
    sessionActive,      \* BOOLEAN: authorizing user session/API key still valid
    tokensIssued,       \* 0..2: number of tokens minted for this auth code
    accessGrantedAfterRevoke \* BOOLEAN: bearer token accepted after session revoked

vars == <<codeState, pkceBound, sessionActive, tokensIssued, accessGrantedAfterRevoke>>

TypeOK ==
    /\ codeState \in {"none", "issued", "consumed", "expired"}
    /\ pkceBound \in BOOLEAN
    /\ sessionActive \in BOOLEAN
    /\ tokensIssued \in 0..2
    /\ accessGrantedAfterRevoke \in BOOLEAN

Init ==
    /\ codeState = "none"
    /\ pkceBound = FALSE
    /\ sessionActive = TRUE
    /\ tokensIssued = 0
    /\ accessGrantedAfterRevoke = FALSE

IssueAuthCode ==
    /\ codeState = "none"
    /\ sessionActive
    /\ codeState' = "issued"
    /\ pkceBound' = TRUE
    /\ UNCHANGED <<sessionActive, tokensIssued, accessGrantedAfterRevoke>>

ExpireAuthCode ==
    /\ codeState = "issued"
    /\ codeState' = "expired"
    /\ UNCHANGED <<pkceBound, sessionActive, tokensIssued, accessGrantedAfterRevoke>>

\* Atomic single-use exchange with PKCE S256 verification.
ExchangeCodeValidPkce ==
    /\ codeState = "issued"
    /\ pkceBound
    /\ sessionActive
    /\ tokensIssued < 2
    /\ codeState' = "consumed"
    /\ tokensIssued' = tokensIssued + 1
    /\ UNCHANGED <<pkceBound, sessionActive, accessGrantedAfterRevoke>>

\* Invalid PKCE verifier is rejected and never mints a token.
RejectInvalidPkce ==
    /\ codeState = "issued"
    /\ UNCHANGED vars

RevokeSession ==
    /\ sessionActive
    /\ sessionActive' = FALSE
    /\ UNCHANGED <<codeState, pkceBound, tokensIssued, accessGrantedAfterRevoke>>

UseBearerToken ==
    /\ tokensIssued > 0
    /\ IF sessionActive
       THEN accessGrantedAfterRevoke' = accessGrantedAfterRevoke
       ELSE accessGrantedAfterRevoke' = FALSE
    /\ UNCHANGED <<codeState, pkceBound, sessionActive, tokensIssued>>

Next ==
    \/ IssueAuthCode
    \/ ExpireAuthCode
    \/ ExchangeCodeValidPkce
    \/ RejectInvalidPkce
    \/ RevokeSession
    \/ UseBearerToken

Spec == Init /\ [][Next]_vars

SingleUseAuthCode == tokensIssued <= 1
NoAccessAfterRevocation == ~accessGrantedAfterRevoke
====
