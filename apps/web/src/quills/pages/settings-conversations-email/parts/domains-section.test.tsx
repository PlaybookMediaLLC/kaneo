import { describe, expect, it } from "vite-plus/test";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { renderComponent } from "../../../test/render";
import { DomainsSection } from "./domains-section";

const teamValue = {
  workspaceId: "workspace_1",
  viewer: { kind: "user" as const, id: "user_1" },
  permissions: {
    read: true,
    create: true,
    update: true,
    delete: true,
    manageSettings: true,
    viewRevenue: true,
    commentInternal: true,
  },
};

describe("DomainsSection", () => {
  it("renders empty state and Add domain action for managers", () => {
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <DomainsSection workspaceId="workspace_1" domains={[]} />
      </TeamRuntimeProvider>,
    );
    expect(view.getByText("No sending domains")).toBeTruthy();
    expect(view.getByRole("button", { name: "Add domain" })).toBeTruthy();
  });
});
