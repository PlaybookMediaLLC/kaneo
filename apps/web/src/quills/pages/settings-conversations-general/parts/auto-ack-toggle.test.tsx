import { renderComponent, teamElement } from "../../../test/render";
import { expect, it } from "vite-plus/test";
import { AutoAckToggle } from "./auto-ack-toggle";
it("keeps acknowledgement editing out of read-only settings", () => {
  const view = renderComponent(
    teamElement(<AutoAckToggle workspaceId="workspace_1" autoAck={true} />, {
      manageSettings: false,
    }),
  );
  expect(view.queryByRole("link")).toBeNull();
  expect(view.getByRole("switch")).toHaveAttribute("aria-disabled", "true");
});
