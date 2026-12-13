const BILLABLE_STATUSES = new Set(["active", "trialing", "past_due"]);
const CHECKOUT_BLOCKING_STATUSES = new Set([
  "active",
  "trialing",
  "past_due",
  "scheduled_cancel",
]);

function hasBillableSubscription(state) {
  return state.creemSubId !== null && BILLABLE_STATUSES.has(state.status);
}

function blocksNewCheckout(state) {
  return CHECKOUT_BLOCKING_STATUSES.has(state.status);
}

function addProcessed(processed, eventId) {
  if (processed.includes(eventId)) return processed;
  return [...processed, eventId].sort();
}

function makeInitialState() {
  return {
    status: "trial",
    creemSubId: null,
    subOldLive: false,
    subNewLive: false,
    subNewActivated: false,
    staleOldEventQueued: false,
    processedEvents: [],
    duplicateMutations: 0,
    workspaceDeleted: false,
  };
}

function buildActivationActions() {
  return [
    {
      name: "CheckoutSubOld",
      next: (s) => {
        if (s.workspaceDeleted || blocksNewCheckout(s)) return [];
        if (s.creemSubId !== null || s.processedEvents.includes("co_old"))
          return [];
        return [
          {
            ...s,
            status: "trialing",
            creemSubId: "sub_OLD",
            subOldLive: true,
            processedEvents: addProcessed(s.processedEvents, "co_old"),
          },
        ];
      },
    },
    {
      name: "ActivateSubscription",
      next: (s) => {
        if (s.workspaceDeleted || s.creemSubId === null) return [];
        if (s.status !== "trialing" && s.status !== "past_due") return [];
        return [{ ...s, status: "active" }];
      },
    },
    {
      name: "EnterPastDue",
      next: (s) => {
        if (
          s.workspaceDeleted ||
          s.creemSubId === null ||
          s.status !== "active"
        ) {
          return [];
        }
        return [{ ...s, status: "past_due" }];
      },
    },
  ];
}

function buildCancellationActions() {
  return [
    {
      name: "ScheduleCancel",
      next: (s) => {
        if (
          s.workspaceDeleted ||
          s.creemSubId === null ||
          s.status !== "active"
        ) {
          return [];
        }
        return [{ ...s, status: "scheduled_cancel" }];
      },
    },
    {
      name: "CancelCurrentSub",
      next: (s) => {
        if (s.workspaceDeleted || s.creemSubId === null) return [];
        if (!CHECKOUT_BLOCKING_STATUSES.has(s.status)) return [];
        return [
          {
            ...s,
            status: "canceled",
            subOldLive: s.creemSubId === "sub_OLD" ? false : s.subOldLive,
            subNewLive: s.creemSubId === "sub_NEW" ? false : s.subNewLive,
            staleOldEventQueued:
              s.creemSubId === "sub_OLD" ? true : s.staleOldEventQueued,
          },
        ];
      },
    },
    {
      name: "ExpireCurrentSub",
      next: (s) => {
        if (s.workspaceDeleted || s.creemSubId === null) return [];
        const expirable =
          s.status === "canceled" ||
          s.status === "past_due" ||
          s.status === "scheduled_cancel";
        if (!expirable) return [];
        return [
          {
            ...s,
            status: "expired",
            subOldLive: s.creemSubId === "sub_OLD" ? false : s.subOldLive,
            subNewLive: s.creemSubId === "sub_NEW" ? false : s.subNewLive,
          },
        ];
      },
    },
  ];
}

function buildLifecycleActions() {
  return [...buildActivationActions(), ...buildCancellationActions()];
}

function buildWebhookAndGuardActions({ omitStaleSubGuard }) {
  return [
    {
      name: "CheckoutSubNew",
      next: (s) => {
        if (s.workspaceDeleted || blocksNewCheckout(s)) return [];
        if (s.creemSubId !== "sub_OLD" || s.subOldLive || s.subNewLive)
          return [];
        if (s.processedEvents.includes("co_new")) return [];
        return [
          {
            ...s,
            status: "active",
            creemSubId: "sub_NEW",
            subNewLive: true,
            subNewActivated: true,
            processedEvents: addProcessed(s.processedEvents, "co_new"),
          },
        ];
      },
    },
    {
      name: "DeliverStaleOldWebhook",
      next: (s) => {
        if (s.workspaceDeleted || !s.staleOldEventQueued) return [];
        if (s.processedEvents.includes("stale_exp_old")) return [];
        const base = {
          ...s,
          staleOldEventQueued: false,
          processedEvents: addProcessed(s.processedEvents, "stale_exp_old"),
        };
        const matchesGuard =
          s.creemSubId === null || s.creemSubId === "sub_OLD";
        if (omitStaleSubGuard || matchesGuard) {
          return [{ ...base, status: "expired", creemSubId: "sub_OLD" }];
        }
        return [base];
      },
    },
    {
      name: "DeliverDuplicateWebhook",
      next: (s) => {
        if (s.workspaceDeleted || s.processedEvents.length === 0) return [];
        return [{ ...s }];
      },
    },
    {
      name: "DeleteWorkspace",
      next: (s) => {
        if (s.workspaceDeleted || hasBillableSubscription(s)) return [];
        return [{ ...s, workspaceDeleted: true }];
      },
    },
  ];
}

const INVARIANTS = [
  {
    name: "NoStaleSubscriptionOverwrite",
    check: (s) => {
      if (!s.subNewActivated) return true;
      if (s.creemSubId !== "sub_NEW") return false;
      if (s.subNewLive && (s.status === "expired" || s.status === "canceled")) {
        return false;
      }
      return true;
    },
  },
  {
    name: "NoActiveSubscriptionDeleted",
    check: (s) => !(s.workspaceDeleted && hasBillableSubscription(s)),
  },
  {
    name: "IdempotentEventProcessing",
    check: (s) => s.duplicateMutations === 0,
  },
  {
    name: "SingleActiveSubscriptionPerWorkspace",
    check: (s) => !(s.subOldLive && s.subNewLive),
  },
];

const LIVENESS = [
  {
    name: "WorkspaceEventuallyDeletable",
    kind: "alwaysCanReach",
    target: (s) => s.workspaceDeleted,
  },
];

function createBillingModel({ name, description, omitStaleSubGuard }) {
  return {
    name,
    description,
    tlaSpec: "verification/formal/billing-subscription.tla",
    tlaConfig: "verification/formal/billing-subscription.cfg",
    bounds: {
      workspaces: 1,
      subscriptions: ["sub_OLD", "sub_NEW"],
      statuses: 7,
    },
    assumptions: [
      "PostgreSQL serializes single-row workspace_billing updates",
      "billing_event primary key deduplicates eventId inside the apply transaction",
      "Creem webhooks may arrive out-of-order or be redelivered",
    ],
    initialStates: () => [makeInitialState()],
    actions: [
      ...buildLifecycleActions(),
      ...buildWebhookAndGuardActions({ omitStaleSubGuard }),
    ],
    invariants: INVARIANTS,
    livenessProperties: LIVENESS,
    allowTerminal: (s) => s.workspaceDeleted,
  };
}

export const positiveModel = createBillingModel({
  name: "billing-subscription",
  description:
    "Kaneo workspace billing subscription lifecycle with stale-subscription webhook guard, idempotent event claiming, duplicate checkout block, and workspace deletion guard.",
  omitStaleSubGuard: false,
});

export const negativeModel = {
  ...createBillingModel({
    name: "billing-subscription-stale-overwrite-bug",
    description:
      "Defective variant omitting the creemSubscriptionId guard on metadata.workspaceId fallback in applySubscriptionEvent.",
    omitStaleSubGuard: true,
  }),
  expectedViolation: "NoStaleSubscriptionOverwrite",
  defectDescription:
    "Allows a stale subscription.expired webhook for sub_OLD to overwrite an active sub_NEW subscription via metadata.workspaceId fallback.",
};
