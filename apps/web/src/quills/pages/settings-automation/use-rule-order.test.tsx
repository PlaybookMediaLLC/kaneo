import { act, waitFor } from "@testing-library/react";
import { it, expect, vi } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { useRuleOrder } from "./use-rule-order";

it("sends one complete reorder and refreshes a stale catalog instead of retrying the write", async () => {
  const api = mockApi();
  api.reply({ message: "stale" }, 409);
  const refresh = vi.fn();
  let order: ReturnType<typeof useRuleOrder>;
  renderPage(() => {
    order = useRuleOrder(["a", "b", "c"], refresh);
    return null;
  }, meta);
  act(() => order.drop("a", "c"));
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  expect(order!.problem?.kind).toBe("conflict");
  expect(api.calls("reorderQuillsWorkflows")).toHaveLength(1);
  expect(await api.calls()[0].json()).toEqual({ workflowIds: ["b", "c", "a"] });
});
