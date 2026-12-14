import { describe } from "vite-plus/test";
import { describeFormContract } from "../../../test/contracts";
import { renderComponent } from "../../../test/render";
import { ProviderKeysForm, type ProviderKeysInput } from "./provider-keys-form";

const provider = {
  hasCustomKey: false,
  providerName: "OpenAI",
  baseUrl: null,
  chatModel: null,
  embeddingModel: null,
};

describe("ProviderKeysForm", () => {
  describeFormContract<ProviderKeysInput>({
    render: (onSubmit) =>
      renderComponent(
        <ProviderKeysForm provider={provider} onSubmit={onSubmit} />,
      ),
    fieldName: "API key (write-only)",
    issuePath: "apiKey",
    submitName: "Save provider key",
    validValue: "sk-valid-key-123456",
    expectedValues: {
      providerName: "OpenAI",
      apiKey: "sk-valid-key-123456",
    },
    invalidValue: "short",
  });
});
