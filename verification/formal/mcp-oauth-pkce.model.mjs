function makeModel({ name, consumeCodeAtomically }) {
  const initialStates = () => [
    {
      codeState: "none",
      pkceBound: false,
      sessionActive: true,
      tokensIssued: 0,
      accessGrantedAfterRevoke: false,
    },
  ];

  const actions = [
    {
      name: "IssueAuthCode",
      next: (s) =>
        s.codeState === "none" && s.sessionActive
          ? [
              {
                label: "IssueAuthCode",
                state: { ...s, codeState: "issued", pkceBound: true },
              },
            ]
          : [],
    },
    {
      name: "ExpireAuthCode",
      next: (s) =>
        s.codeState === "issued"
          ? [{ label: "ExpireAuthCode", state: { ...s, codeState: "expired" } }]
          : [],
    },
    {
      name: "ExchangeCodeValidPkce",
      next: (s) => {
        if (s.codeState !== "issued" || !s.pkceBound || !s.sessionActive)
          return [];
        if (s.tokensIssued >= 2) return [];
        return [
          {
            label: consumeCodeAtomically
              ? "ExchangeCodeSingleUse"
              : "ExchangeCodeReplayBug",
            state: {
              ...s,
              codeState: consumeCodeAtomically ? "consumed" : "issued",
              tokensIssued: s.tokensIssued + 1,
            },
          },
        ];
      },
    },
    {
      name: "RejectInvalidPkce",
      next: (s) =>
        s.codeState === "issued" && !s.invalidPkceRejected
          ? [
              {
                label: "RejectInvalidPkce",
                state: { ...s, invalidPkceRejected: true },
              },
            ]
          : [],
    },
    {
      name: "RevokeSession",
      next: (s) =>
        s.sessionActive
          ? [{ label: "RevokeSession", state: { ...s, sessionActive: false } }]
          : [],
    },
    {
      name: "UseBearerToken",
      next: (s) =>
        s.tokensIssued > 0 && !s.bearerChecked
          ? [
              {
                label: "UseBearerToken",
                state: { ...s, bearerChecked: true },
              },
            ]
          : [],
    },
  ];

  return {
    name,
    tlaSpec: "verification/formal/mcp-oauth-pkce.tla",
    tlaConfig: "verification/formal/mcp-oauth-pkce.cfg",
    bounds: { authCodes: 1, maxTokensTracked: 2 },
    assumptions: [
      "Authorization code exchange validates PKCE S256 verifier and deletes/marks code consumed in one DB transaction.",
    ],
    initialStates,
    actions,
    allowTerminal: (s) =>
      !s.sessionActive ||
      s.codeState === "expired" ||
      s.codeState === "consumed",
    invariants: [
      {
        name: "SingleUseAuthCode",
        check: (s) => s.tokensIssued <= 1,
      },
      {
        name: "NoAccessAfterRevocation",
        check: (s) => !s.accessGrantedAfterRevoke,
      },
    ],
  };
}

export const positiveModel = makeModel({
  name: "mcp-oauth-pkce",
  consumeCodeAtomically: true,
});

export const negativeModel = {
  ...makeModel({
    name: "mcp-oauth-code-replay-bug",
    consumeCodeAtomically: false,
  }),
  expectedViolation: "SingleUseAuthCode",
  defectDescription:
    "Failing to atomically mark/delete an OAuth authorization code on exchange lets a replayed code mint multiple bearer tokens.",
};
