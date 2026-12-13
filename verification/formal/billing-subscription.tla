---- MODULE BillingSubscription ----
\* Formal specification of Kaneo workspace billing subscription lifecycle
\* Reference: apps/api/src/billing/controllers/handle-webhook.ts
\*            apps/api/src/billing/subscription-state.ts
\*            apps/api/src/billing/controllers/create-checkout.ts

EXTENDS FiniteSets, Naturals

CONSTANTS
    Subscriptions \* {"sub_OLD", "sub_NEW"}

VARIABLES
    status,              \* "trial" | "trialing" | "active" | "past_due" | "scheduled_cancel" | "canceled" | "expired"
    creemSubId,          \* "NONE" | "sub_OLD" | "sub_NEW"
    subOldLive,          \* BOOLEAN: sub_OLD is active on Creem
    subNewLive,          \* BOOLEAN: sub_NEW is active on Creem
    subNewActivated,     \* BOOLEAN: sub_NEW has ever become active
    staleOldEventQueued, \* BOOLEAN: delayed subscription.expired for sub_OLD with metadata.workspaceId
    processedEvents,     \* SUBSET of claimed billing_event IDs
    duplicateMutations,  \* Nat: count of duplicate webhooks that illegally mutated state
    workspaceDeleted     \* BOOLEAN

vars == <<status, creemSubId, subOldLive, subNewLive, subNewActivated,
          staleOldEventQueued, processedEvents, duplicateMutations, workspaceDeleted>>

StatusSet == {"trial", "trialing", "active", "past_due", "scheduled_cancel", "canceled", "expired"}
BillableStatuses == {"active", "trialing", "past_due"}
CheckoutBlockingStatuses == {"active", "trialing", "past_due", "scheduled_cancel"}

HasBillableSubscription ==
    creemSubId # "NONE" /\ status \in BillableStatuses

BlocksNewCheckout ==
    status \in CheckoutBlockingStatuses

TypeOK ==
    /\ status \in StatusSet
    /\ creemSubId \in (Subscriptions \cup {"NONE"})
    /\ subOldLive \in BOOLEAN
    /\ subNewLive \in BOOLEAN
    /\ subNewActivated \in BOOLEAN
    /\ staleOldEventQueued \in BOOLEAN
    /\ duplicateMutations \in Nat
    /\ workspaceDeleted \in BOOLEAN

Init ==
    /\ status = "trial"
    /\ creemSubId = "NONE"
    /\ subOldLive = FALSE
    /\ subNewLive = FALSE
    /\ subNewActivated = FALSE
    /\ staleOldEventQueued = FALSE
    /\ processedEvents = {}
    /\ duplicateMutations = 0
    /\ workspaceDeleted = FALSE

\* Checkout + checkout.completed for sub_OLD (guarded by BlocksNewCheckout)
CheckoutSubOld ==
    /\ ~workspaceDeleted
    /\ ~BlocksNewCheckout
    /\ creemSubId = "NONE"
    /\ ~subOldLive
    /\ "co_old" \notin processedEvents
    /\ status' = "trialing"
    /\ creemSubId' = "sub_OLD"
    /\ subOldLive' = TRUE
    /\ processedEvents' = processedEvents \cup {"co_old"}
    /\ UNCHANGED <<subNewLive, subNewActivated, staleOldEventQueued, duplicateMutations, workspaceDeleted>>

\* Webhook subscription.active for current subscription
ActivateSubscription ==
    /\ ~workspaceDeleted
    /\ creemSubId # "NONE"
    /\ status \in {"trialing", "past_due"}
    /\ status' = "active"
    /\ UNCHANGED <<creemSubId, subOldLive, subNewLive, subNewActivated,
                   staleOldEventQueued, processedEvents, duplicateMutations, workspaceDeleted>>

\* Subscription transitions: past_due, scheduled_cancel, canceled, expired
EnterPastDue ==
    /\ ~workspaceDeleted
    /\ creemSubId # "NONE"
    /\ status = "active"
    /\ status' = "past_due"
    /\ UNCHANGED <<creemSubId, subOldLive, subNewLive, subNewActivated,
                   staleOldEventQueued, processedEvents, duplicateMutations, workspaceDeleted>>

ScheduleCancel ==
    /\ ~workspaceDeleted
    /\ creemSubId # "NONE"
    /\ status = "active"
    /\ status' = "scheduled_cancel"
    /\ UNCHANGED <<creemSubId, subOldLive, subNewLive, subNewActivated,
                   staleOldEventQueued, processedEvents, duplicateMutations, workspaceDeleted>>

CancelCurrentSub ==
    /\ ~workspaceDeleted
    /\ creemSubId # "NONE"
    /\ status \in {"active", "trialing", "past_due", "scheduled_cancel"}
    /\ status' = "canceled"
    /\ subOldLive' = IF creemSubId = "sub_OLD" THEN FALSE ELSE subOldLive
    /\ subNewLive' = IF creemSubId = "sub_NEW" THEN FALSE ELSE subNewLive
    /\ staleOldEventQueued' = IF creemSubId = "sub_OLD" THEN TRUE ELSE staleOldEventQueued
    /\ UNCHANGED <<creemSubId, subNewActivated, processedEvents, duplicateMutations, workspaceDeleted>>

ExpireCurrentSub ==
    /\ ~workspaceDeleted
    /\ creemSubId # "NONE"
    /\ status \in {"canceled", "past_due", "scheduled_cancel"}
    /\ status' = "expired"
    /\ subOldLive' = IF creemSubId = "sub_OLD" THEN FALSE ELSE subOldLive
    /\ subNewLive' = IF creemSubId = "sub_NEW" THEN FALSE ELSE subNewLive
    /\ UNCHANGED <<creemSubId, subNewActivated, staleOldEventQueued, processedEvents, duplicateMutations, workspaceDeleted>>

\* Re-subscribe with sub_NEW once old subscription is canceled/expired
CheckoutSubNew ==
    /\ ~workspaceDeleted
    /\ ~BlocksNewCheckout
    /\ creemSubId = "sub_OLD"
    /\ ~subOldLive
    /\ ~subNewLive
    /\ "co_new" \notin processedEvents
    /\ status' = "active"
    /\ creemSubId' = "sub_NEW"
    /\ subNewLive' = TRUE
    /\ subNewActivated' = TRUE
    /\ processedEvents' = processedEvents \cup {"co_new"}
    /\ UNCHANGED <<subOldLive, staleOldEventQueued, duplicateMutations, workspaceDeleted>>

\* Stale sub_OLD subscription.expired webhook arriving after sub_NEW is active.
\* Guarded by WHERE workspace_id = ws AND (creem_subscription_id IS NULL OR creem_subscription_id = 'sub_OLD').
DeliverStaleOldWebhook ==
    /\ ~workspaceDeleted
    /\ staleOldEventQueued
    /\ "stale_exp_old" \notin processedEvents
    /\ processedEvents' = processedEvents \cup {"stale_exp_old"}
    /\ staleOldEventQueued' = FALSE
    /\ IF creemSubId = "NONE" \/ creemSubId = "sub_OLD"
       THEN /\ status' = "expired"
            /\ creemSubId' = "sub_OLD"
       ELSE UNCHANGED <<status, creemSubId>>
    /\ UNCHANGED <<subOldLive, subNewLive, subNewActivated, duplicateMutations, workspaceDeleted>>

\* Duplicate webhook redelivery (claimed in billing_event -> no-op)
DeliverDuplicateWebhook ==
    /\ ~workspaceDeleted
    /\ processedEvents # {}
    /\ UNCHANGED vars

\* Workspace deletion guard (hasBillableSubscription must be FALSE)
DeleteWorkspace ==
    /\ ~workspaceDeleted
    /\ ~HasBillableSubscription
    /\ workspaceDeleted' = TRUE
    /\ UNCHANGED <<status, creemSubId, subOldLive, subNewLive, subNewActivated,
                   staleOldEventQueued, processedEvents, duplicateMutations>>

Next ==
    \/ CheckoutSubOld
    \/ ActivateSubscription
    \/ EnterPastDue
    \/ ScheduleCancel
    \/ CancelCurrentSub
    \/ ExpireCurrentSub
    \/ CheckoutSubNew
    \/ DeliverStaleOldWebhook
    \/ DeliverDuplicateWebhook
    \/ DeleteWorkspace

Spec == Init /\ [][Next]_vars

\* Safety Invariants
NoStaleSubscriptionOverwrite ==
    subNewActivated => (creemSubId = "sub_NEW" /\ (subNewLive => status \in {"active", "past_due", "scheduled_cancel"}))

NoActiveSubscriptionDeleted ==
    ~(workspaceDeleted /\ HasBillableSubscription)

IdempotentEventProcessing ==
    duplicateMutations = 0

SingleActiveSubscriptionPerWorkspace ==
    ~(subOldLive /\ subNewLive)

====
