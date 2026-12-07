const USER_IDS = [0, 1, 2];

function makeInitialState() {
  return {
    bootstrapped: false,
    users: [
      { role: "user", status: "active" },
      { role: "user", status: "active" },
      { role: "user", status: "active" },
    ],
    advisoryLock: null,
    lockTarget: null,
    guardUsedBanned: false,
  };
}

function activeAdminCount(users, excludeIdx = -1) {
  return users.filter(
    (u, idx) =>
      idx !== excludeIdx && u.role === "admin" && u.status === "active",
  ).length;
}

function hasOtherInstanceAdmin(users, excludeIdx, countBannedAdmins) {
  const realCount = activeAdminCount(users, excludeIdx);
  if (!countBannedAdmins) {
    return { allowed: realCount > 0, usedBanned: false };
  }
  const buggyCount = users.filter(
    (u, idx) =>
      idx !== excludeIdx && u.role === "admin" && u.status !== "deleted",
  ).length;
  return {
    allowed: buggyCount > 0,
    usedBanned: realCount === 0 && buggyCount > 0,
  };
}

function updateUser(users, idx, patch) {
  return users.map((u, i) => (i === idx ? { ...u, ...patch } : u));
}

function buildBootstrapAndPromoteActions() {
  return [
    {
      name: "Bootstrap",
      next: (s) => {
        if (s.bootstrapped || s.advisoryLock !== null) return [];
        return [
          {
            ...s,
            bootstrapped: true,
            users: updateUser(s.users, 0, { role: "admin" }),
          },
        ];
      },
    },
    {
      name: "PromoteAdmin",
      next: (s) => {
        if (!s.bootstrapped || s.advisoryLock !== null) return [];
        const results = [];
        for (const u of USER_IDS) {
          if (s.users[u].status === "active" && s.users[u].role === "user") {
            results.push({
              label: `PromoteAdmin(u${u + 1})`,
              state: { ...s, users: updateUser(s.users, u, { role: "admin" }) },
            });
          }
        }
        return results;
      },
    },
  ];
}

function buildDemoteActions(countBannedAdmins) {
  return [
    {
      name: "BeginSerializedDemote",
      next: (s) => {
        if (!s.bootstrapped || s.advisoryLock !== null) return [];
        const results = [];
        for (const u of USER_IDS) {
          if (s.users[u].role === "admin" && s.users[u].status !== "deleted") {
            results.push({
              label: `BeginSerializedDemote(u${u + 1})`,
              state: { ...s, advisoryLock: "tx_demote", lockTarget: u },
            });
          }
        }
        return results;
      },
    },
    {
      name: "CommitSerializedDemote",
      next: (s) => {
        if (s.advisoryLock !== "tx_demote") return [];
        const u = s.lockTarget;
        const guard = hasOtherInstanceAdmin(s.users, u, countBannedAdmins);
        const nextUsers = guard.allowed
          ? updateUser(s.users, u, { role: "user" })
          : s.users;
        return [
          {
            label: `CommitSerializedDemote(u${u + 1})`,
            state: {
              ...s,
              users: nextUsers,
              advisoryLock: null,
              lockTarget: null,
              guardUsedBanned: s.guardUsedBanned || guard.usedBanned,
            },
          },
        ];
      },
    },
  ];
}

function buildBanActions(countBannedAdmins) {
  return [
    {
      name: "BeginSerializedBan",
      next: (s) => {
        if (!s.bootstrapped || s.advisoryLock !== null) return [];
        const results = [];
        for (const u of USER_IDS) {
          if (s.users[u].status === "active") {
            results.push({
              label: `BeginSerializedBan(u${u + 1})`,
              state: { ...s, advisoryLock: "tx_ban", lockTarget: u },
            });
          }
        }
        return results;
      },
    },
    {
      name: "CommitSerializedBan",
      next: (s) => {
        if (s.advisoryLock !== "tx_ban") return [];
        const u = s.lockTarget;
        const isAdmin = s.users[u].role === "admin";
        const guard = isAdmin
          ? hasOtherInstanceAdmin(s.users, u, countBannedAdmins)
          : { allowed: true, usedBanned: false };
        const nextUsers = guard.allowed
          ? updateUser(s.users, u, { status: "banned" })
          : s.users;
        return [
          {
            label: `CommitSerializedBan(u${u + 1})`,
            state: {
              ...s,
              users: nextUsers,
              advisoryLock: null,
              lockTarget: null,
              guardUsedBanned: s.guardUsedBanned || guard.usedBanned,
            },
          },
        ];
      },
    },
  ];
}

function buildReactivateAndDeleteActions(countBannedAdmins) {
  return [
    {
      name: "ReactivateUser",
      next: (s) => {
        if (!s.bootstrapped || s.advisoryLock !== null) return [];
        const results = [];
        for (const u of USER_IDS) {
          if (s.users[u].status === "banned") {
            results.push({
              label: `ReactivateUser(u${u + 1})`,
              state: {
                ...s,
                users: updateUser(s.users, u, { status: "active" }),
              },
            });
          }
        }
        return results;
      },
    },
    {
      name: "DeleteUser",
      next: (s) => {
        if (!s.bootstrapped || s.advisoryLock !== null) return [];
        const results = [];
        for (const u of USER_IDS) {
          if (s.users[u].status === "deleted") continue;
          const isAdmin = s.users[u].role === "admin";
          const guard = isAdmin
            ? hasOtherInstanceAdmin(s.users, u, countBannedAdmins)
            : { allowed: true, usedBanned: false };
          if (!guard.allowed) continue;
          results.push({
            label: `DeleteUser(u${u + 1})`,
            state: {
              ...s,
              users: updateUser(s.users, u, {
                role: "user",
                status: "deleted",
              }),
              guardUsedBanned: s.guardUsedBanned || guard.usedBanned,
            },
          });
        }
        return results;
      },
    },
  ];
}

function buildAdminRoleActions(countBannedAdmins) {
  return [
    ...buildBootstrapAndPromoteActions(),
    ...buildDemoteActions(countBannedAdmins),
  ];
}

function buildBanAndDeleteActions(countBannedAdmins) {
  return [
    ...buildBanActions(countBannedAdmins),
    ...buildReactivateAndDeleteActions(countBannedAdmins),
  ];
}

const INVARIANTS = [
  {
    name: "AtLeastOneActiveAdminAfterBootstrap",
    check: (s) => !s.bootstrapped || activeAdminCount(s.users) >= 1,
  },
  {
    name: "BannedAdminNotCountedAsActive",
    check: (s) =>
      !s.guardUsedBanned &&
      s.users.every((u) => !(u.status === "banned" && u.status === "active")),
  },
];

const LIVENESS = [
  {
    name: "AdvisoryLockAlwaysReleases",
    kind: "alwaysCanReach",
    from: (s) => s.advisoryLock !== null,
    target: (s) => s.advisoryLock === null,
  },
];

function createInstanceAdminModel({ name, description, countBannedAdmins }) {
  return {
    name,
    description,
    tlaSpec: "verification/formal/instance-admin-safety.tla",
    tlaConfig: "verification/formal/instance-admin-safety.cfg",
    bounds: {
      users: 3,
      roles: ["user", "admin"],
      statuses: ["active", "banned", "deleted"],
    },
    assumptions: [
      "pg_advisory_xact_lock(2026, 1732) serializes concurrent admin removal and deactivation transactions",
      "Bootstrap promotes user 1 to active instance admin before admin mutations run",
    ],
    initialStates: () => [makeInitialState()],
    actions: [
      ...buildAdminRoleActions(countBannedAdmins),
      ...buildBanAndDeleteActions(countBannedAdmins),
    ],
    invariants: INVARIANTS,
    livenessProperties: LIVENESS,
    allowTerminal: () => false,
  };
}

export const positiveModel = createInstanceAdminModel({
  name: "instance-admin-safety",
  description:
    "Kaneo instance admin safety model verifying at least one active unbanned admin remains after bootstrap under advisory-locked demotion, ban, reactivation, and deletion.",
  countBannedAdmins: false,
});

export const negativeModel = {
  ...createInstanceAdminModel({
    name: "instance-admin-banned-count-bug",
    description:
      "Defective variant counting banned admins in hasOtherInstanceAdmin.",
    countBannedAdmins: true,
  }),
  expectedViolation: "AtLeastOneActiveAdminAfterBootstrap",
  defectDescription:
    "Counts banned admins as active in hasOtherInstanceAdmin, allowing the last active unbanned admin to be demoted, banned, or deleted.",
};
