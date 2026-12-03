import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vite-plus/test";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { useReleaseMutations } from "./use-release-page";

function teamWrapper({ children }: { children: ReactNode }) {
  return (
    <TeamRuntimeProvider
      value={{
        workspaceId: "ws_1",
        viewer: { kind: "user", id: "user_1" },
        permissions: {
          read: true,
          create: true,
          update: true,
          delete: true,
          manageSettings: true,
          viewRevenue: true,
        },
      }}
    >
      {children}
    </TeamRuntimeProvider>
  );
}

describe("useReleaseMutations", () => {
  it("returns PortalProblem on create failure so PortalForm preserves user input", async () => {
    const api = mockApi();
    api.reply({ message: "Duplicate release version" }, 409);
    const onCreated = vi.fn();
    const { result } = renderQuillsHook(
      () => useReleaseMutations("ws_1", "rel_1", onCreated),
      { wrapper: teamWrapper },
    );

    const problem = await result.current.handleCreate({
      version: "v1.4.0",
      title: "Duplicate release",
    });

    expect(problem).toBeDefined();
    expect(problem?.kind).toBe("conflict");
    expect(onCreated).not.toHaveBeenCalled();
  });
});
