import type { SetAssistantProviderKeysResponse } from "./set-assistant-provider-keys";
export const setAssistantProviderKeysFixture = {
  ok: (overrides: Partial<SetAssistantProviderKeysResponse> = {}) =>
    ({
      ...{
        provider: {
          hasCustomKey: false,
          providerName: null,
          baseUrl: null,
          chatModel: null,
          embeddingModel: null,
        },
      },
      ...overrides,
    }) satisfies SetAssistantProviderKeysResponse,
  problem: (status: 400 | 401 | 403 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
