import { fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { shortcutRegistry, parseBinding } from "../../ui/upstream";
import { ShortcutHelp } from "./shortcut-help";

it("keeps unrelated commands out of inbox search and filters by key", async () => {
  const unregister = shortcutRegistry.register({
    id: "global-example",
    scope: "global",
    bindings: [parseBinding("s")],
    listing: { category: "inbox", label: "Unrelated", keys: ["S"] },
    handler: vi.fn(),
  });
  const unbind = shortcutRegistry.register({
    id: "quills-inbox-action",
    scope: "view",
    bindings: [parseBinding("j")],
    listing: { category: "inbox", label: "Next", keys: ["J"] },
    handler: vi.fn(),
  });
  try {
    const ui = renderComponent(<ShortcutHelp dismiss={vi.fn()} />);
    const input = await ui.findByLabelText("Search shortcuts");
    expect(ui.queryByText("Unrelated")).toBeNull();
    fireEvent.change(input, { target: { value: " j " } });
    expect(ui.getByText("Next")).toBeVisible();
    fireEvent.change(input, { target: { value: "missing" } });
    expect(ui.getByRole("status")).toBeVisible();
  } finally {
    unregister();
    unbind();
  }
});
