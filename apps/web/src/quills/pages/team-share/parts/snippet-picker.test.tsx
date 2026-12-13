import { fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { SnippetPicker } from "./snippet-picker";

describe("SnippetPicker", () => {
  it("switches the displayed snippet when another pill is selected", () => {
    const view = renderComponent(
      <SnippetPicker
        ariaLabel="Choose language"
        codeLabel={(opt) => `Snippet (${opt.label})`}
        options={[
          { id: "node", label: "Node.js", code: "node-code" },
          { id: "go", label: "Go", code: "go-code" },
        ]}
      />,
    );

    expect(view.getByText("node-code")).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: "Go" }));
    expect(view.getByText("go-code")).toBeInTheDocument();
    expect(view.getByRole("button", { name: "Go" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
