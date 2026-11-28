import { act, waitFor } from "@testing-library/react";
import { expect, it, vi, afterEach } from "vite-plus/test";
import { renderQuillsHook } from "../../test/render";
import { mockApi } from "../../test/mock-api";
import { useThreadPresence } from "./use-thread-presence";
afterEach(() => vi.useRealTimers());
it("does not poll or heartbeat an absent thread", () => {
  const api = mockApi();
  renderQuillsHook(
    () => useThreadPresence("ticket", "w", "", { kind: "user", id: "u" }),
    {},
  );
  expect(api.calls()).toHaveLength(0);
});
it("reports state changes to the new thread and stops heartbeats on unmount", async () => {
  const api = mockApi();
  for (let i = 0; i < 20; i++)
    api.defer(({ resolve }) =>
      resolve({ viewers: [], ok: true, expiresAt: "2026-01-01T00:00:25Z" }),
    );
  const view = renderQuillsHook(
    ({ thread, state }: { thread: string; state: "viewing" | "replying" }) =>
      useThreadPresence(
        "ticket",
        "workspace_test_1",
        thread,
        { kind: "user", id: "u" },
        state,
      ),
    { initialProps: { thread: "t1", state: "viewing" } },
  );
  await waitFor(() =>
    expect(api.calls("setQuillsTicketViewer")).toHaveLength(1),
  );
  view.rerender({ thread: "t2", state: "replying" });
  await waitFor(() =>
    expect(api.calls("setQuillsTicketViewer")).toHaveLength(2),
  );
  const request = api.calls("setQuillsTicketViewer")[1];
  expect(new URL(request.url).pathname).toContain("/tickets/t2/presence");
  expect(await request.clone().json()).toEqual({ state: "replying" });
  vi.useFakeTimers();
  view.unmount();
  const count = api.calls().length;
  await act(() => vi.advanceTimersByTimeAsync(24_000));
  expect(api.calls()).toHaveLength(count);
});
