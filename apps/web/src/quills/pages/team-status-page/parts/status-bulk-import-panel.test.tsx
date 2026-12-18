import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { StatusBulkImportPanel } from "./status-bulk-import-panel";

describe("StatusBulkImportPanel", () => {
  it("updates textarea and triggers bulk import", () => {
    const onChange = vi.fn();
    const onImport = vi.fn();
    const view = renderComponent(
      <StatusBulkImportPanel
        value="a@example.com"
        busy={false}
        onChange={onChange}
        onImport={onImport}
      />,
    );
    fireEvent.change(view.getByLabelText(/Subscriber emails/i), {
      target: { value: "a@example.com\nb@example.com" },
    });
    expect(onChange).toHaveBeenCalledWith("a@example.com\nb@example.com");
    fireEvent.click(view.getByRole("button", { name: /Import subscribers/i }));
    expect(onImport).toHaveBeenCalledTimes(1);
  });
});
