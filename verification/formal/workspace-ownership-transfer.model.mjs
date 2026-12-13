const USER_IDS = [0, 1, 2];

function makeInitialState() {
  return {
    users: [
      { member: true, role: "owner", banned: false },
      { member: true, role: "member", banned: false },
      { member: true, role: "limited", banned: false },
    ],
    pendingTransfers: [],
    limitedPromotedOwner: false,
  };
}

function updateUser(users, idx, patch) {
  return users.map((u, i) => (i === idx ? { ...u, ...patch } : u));
}

function cancelIfTarget(pendingTransfers, userIdx) {
  return pendingTransfers.filter((t) => t.to !== userIdx);
}

function isValidTarget(user) {
  return (
    user.member &&
    !user.banned &&
    user.role !== "limited" &&
    user.role !== "owner"
  );
}

function swapOwnerRoles(users, newOwnerIdx) {
  return users.map((u, idx) => {
    if (idx === newOwnerIdx) return { ...u, role: "owner" };
    if (u.role === "owner") return { ...u, role: "admin" };
    return u;
  });
}

function buildInitiateAcceptActions({ omitConfirmRecheck }) {
  return [
    {
      name: "InitiateTransfer",
      next: (s) => {
        if (s.pendingTransfers.length > 0) return [];
        const results = [];
        for (const from of USER_IDS) {
          const sender = s.users[from];
          if (!sender.member || sender.role !== "owner" || sender.banned)
            continue;
          for (const to of USER_IDS) {
            if (from === to || !isValidTarget(s.users[to])) continue;
            results.push({
              label: `InitiateTransfer(u${from + 1}->u${to + 1})`,
              state: { ...s, pendingTransfers: [{ from, to, expired: false }] },
            });
          }
        }
        return results;
      },
    },
    {
      name: "AcceptTransfer",
      next: (s) => {
        if (s.pendingTransfers.length !== 1) return [];
        const t = s.pendingTransfers[0];
        if (t.expired) return [];
        const sender = s.users[t.from];
        const target = s.users[t.to];
        const senderValid = sender.member && sender.role === "owner";
        const targetValid =
          target.member && !target.banned && target.role !== "limited";
        if (!senderValid || (!omitConfirmRecheck && !targetValid)) {
          return [
            {
              label: "AcceptTransferRejected",
              state: { ...s, pendingTransfers: [] },
            },
          ];
        }
        return [
          {
            label: `AcceptTransfer(u${t.to + 1})`,
            state: {
              ...s,
              users: swapOwnerRoles(s.users, t.to),
              pendingTransfers: [],
              limitedPromotedOwner:
                s.limitedPromotedOwner || target.role === "limited",
            },
          },
        ];
      },
    },
  ];
}

function buildResolveTransferActions() {
  return [
    {
      name: "DeclineTransfer",
      next: (s) =>
        s.pendingTransfers.length === 1
          ? [
              {
                label: "DeclineTransfer",
                state: { ...s, pendingTransfers: [] },
              },
            ]
          : [],
    },
    {
      name: "CancelTransfer",
      next: (s) =>
        s.pendingTransfers.length === 1
          ? [{ label: "CancelTransfer", state: { ...s, pendingTransfers: [] } }]
          : [],
    },
    {
      name: "ExpireTransfer",
      next: (s) => {
        if (s.pendingTransfers.length !== 1 || s.pendingTransfers[0].expired) {
          return [];
        }
        return [
          {
            label: "ExpireTransfer",
            state: {
              ...s,
              pendingTransfers: [{ ...s.pendingTransfers[0], expired: true }],
            },
          },
        ];
      },
    },
    {
      name: "ReapExpiredTransfer",
      next: (s) =>
        s.pendingTransfers.length === 1 && s.pendingTransfers[0].expired
          ? [
              {
                label: "ReapExpiredTransfer",
                state: { ...s, pendingTransfers: [] },
              },
            ]
          : [],
    },
  ];
}

function buildBanAndRemovalActions() {
  return [
    {
      name: "BanNonOwner",
      next: (s) =>
        USER_IDS.filter(
          (u) =>
            s.users[u].member &&
            s.users[u].role !== "owner" &&
            !s.users[u].banned,
        ).map((u) => ({
          label: `BanNonOwner(u${u + 1})`,
          state: { ...s, users: updateUser(s.users, u, { banned: true }) },
        })),
    },
    {
      name: "UnbanUser",
      next: (s) =>
        USER_IDS.filter((u) => s.users[u].banned).map((u) => ({
          label: `UnbanUser(u${u + 1})`,
          state: { ...s, users: updateUser(s.users, u, { banned: false }) },
        })),
    },
    {
      name: "RemoveMember",
      next: (s) =>
        USER_IDS.filter(
          (u) => s.users[u].member && s.users[u].role !== "owner",
        ).map((u) => ({
          label: `RemoveMember(u${u + 1})`,
          state: {
            ...s,
            users: updateUser(s.users, u, { member: false }),
            pendingTransfers: cancelIfTarget(s.pendingTransfers, u),
          },
        })),
    },
    {
      name: "ReaddMember",
      next: (s) =>
        USER_IDS.filter((u) => !s.users[u].member).map((u) => ({
          label: `ReaddMember(u${u + 1})`,
          state: {
            ...s,
            users: updateUser(s.users, u, { member: true, role: "member" }),
          },
        })),
    },
  ];
}

function buildRoleChangeActions() {
  return [
    {
      name: "DemoteToLimited",
      next: (s) =>
        USER_IDS.filter(
          (u) =>
            s.users[u].member &&
            (s.users[u].role === "member" || s.users[u].role === "admin"),
        ).map((u) => ({
          label: `DemoteToLimited(u${u + 1})`,
          state: {
            ...s,
            users: updateUser(s.users, u, { role: "limited" }),
            pendingTransfers: cancelIfTarget(s.pendingTransfers, u),
          },
        })),
    },
    {
      name: "PromoteFromLimited",
      next: (s) =>
        USER_IDS.filter(
          (u) => s.users[u].member && s.users[u].role === "limited",
        ).map((u) => ({
          label: `PromoteFromLimited(u${u + 1})`,
          state: { ...s, users: updateUser(s.users, u, { role: "member" }) },
        })),
    },
  ];
}

function buildTransferActions(opts) {
  return [
    ...buildInitiateAcceptActions(opts),
    ...buildResolveTransferActions(),
  ];
}

function buildMembershipActions() {
  return [...buildBanAndRemovalActions(), ...buildRoleChangeActions()];
}

const INVARIANTS = [
  {
    name: "AtLeastOneWorkspaceOwner",
    check: (s) =>
      s.users.filter((u) => u.member && u.role === "owner").length >= 1,
  },
  {
    name: "AtMostOnePendingTransfer",
    check: (s) => s.pendingTransfers.length <= 1,
  },
  {
    name: "NoBannedOrLimitedOwner",
    check: (s) =>
      !s.limitedPromotedOwner &&
      s.users.every((u) => u.role !== "owner" || (u.member && !u.banned)),
  },
];

const LIVENESS = [
  {
    name: "PendingTransferResolvable",
    kind: "alwaysCanReach",
    from: (s) => s.pendingTransfers.length > 0,
    target: (s) => s.pendingTransfers.length === 0,
  },
];

function createOwnershipTransferModel({
  name,
  description,
  omitConfirmRecheck,
}) {
  return {
    name,
    description,
    tlaSpec: "verification/formal/workspace-ownership-transfer.tla",
    tlaConfig: "verification/formal/workspace-ownership-transfer.cfg",
    bounds: {
      users: 3,
      roles: ["owner", "admin", "member", "limited"],
      maxPendingTransfers: 1,
    },
    assumptions: [
      "lockWorkspace serializes transfer initiation, acceptance, and membership mutations",
      "Unique partial index allows at most one pending transfer per workspace",
      "Global account bans may occur out-of-band between transfer initiation and confirmation",
    ],
    initialStates: () => [makeInitialState()],
    actions: [
      ...buildTransferActions({ omitConfirmRecheck }),
      ...buildMembershipActions(),
    ],
    invariants: INVARIANTS,
    livenessProperties: LIVENESS,
    allowTerminal: () => false,
  };
}

export const positiveModel = createOwnershipTransferModel({
  name: "workspace-ownership-transfer",
  description:
    "Kaneo workspace ownership transfer model verifying owner preservation, single pending transfer, and confirm-time re-validation of recipient membership, role, and ban state.",
  omitConfirmRecheck: false,
});

export const negativeModel = {
  ...createOwnershipTransferModel({
    name: "workspace-ownership-unchecked-race-bug",
    description:
      "Defective variant omitting recipient ban/removal re-validation at transfer confirmation time.",
    omitConfirmRecheck: true,
  }),
  expectedViolation: "NoBannedOrLimitedOwner",
  defectDescription:
    "Omits confirm-time recipient account re-validation, allowing a user banned after transfer initiation to confirm and become workspace owner.",
};
