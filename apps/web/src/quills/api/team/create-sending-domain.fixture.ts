import type { CreateSendingDomainResponse } from "./create-sending-domain";
export const createSendingDomainFixture = {
  ok: (overrides: Partial<CreateSendingDomainResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        domain: "value",
        status: "pending",
        dnsRecords: [],
        dkimSelector: null,
        provider: null,
        failureReason: null,
        failingSince: null,
        sendsFromPlatform: false,
        verifiedAt: null,
        mailFromLabel: "value",
        dkimMode: "easy",
        signingKeyPending: false,
        autoCheckUntil: null,
        lastCheckedAt: null,
      },
      ...overrides,
    }) satisfies CreateSendingDomainResponse,
  problem: (status: 400 | 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
