import { it, expect } from "vite-plus/test";
import { threadActions } from "./thread-actions";
import { renderComponent } from "../../test/render";
it.each([
  [true, false, true],
  [false, true, true],
  [true, true, false],
] as const)(
  "restricts edits to owned notes %s %s %s",
  (isInternal, mine, write) => {
    const view = renderComponent(threadActions({ isInternal }, mine, write));
    expect(view.queryByRole("button", { name: "Edit note" })).toBeNull();
    if (!write)
      expect(
        view.queryByRole("button", { name: "Message actions" }),
      ).toBeNull();
  },
);
