import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { StatusSubscribersCard } from "./status-subscribers-card";

describe("StatusSubscribersCard", () => {
  it("triggers CSV export on click", () => {
    const onExportCsv = vi.fn();
    const view = renderComponent(
      <StatusSubscribersCard
        subscribers={[]}
        search=""
        addBusy={false}
        importBusy={false}
        onSearchChange={() => {}}
        onAdd={vi.fn().mockResolvedValue(undefined)}
        onBulkImport={vi.fn().mockResolvedValue(undefined)}
        onExportCsv={onExportCsv}
        onRemove={() => {}}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: /Export CSV/i }));
    expect(onExportCsv).toHaveBeenCalledTimes(1);
  });
});
