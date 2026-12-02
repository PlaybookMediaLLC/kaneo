import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import {
  ProjectStatusMapTable,
  type StatusMapRowValue,
} from "./project-status-map-table";

const rows: StatusMapRowValue[] = [
  {
    columnId: "col_done",
    columnName: "Done",
    postStatusId: "ps_complete",
    ticketStatusId: "ts_closed",
    syncDirection: "both",
    multiTaskPolicy: "all_final",
    reopenOnRegress: true,
  },
];

describe("ProjectStatusMapTable", () => {
  it("renders accessible column controls and toggles reopenOnRegress", () => {
    const onChangeRow = vi.fn();
    const view = renderComponent(
      <ProjectStatusMapTable
        rows={rows}
        postStatuses={[{ id: "ps_complete", name: "Complete" }]}
        ticketStatuses={[{ id: "ts_closed", name: "Closed" }]}
        onChangeRow={onChangeRow}
      />,
    );
    expect(view.getByRole("rowheader", { name: "Done" })).toBeVisible();
    const checkbox = view.getByRole("checkbox", {
      name: "Reopen completed items when Done moves back",
    });
    expect(checkbox).toBeChecked();
    fireEvent.click(checkbox);
    expect(onChangeRow).toHaveBeenCalledWith(0, { reopenOnRegress: false });
  });
});
