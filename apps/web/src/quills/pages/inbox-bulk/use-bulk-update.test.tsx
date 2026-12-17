import { act } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { renderQuillsHook, teamElement } from "../../test/render";
import { mockApi } from "../../test/mock-api";
import { useBulkUpdate } from "./use-bulk-update";

it("maps ticket assignment and refuses unsupported actions before a request", async () => {
  const api = mockApi();
  api.reply({ items: [] });
  const { result } = renderQuillsHook(() => useBulkUpdate("tickets"), {
    wrapper: ({ children }) => teamElement(<>{children}</>),
  });
  await expect(
    result.current.update(["t1"], { type: "delete" }),
  ).rejects.toThrow("Cannot delete");
  await expect(
    result.current.update(["t1"], { type: "close" }),
  ).rejects.toThrow("Unsupported ticket action");
  expect(api.calls()).toHaveLength(0);
  await act(async () => {
    await result.current.update(["t1"], {
      type: "assign",
      assigneePrincipalId: null,
    });
  });
  expect(await api.calls("bulkUpdateQuillsTickets")[0]!.json()).toEqual({
    ticketIds: ["t1"],
    action: { type: "assign", assignTo: null },
  });
});
