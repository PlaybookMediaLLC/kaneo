import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { StatusIncidentStatusRow } from "./status-incident-status-row";

describe("StatusIncidentStatusRow", () => {
  it("renders status and impact selectors for incidents", () => {
    const view = renderComponent(
      <StatusIncidentStatusRow
        kind="incident"
        status="investigating"
        impact="major"
        startAt=""
        endAt=""
        onStatusChange={vi.fn()}
        onImpactChange={vi.fn()}
        onStartAtChange={vi.fn()}
        onEndAtChange={vi.fn()}
      />,
    );
    expect(view.getByText("Investigating")).toBeInTheDocument();
    expect(view.getByText("Major")).toBeInTheDocument();
  });

  it("renders scheduled start and end inputs for maintenance", () => {
    const onStartAtChange = vi.fn();
    const view = renderComponent(
      <StatusIncidentStatusRow
        kind="maintenance"
        status="scheduled"
        impact="maintenance"
        startAt=""
        endAt=""
        onStatusChange={vi.fn()}
        onImpactChange={vi.fn()}
        onStartAtChange={onStartAtChange}
        onEndAtChange={vi.fn()}
      />,
    );
    fireEvent.change(view.getByLabelText(/Scheduled start/i), {
      target: { value: "2026-02-01T10:00" },
    });
    expect(onStartAtChange).toHaveBeenCalledWith("2026-02-01T10:00");
  });
});
