import { act } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vite-plus/test";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { useTranslationMutations } from "./use-translation-mutations";

describe("useTranslationMutations", () => {
  it("surfaces API problem when saving translation fails", async () => {
    const api = mockApi();
    api.reply({ error: "Forbidden" }, 403);
    const runtime = {
      workspaceId: "ws-1",
      viewer: { kind: "user" as const, id: "u-1" },
      permissions: {
        read: true,
        create: true,
        update: true,
        delete: true,
        manageSettings: true,
        viewRevenue: true,
      },
    };
    const { result } = renderQuillsHook(
      () =>
        useTranslationMutations({
          workspaceId: "ws-1",
          articleId: "art-1",
          onAiRequested: vi.fn(),
          onManualSaved: vi.fn(),
        }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <TeamRuntimeProvider value={runtime}>{children}</TeamRuntimeProvider>
        ),
      },
    );
    await act(async () => {
      await result.current.saveLocale("fr", {
        title: "Bonjour",
        description: "",
        content: "Contenu",
      });
    });
    expect(result.current.problem?.kind).toBe("noAccess");
  });
});
