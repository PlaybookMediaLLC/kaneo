import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { HcTranslationEditor } from "./hc-translation-editor";

describe("HcTranslationEditor", () => {
  it("triggers auto-translate with AI and saves translation", () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onAuto = vi.fn().mockResolvedValue(undefined);
    const view = renderComponent(
      <HcTranslationEditor
        locale="fr"
        translation={null}
        busy={false}
        aiBusy={false}
        onSave={onSave}
        onStatusChange={vi.fn().mockResolvedValue(undefined)}
        onDelete={vi.fn().mockResolvedValue(undefined)}
        onAutoTranslate={onAuto}
      />,
    );
    fireEvent.click(
      view.getByRole("button", { name: /Auto-translate with AI/i }),
    );
    expect(onAuto).toHaveBeenCalledTimes(1);
    fireEvent.change(view.getByLabelText(/Title/i), {
      target: { value: "Bonjour" },
    });
    fireEvent.click(view.getByRole("button", { name: /^Save$/i }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Bonjour" }),
    );
  });
});
