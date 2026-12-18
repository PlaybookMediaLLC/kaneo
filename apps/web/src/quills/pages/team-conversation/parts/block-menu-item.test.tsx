import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { BlockMenuItem } from "./block-menu-item";

it("omits the entire action when there is no sender to block", () => {
  const view = renderComponent(
    <BlockMenuItem blocked={null} label="Block" block={vi.fn()} />,
  );
  expect(view.queryByText("Block")).toBeNull();
  expect(view.queryByRole("separator")).toBeNull();
});
