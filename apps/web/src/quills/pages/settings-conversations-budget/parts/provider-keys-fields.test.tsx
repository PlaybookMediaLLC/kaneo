import { describe, expect, it } from "vite-plus/test";
import { z } from "zod";
import { renderComponent } from "../../../test/render";
import { PortalForm } from "../../../ui/portal-form";
import {
  ProviderKeysFields,
  type ProviderKeysDraft,
} from "./provider-keys-fields";

const schema = z.object({
  providerName: z.string(),
  apiKey: z.string(),
  baseUrl: z.string(),
  chatModel: z.string(),
  embeddingModel: z.string(),
});

describe("ProviderKeysFields", () => {
  it("renders all provider key inputs with initial values", () => {
    const draft: ProviderKeysDraft = {
      providerName: "OpenAI",
      apiKey: "",
      baseUrl: "https://api.openai.com/v1",
      chatModel: "gpt-4o",
      embeddingModel: "text-embedding-3-small",
    };
    const view = renderComponent(
      <PortalForm<ProviderKeysDraft>
        schema={schema}
        defaultValues={draft}
        submitKey="ai-studio.budget.saveKey"
        onSubmit={async () => undefined}
      >
        {(form) => <ProviderKeysFields id="pk" form={form} />}
      </PortalForm>,
    );
    expect(view.getByLabelText("Provider name")).toHaveValue("OpenAI");
    expect(view.getByLabelText("API key (write-only)")).toHaveAttribute(
      "type",
      "password",
    );
    expect(view.getByLabelText("Base URL (optional HTTPS)")).toHaveValue(
      "https://api.openai.com/v1",
    );
    expect(view.getByLabelText("Chat model (optional)")).toHaveValue("gpt-4o");
    expect(view.getByLabelText("Embedding model (optional)")).toHaveValue(
      "text-embedding-3-small",
    );
  });
});
