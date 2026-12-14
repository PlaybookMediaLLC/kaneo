import type { DeleteAssistantProviderKeysResponse } from "./delete-assistant-provider-keys";
export const deleteAssistantProviderKeysFixture = {
  ok: (overrides: Partial<DeleteAssistantProviderKeysResponse> = {}) =>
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
    }) satisfies DeleteAssistantProviderKeysResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
