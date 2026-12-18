import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { listStatusIncidentsFixture } from "../../../api/team/list-status-incidents.fixture";
import { renderComponent } from "../../../test/render";
import { StatusUpdateDialog } from "./status-update-dialog";

describe("StatusUpdateDialog", () => {
  it("posts a timeline update", () => {
    const onPost = vi.fn().mockResolvedValue(undefined);
    const incident = listStatusIncidentsFixture.ok().incidents[0];
    if (!incident) return;
    const view = renderComponent(
      <StatusUpdateDialog
        incident={incident}
        busy={false}
        onClose={() => {}}
        onPost={onPost}
      />,
    );
    fireEvent.change(view.getByLabelText(/Update message/i), {
      target: { value: "Mitigated the issue." },
    });
    fireEvent.click(view.getByRole("button", { name: /Post update/i }));
    expect(onPost).toHaveBeenCalledWith(
      expect.objectContaining({
        incidentId: incident.id,
        body: "Mitigated the issue.",
      }),
    );
  });
});
