import { act } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { renderQuillsHook, teamElement } from "../../test/render";
import { mockApi } from "../../test/mock-api";
import { useBulkSelection } from "./use-bulk-selection";

it("retains a failed request for retry but forgets rows removed from the result", async () => {
  const api = mockApi();
  api.fail();
  api.reply({ changedIds: ["b"], failures: [] });
  const rows = ["a", "b"].map((id) => ({ id, label: id }));
  const { result, rerender } = renderQuillsHook(
    (items: typeof rows) => useBulkSelection("conversations", items),
    {
      initialProps: rows,
      wrapper: ({ children }) => teamElement(<>{children}</>),
    },
  );
  act(() => result.current.toggleAll());
  await act(() => result.current.run({ type: "close" }));
  expect([...result.current.selected]).toEqual(["a", "b"]);
  rerender(rows.slice(1));
  expect([...result.current.selected]).toEqual(["b"]);
  rerender(rows);
  expect([...result.current.selected]).toEqual(["b"]);
  await act(() => result.current.run({ type: "close" }));
  expect(
    await api.calls("bulkQuillsUpdateConversations")[1]!.json(),
  ).toMatchObject({ conversationIds: ["b"] });
  expect(result.current.selected.size).toBe(0);
});
