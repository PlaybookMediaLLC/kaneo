import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { HcRedirectRulesList } from "./hc-redirect-rules-list";

describe("HcRedirectRulesList", () => {
  it("shows empty notice when no rules exist", () => {
    const view = renderComponent(
      <HcRedirectRulesList rules={[]} onDelete={vi.fn()} />,
    );
    expect(
      view.getByText(/No redirect rules configured\./i),
    ).toBeInTheDocument();
  });

  it("lists redirect rules and invokes delete handler", () => {
    const onDelete = vi.fn(async () => undefined);
    const view = renderComponent(
      <HcRedirectRulesList
        rules={[
          {
            id: "rule_1",
            path: "/kb/old",
            targetType: "article",
            targetId: "art_1",
            targetLabel: "Getting started",
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ]}
        onDelete={onDelete}
      />,
    );
    expect(view.getByText("/kb/old")).toBeInTheDocument();
    expect(view.getByText("Getting started")).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: /Delete/i }));
    expect(onDelete).toHaveBeenCalledWith("rule_1");
  });
});
