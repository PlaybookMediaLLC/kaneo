import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { listStatusComponentsFixture } from "../../../api/team/list-status-components.fixture";
import { renderComponent } from "../../../test/render";
import { StatusIncidentDialog } from "./status-incident-dialog";

describe("StatusIncidentDialog", () => {
  it("creates an incident with affected components", () => {
    const onCreate = vi.fn().mockResolvedValue(undefined);
    const tree = listStatusComponentsFixture.ok({
      ungrouped: [
        {
          id: "status_component_11jd3kfbf5kznwj47tan9zt24m",
          groupId: null,
          name: "API",
          description: null,
          status: "operational",
          position: 0,
          showUptime: true,
          segmentIds: [],
          createdAt: "2026-10-01T09:00:00.000Z",
          updatedAt: "2026-10-01T09:00:00.000Z",
        },
      ],
    });
    const view = renderComponent(
      <StatusIncidentDialog
        open
        componentsTree={tree}
        templates={[]}
        busy={false}
        onOpenChange={() => {}}
        onCreate={onCreate}
      />,
    );
    fireEvent.change(view.getByLabelText(/Incident title/i), {
      target: { value: "API latency" },
    });
    fireEvent.change(view.getByLabelText(/Update message/i), {
      target: { value: "Investigating elevated latency." },
    });
    fireEvent.click(view.getByRole("button", { name: /Publish/i }));
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "API latency",
        body: "Investigating elevated latency.",
      }),
    );
  });
});
