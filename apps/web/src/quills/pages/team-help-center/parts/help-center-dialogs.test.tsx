import { describe, expect, it, vi } from "vite-plus/test";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { renderComponent } from "../../../test/render";
import { HelpCenterDialogs } from "./help-center-dialogs";

describe("HelpCenterDialogs", () => {
  it("renders without open modals by default", () => {
    const view = renderComponent(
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
        <HelpCenterDialogs
          workspaceId="workspace_test_1"
          articles={[]}
          categories={[]}
          defaultLocale="en"
          additionalLocales={[]}
          domains={[]}
          peekId={null}
          categoryModal={{ open: false, category: null, parentId: null }}
          deletingCategory={null}
          deletingPending={false}
          savingView={false}
          canCreate
          canUpdate
          canManage
          onClosePeek={vi.fn()}
          onOpenArticle={vi.fn()}
          onTogglePublish={vi.fn()}
          onCategoryOpenChange={vi.fn()}
          onSaveCategory={vi.fn().mockResolvedValue(undefined)}
          onCloseDeleteCategory={vi.fn()}
          onConfirmDeleteCategory={vi.fn().mockResolvedValue(undefined)}
          onSavingViewChange={vi.fn()}
          onSaveView={vi.fn()}
          onNewArticle={vi.fn()}
          onNewCategory={vi.fn()}
          onSelectCategory={vi.fn()}
          onSelectTrash={vi.fn()}
          onSelectRedirects={vi.fn()}
        />
      </TeamRuntimeProvider>,
    );
    expect(view.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
