import { it, expect, vi } from "vite-plus/test";
import { act } from "@testing-library/react";
import { renderQuillsHook } from "../../test/render";
import { useIntake } from "./use-intake";
it("discards previous answers after changing ticket type", () => {
  const first = {
    name: "Billing",
    slug: "billing",
    id: "a",
    isDefault: true,
    fields: [],
  };
  const second = { ...first, id: "b", isDefault: false };
  const { result } = renderQuillsHook(
    () => useIntake([first, second], vi.fn()),
    {},
  );
  act(() => result.current.change("secret", "Private"));
  act(() => result.current.select("b"));
  expect(result.current.type?.id).toBe("b");
  expect(result.current.answers.size).toBe(0);
});
