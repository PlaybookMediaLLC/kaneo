import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { StatusGroupCard } from "./status-group-card";

describe("StatusGroupCard", () => {
  it("renders group heading and components", () => {
    const view = renderComponent(
      <StatusGroupCard
        title="Core"
        components={[]}
        allComponentIds={[]}
        canManage
        onStatusChange={() => {}}
        onMoveComponent={() => {}}
        onDeleteComponent={() => {}}
      />,
    );
    expect(view.getByText("Core")).toBeInTheDocument();
  });
});
