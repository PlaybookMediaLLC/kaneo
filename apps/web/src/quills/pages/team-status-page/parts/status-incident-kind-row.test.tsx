import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { NO_TEMPLATE } from "../status-labels";
import { StatusIncidentKindRow } from "./status-incident-kind-row";

describe("StatusIncidentKindRow", () => {
  it("renders incident type and template selectors", () => {
    const view = renderComponent(
      <StatusIncidentKindRow
        kind="incident"
        templateId={NO_TEMPLATE}
        templates={[
          {
            id: "tpl_1",
            name: "API outage",
            title: "API degraded",
            body: "Investigating",
            impact: "major",
            componentIds: [],
            usageCount: 0,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
        ]}
        onKindChange={vi.fn()}
        onTemplateChange={vi.fn()}
      />,
    );
    expect(view.getByText("Incident")).toBeInTheDocument();
    expect(view.getByText("None")).toBeInTheDocument();
  });
});
