import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { HcSynonymsCard } from "./hc-synonyms-card";

describe("HcSynonymsCard", () => {
  it("submits parsed comma-separated synonyms", () => {
    const onCreate = vi.fn().mockResolvedValue(undefined);
    const view = renderComponent(
      <HcSynonymsCard
        items={[]}
        busy={false}
        onCreate={onCreate}
        onDelete={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    fireEvent.change(view.getByLabelText(/Term/i), {
      target: { value: "invoice" },
    });
    fireEvent.change(view.getByLabelText(/Synonyms/i), {
      target: { value: "bill, receipt" },
    });
    fireEvent.click(view.getByRole("button", { name: /Add/i }));
    expect(onCreate).toHaveBeenCalledWith("invoice", ["bill", "receipt"]);
  });
});
