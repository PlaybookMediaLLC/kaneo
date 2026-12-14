import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { createHelpCenterCategoryFixture } from "../../api/team/create-help-center-category.fixture";
import { updateHelpCenterArticleFixture } from "../../api/team/update-help-center-article.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { useHelpCenterActions } from "./use-help-center-actions";

function Harness({
  onReady,
}: {
  onReady: (api: ReturnType<typeof useHelpCenterActions>) => void;
}) {
  const actions = useHelpCenterActions("workspace_test_1");
  onReady(actions);
  return <div role="status">{actions.actionProblem?.kind ?? "ok"}</div>;
}

describe("useHelpCenterActions", () => {
  it("creates a category and runs bulk publish sequentially", async () => {
    const api = mockApi();
    api.reply(createHelpCenterCategoryFixture.ok());
    api.reply(updateHelpCenterArticleFixture.ok());
    let latest!: ReturnType<typeof useHelpCenterActions>;
    renderComponent(
      <TeamRuntimeProvider
        value={{
          workspaceId: "workspace_test_1",
          viewer: { kind: "user", id: "user_test_1" },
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
        <Harness onReady={(value) => (latest = value)} />
      </TeamRuntimeProvider>,
    );

    const result = await latest.saveCategory(
      { name: "Guides", isPublic: true, parentId: null },
      null,
    );
    expect(result).toBeUndefined();

    let done = false;
    latest.bulkPublish(["art_1"], () => {
      done = true;
    });
    await waitFor(() => expect(done).toBe(true));
    expect(api.calls("createQuillsHelpCenterCategory")).toHaveLength(1);
    expect(api.calls("updateQuillsHelpCenterArticle")).toHaveLength(1);
  });
});
