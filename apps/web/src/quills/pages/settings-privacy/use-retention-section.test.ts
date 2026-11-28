import { act, waitFor } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { renderQuillsHook } from "../../test/render";
import { mockApi } from "../../test/mock-api";
import { useRetentionSection } from "./use-retention-section";
it("defers privacy reads until expanded and saves the chosen retention days", async () => {
  const api = mockApi();
  api.reply({ items: [] });
  api.reply({ items: [] });
  const view = renderQuillsHook(
    () => useRetentionSection({ workspaceId: "w1", locked: false }),
    {},
  );
  expect(api.calls()).toHaveLength(0);
  act(() => view.result.current.setExpanded(true));
  await waitFor(() => expect(api.calls()).toHaveLength(2));
  act(() => view.result.current.setClosedAfterDays("120"));
  api.reply({ changed: true });
  api.reply({ items: [] });
  await act(() => view.result.current.savePolicy.mutateAsync());
  expect(await api.calls()[2].clone().json()).toMatchObject({
    channel: "all",
    action: "delete",
    closedAfterDays: 120,
    spamAfterDays: 30,
  });
});
