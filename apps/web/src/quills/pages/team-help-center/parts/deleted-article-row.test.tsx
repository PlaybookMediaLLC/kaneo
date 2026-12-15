import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterArticleFixture } from "../../../api/team/get-help-center-article.fixture";
import {
  TeamRuntimeProvider,
  type TeamPermissions,
} from "../../../team/runtime";
import { renderComponent } from "../../../test/render";
import { DeletedArticleRow } from "./deleted-article-row";

function renderWithPerms(overrides: Partial<TeamPermissions> = {}) {
  const article = getHelpCenterArticleFixture.ok({
    title: "Archived guide",
    deletedAt: "2026-01-10T00:00:00.000Z",
  });
  return renderComponent(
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
          ...overrides,
        },
      }}
    >
      <DeletedArticleRow
        article={article}
        checked={false}
        onToggleSelect={vi.fn()}
      />
    </TeamRuntimeProvider>,
  );
}

describe("DeletedArticleRow", () => {
  it("shows restore button when delete permission is granted", () => {
    const member = renderWithPerms({ delete: true });
    expect(
      member.getByRole("button", { name: /restore.*archived guide/i }),
    ).toBeInTheDocument();
  });

  it("hides restore button for viewers without delete permission", () => {
    const viewer = renderWithPerms({ delete: false });
    expect(
      viewer.queryByRole("button", { name: /restore/i }),
    ).not.toBeInTheDocument();
  });
});
