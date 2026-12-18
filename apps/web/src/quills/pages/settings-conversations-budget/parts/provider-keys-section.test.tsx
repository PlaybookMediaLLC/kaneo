import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { ProviderKeysSection } from "./provider-keys-section";

describe("ProviderKeysSection", () => {
  it("shows Managed AI and the form when no custom key is stored", () => {
    const view = renderComponent(
      <ProviderKeysSection
        provider={{
          hasCustomKey: false,
          providerName: null,
          baseUrl: null,
          chatModel: null,
          embeddingModel: null,
        }}
        canManage={true}
        removing={false}
        onSaveKey={vi.fn(async () => undefined)}
        onRemoveKey={vi.fn(async () => undefined)}
      />,
    );
    expect(view.getByText("Provider key")).toBeInTheDocument();
    expect(view.getAllByText("Managed AI")).toHaveLength(1);
    expect(view.getByLabelText("Provider name")).toBeInTheDocument();
  });

  it("toggles replace form and opens confirmation dialog when removing a custom key", async () => {
    const onRemoveKey = vi.fn(async () => undefined);
    const view = renderComponent(
      <ProviderKeysSection
        provider={{
          hasCustomKey: true,
          providerName: "OpenAI",
          baseUrl: "https://api.openai.com/v1",
          chatModel: "gpt-4o",
          embeddingModel: null,
        }}
        canManage={true}
        removing={false}
        onSaveKey={vi.fn(async () => undefined)}
        onRemoveKey={onRemoveKey}
      />,
    );
    expect(view.getByText("OpenAI")).toBeInTheDocument();
    expect(view.queryByLabelText("API key (write-only)")).toBeNull();
    fireEvent.click(view.getByRole("button", { name: "Replace key" }));
    expect(view.getByLabelText("API key (write-only)")).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: "Cancel" }));
    expect(view.queryByLabelText("API key (write-only)")).toBeNull();

    fireEvent.click(view.getByRole("button", { name: "Remove key" }));
    expect(
      await view.findByText("Remove custom provider key?"),
    ).toBeInTheDocument();
  });
});
