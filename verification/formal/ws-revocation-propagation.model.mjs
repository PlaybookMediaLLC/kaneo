function makeModel({ name, recheckOnOpen }) {
  const initialStates = () => [
    {
      memberActive: true,
      upgradeApproved: false,
      socketOpen: false,
      revocationPending: false,
      leakedAfterRevoke: false,
    },
  ];

  const actions = [
    {
      name: "ApproveUpgrade",
      next: (s) =>
        s.memberActive && !s.upgradeApproved && !s.socketOpen
          ? [
              {
                label: "ApproveUpgrade",
                state: { ...s, upgradeApproved: true },
              },
            ]
          : [],
    },
    {
      name: "RevokeAccess",
      next: (s) =>
        s.memberActive
          ? [
              {
                label: "RevokeAccess",
                state: { ...s, memberActive: false, revocationPending: true },
              },
            ]
          : [],
    },
    {
      name: "CompleteUpgradeSafe",
      next: (s) => {
        if (!s.upgradeApproved || s.socketOpen) return [];
        const allowOpen = recheckOnOpen ? s.memberActive : true;
        return [
          {
            label: recheckOnOpen
              ? "CompleteUpgradeSafe"
              : "CompleteUpgradeToctouBug",
            state: { ...s, upgradeApproved: false, socketOpen: allowOpen },
          },
        ];
      },
    },
    {
      name: "DeliverRevocation",
      next: (s) =>
        s.revocationPending
          ? [
              {
                label: "DeliverRevocation",
                state: { ...s, socketOpen: false, revocationPending: false },
              },
            ]
          : [],
    },
    {
      name: "BroadcastEvent",
      next: (s) => {
        if (!s.socketOpen) return [];
        const leaked = !s.memberActive && !s.revocationPending;
        if (leaked && !s.leakedAfterRevoke) {
          return [
            {
              label: "BroadcastEventLeak",
              state: { ...s, leakedAfterRevoke: true },
            },
          ];
        }
        return !s.broadcastSeen
          ? [{ label: "BroadcastEvent", state: { ...s, broadcastSeen: true } }]
          : [];
      },
    },
    {
      name: "DisconnectSocket",
      next: (s) =>
        s.socketOpen
          ? [{ label: "DisconnectSocket", state: { ...s, socketOpen: false } }]
          : [],
    },
  ];

  return {
    name,
    tlaSpec: "verification/formal/ws-revocation-propagation.tla",
    tlaConfig: "verification/formal/ws-revocation-propagation.cfg",
    bounds: { nodes: 2, sockets: 1 },
    assumptions: [
      "Revocation pub/sub eventually delivers to every connected node.",
      "Safe onOpen re-checks active workspace/project membership before socket registration.",
    ],
    initialStates,
    actions,
    allowTerminal: (s) =>
      !s.memberActive && !s.revocationPending && !s.socketOpen,
    invariants: [
      {
        name: "NoPostRevocationLeak",
        check: (s) => !s.leakedAfterRevoke,
      },
      {
        name: "NoOpenSocketAfterSettledRevocation",
        check: (s) =>
          !(!s.memberActive && !s.revocationPending && s.socketOpen),
      },
    ],
  };
}

export const positiveModel = makeModel({
  name: "ws-revocation-propagation",
  recheckOnOpen: true,
});

export const negativeModel = {
  ...makeModel({
    name: "ws-revocation-toctou-bug",
    recheckOnOpen: false,
  }),
  expectedViolation: "NoOpenSocketAfterSettledRevocation",
  defectDescription:
    "Skipping membership re-validation on WebSocket onOpen allows a pre-approved upgrade to open AFTER revocation settles.",
};
