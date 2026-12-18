import { useTypeEditor } from "./use-type-editor";
import { teamElement, renderQuillsHook } from "../../test/render";
import { act } from "@testing-library/react";
import { it, vi, expect } from "vite-plus/test";
it("starts new fields empty and visible", async () => {
  const { result } = renderQuillsHook(() => useTypeEditor(undefined, vi.fn()), {
    wrapper: ({ children }) => teamElement(<>{children}</>),
  });
  act(() => result.current.add());
  expect(result.current.invalid).toBe(true);
  expect(result.current.fields[0]?.visibleToCustomer).toBe(true);
});
