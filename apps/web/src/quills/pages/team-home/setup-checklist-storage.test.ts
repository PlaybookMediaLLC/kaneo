import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { renderQuillsHook } from "../../test/render";
import {
  readCommandMenuUsed,
  readSetupDismissed,
  useCommandMenuUsed,
  useSetupChecklistDismissed,
} from "./setup-checklist-storage";

describe("setup-checklist-storage", () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("scopes dismissal per workspace and per viewer", () => {
    const first = renderQuillsHook(
      () => useSetupChecklistDismissed("ws_1", "user_1"),
      {},
    );
    expect(first.result.current[0]).toBe(false);
    act(() => first.result.current[1]());
    expect(first.result.current[0]).toBe(true);
    expect(readSetupDismissed("ws_1", "user_1")).toBe(true);
    expect(readSetupDismissed("ws_2", "user_1")).toBe(false);
    expect(readSetupDismissed("ws_1", "user_2")).toBe(false);

    const otherWs = renderQuillsHook(
      () => useSetupChecklistDismissed("ws_2", "user_1"),
      {},
    );
    expect(otherWs.result.current[0]).toBe(false);

    const otherViewer = renderQuillsHook(
      () => useSetupChecklistDismissed("ws_1", "user_2"),
      {},
    );
    expect(otherViewer.result.current[0]).toBe(false);
  });

  it("tracks ⌘K usage per workspace and viewer and degrades safely when storage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });

    expect(readCommandMenuUsed("ws_1", "user_1")).toBe(false);
    const { result } = renderQuillsHook(
      () => useCommandMenuUsed("ws_1", "user_1"),
      {},
    );
    expect(result.current[0]).toBe(false);
    act(() => result.current[1]());
    expect(result.current[0]).toBe(true);
  });
});
