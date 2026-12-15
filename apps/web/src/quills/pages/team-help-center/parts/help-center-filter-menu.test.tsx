import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { Menu, MenuPopup, MenuTrigger } from "../../../ui/upstream";
import { HelpCenterFilterMenu } from "./help-center-filter-menu";

describe("HelpCenterFilterMenu", () => {
  it("renders status and author radio groups inside a Menu", () => {
    const view = renderComponent(
      <Menu open>
        <MenuTrigger>Filters</MenuTrigger>
        <MenuPopup>
          <HelpCenterFilterMenu
            status="all"
            authorId=""
            authors={[{ id: "p1", name: "Ada Park" }]}
            onStatusChange={vi.fn()}
            onAuthorChange={vi.fn()}
          />
        </MenuPopup>
      </Menu>,
    );
    expect(view.getByText("Ada Park")).toBeInTheDocument();
  });
});
