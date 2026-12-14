import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { HelpCenterHeader } from "./help-center-header";

describe("HelpCenterHeader", () => {
  it("renders title, public link, and create button when permitted", () => {
    const view = renderComponent(
      <HelpCenterHeader
        title="Help Center"
        isTrash={false}
        isRedirects={false}
        status="all"
        authorId=""
        authors={[]}
        queryText=""
        display={{ groupBy: "none", orderBy: "updated" }}
        canManualOrder={false}
        views={[]}
        publicHomeUrl="https://help.acme.test"
        canCreate
        onStatusChange={vi.fn()}
        onAuthorChange={vi.fn()}
        onQueryChange={vi.fn()}
        onDisplayChange={vi.fn()}
        onApplyView={vi.fn()}
        onOpenSaveView={vi.fn()}
        onRemoveView={vi.fn()}
        onNewArticle={vi.fn()}
      />,
    );
    expect(
      view.getByRole("heading", { name: "Help Center" }),
    ).toBeInTheDocument();
    expect(
      view.getByRole("button", { name: /new article/i }),
    ).toBeInTheDocument();
  });
});
