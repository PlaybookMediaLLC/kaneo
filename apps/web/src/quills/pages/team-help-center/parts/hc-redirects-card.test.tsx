import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { listHelpCenterRedirectRulesFixture } from "../../../api/team/list-help-center-redirect-rules.fixture";
import { renderComponent } from "../../../test/render";
import { HcRedirectsCard } from "./hc-redirects-card";

describe("HcRedirectsCard", () => {
  it("lists redirect rules and deletes on click", () => {
    const onDelete = vi.fn().mockResolvedValue(undefined);
    const fixture = listHelpCenterRedirectRulesFixture.ok();
    const view = renderComponent(
      <HcRedirectsCard
        rules={fixture.rules}
        articles={[]}
        categories={[]}
        busy={false}
        onCreate={vi.fn().mockResolvedValue(undefined)}
        onDelete={onDelete}
      />,
    );
    const first = fixture.rules[0];
    if (first) {
      expect(view.getByText(first.path)).toBeInTheDocument();
      fireEvent.click(view.getAllByRole("button", { name: /Delete/i })[0]);
      expect(onDelete).toHaveBeenCalledWith(first.id);
    }
  });
});
