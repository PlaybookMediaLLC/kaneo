import { it, expect, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { useCommandPaletteStore } from "../../ui/upstream";
import { useInboxCommands } from "./use-inbox-commands";
function Commands({ run }: { run: () => void }) {
  useInboxCommands([{ key: "s", label: "Status", run }]);
  return null;
}
it("dispatches to the current conversation and clears the palette after unmount", () => {
  const original = vi.fn(),
    next = vi.fn();
  const view = renderComponent(<Commands run={original} />);
  const item = useCommandPaletteStore.getState().inboxCommands![0]!;
  view.rerender(<Commands run={next} />);
  item.onRun();
  expect(next).toHaveBeenCalledOnce();
  expect(original).not.toHaveBeenCalled();
  view.unmount();
  expect(useCommandPaletteStore.getState().inboxCommands).toBeUndefined();
});
