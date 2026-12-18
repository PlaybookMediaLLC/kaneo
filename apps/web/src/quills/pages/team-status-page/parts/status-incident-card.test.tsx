import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { listStatusIncidentsFixture } from "../../../api/team/list-status-incidents.fixture";
import { renderComponent } from "../../../test/render";
import { StatusIncidentCard } from "./status-incident-card";

describe("StatusIncidentCard", () => {
  it("renders incident details and triggers post update", () => {
    const onPostUpdate = vi.fn();
    const incident = listStatusIncidentsFixture.ok().incidents[0];
    if (!incident) return;
    const view = renderComponent(
      <StatusIncidentCard
        incident={incident}
        startBusy={false}
        onStartNow={() => {}}
        onPostUpdate={onPostUpdate}
        onDelete={() => {}}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: /Post update/i }));
    expect(onPostUpdate).toHaveBeenCalledTimes(1);
  });
});
