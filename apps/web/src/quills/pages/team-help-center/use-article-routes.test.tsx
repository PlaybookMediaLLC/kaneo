import { TeamRuntimeProvider } from "../../team/runtime";
import { it, expect, vi } from "vite-plus/test";
import { renderQuillsHook } from "../../test/render";
import { useArticleRoutes } from "./use-article-routes";
const navigate = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => navigate,
}));
it("opens a workspace and viewer scoped draft without placing visitor text in the URL", () => {
  const { result } = renderQuillsHook(() => useArticleRoutes("ws1", "cat1"), {
    wrapper: ({ children }) => (
      <TeamRuntimeProvider
        value={{
          workspaceId: "ws1",
          viewer: { kind: "user", id: "u1" },
          permissions: {
            read: true,
            create: true,
            update: true,
            delete: false,
            manageSettings: false,
          },
        }}
      >
        {children}
      </TeamRuntimeProvider>
    ),
  });
  result.current.draftFromSearch("test? token=abc");
  const options = navigate.mock.calls[0]?.[0];
  expect(options.to).toBe("/feedback/ws1/help-center/new");
  expect(options.search).toEqual({ categoryId: "cat1" });
  expect(options.state({})).toMatchObject({
    hcDraftWorkspace: "ws1",
    hcDraftViewer: "u1",
    hcDraftTitle: "test? token=abc",
  });
});
