import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import {
  ProjectStatusMapRow,
  type StatusMapRowValue,
} from "./project-status-map-row";

const row: StatusMapRowValue = {
  columnId: "col_done",
  columnName: "Done",
  postStatusId: "ps_1",
  ticketStatusId: "ts_1",
  syncDirection: "both",
  multiTaskPolicy: "all_final",
  reopenOnRegress: true,
};

describe("ProjectStatusMapRow", () => {
  it("toggles reopenOnRegress via accessible checkbox", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <table>
        <tbody>
          <ProjectStatusMapRow
            row={row}
            postStatuses={[{ id: "ps_1", name: "Complete" }]}
            ticketStatuses={[{ id: "ts_1", name: "Closed" }]}
            onChange={onChange}
          />
        </tbody>
      </table>,
    );
    fireEvent.click(
      view.getByRole("checkbox", {
        name: "Reopen completed items when Done moves back",
      }),
    );
    expect(onChange).toHaveBeenCalledWith({ reopenOnRegress: false });
  });
});
