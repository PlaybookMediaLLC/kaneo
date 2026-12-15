import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { createHelpCenterArticleFixture } from "../../../api/team/create-help-center-article.fixture";
import { updateHelpCenterArticleFixture } from "../../../api/team/update-help-center-article.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { PublishArticleDialog } from "./publish-article-dialog";

function renderDialog(opts: { fromSetup?: boolean; canEdit?: boolean } = {}) {
  const { fromSetup = false, canEdit = true } = opts;
  const router = createRouter({
    routeTree: createRootRoute(),
    history: createMemoryHistory({
      initialEntries: ["/feedback/workspace_test_1/knowledge"],
    }),
  });
  const view = renderComponent(
    <RouterContextProvider router={router}>
      <TeamRuntimeProvider
        value={{
          workspaceId: "workspace_test_1",
          viewer: { kind: "user", id: "user_1" },
          permissions: {
            read: true,
            create: canEdit,
            update: canEdit,
            delete: canEdit,
            manageSettings: canEdit,
          },
        }}
      >
        <PublishArticleDialog
          workspaceId="workspace_test_1"
          fromSetup={fromSetup}
        />
      </TeamRuntimeProvider>
    </RouterContextProvider>,
  );
  return { view, router };
}

describe("PublishArticleDialog", () => {
  it("auto-opens on ?from=setup, creates and publishes a real Help Center article, and navigates home", async () => {
    const api = mockApi();
    const created = createHelpCenterArticleFixture.ok({
      id: "article_01test1",
    });
    api.reply(created);
    api.reply(
      updateHelpCenterArticleFixture.ok({
        ...created,
        status: "published",
        publishedAt: "2026-12-14T20:00:00.000Z",
        transition: "published",
        autoTranslateRequested: false,
      }),
    );

    const { view, router } = renderDialog({ fromSetup: true });
    const titleInput = await view.findByLabelText("Title");
    fireEvent.change(titleInput, { target: { value: "Getting started" } });
    fireEvent.change(view.getByLabelText("Content"), {
      target: { value: "Welcome to our Help Center." },
    });
    fireEvent.click(view.getByRole("button", { name: "Publish article" }));

    await waitFor(() =>
      expect(api.calls("updateQuillsHelpCenterArticle")).toHaveLength(1),
    );
    expect(await api.calls("createQuillsHelpCenterArticle")[0]!.json()).toEqual(
      {
        title: "Getting started",
        content: "Welcome to our Help Center.",
      },
    );
    expect(await api.calls("updateQuillsHelpCenterArticle")[0]!.json()).toEqual(
      {
        published: true,
      },
    );
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/feedback/workspace_test_1"),
    );
  });

  it("hides the composer for read-only viewers", () => {
    const { view } = renderDialog({ fromSetup: true, canEdit: false });
    expect(
      view.queryByRole("button", { name: "Write help article" }),
    ).toBeNull();
    expect(view.queryByLabelText("Title")).toBeNull();
  });
});
