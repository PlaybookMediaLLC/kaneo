import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { CoverImageField } from "./cover-image-field";

describe("CoverImageField", () => {
  it("renders a preview for a valid URL and clears when clicked", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <CoverImageField
        value="https://cdn.example.com/release-cover.png"
        onChange={onChange}
        readOnly={false}
      />,
    );

    const img = view.getByRole("img", { name: "Cover image URL" });
    expect(img).toHaveAttribute(
      "src",
      "https://cdn.example.com/release-cover.png",
    );
    fireEvent.click(view.getByRole("button", { name: "Remove cover image" }));
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("shows an alert for an invalid URL and hides the preview", () => {
    const view = renderComponent(
      <CoverImageField
        value="javascript:alert(1)"
        onChange={() => undefined}
        readOnly={false}
      />,
    );

    expect(view.getByRole("alert")).toBeInTheDocument();
    expect(
      view.getByRole("textbox", { name: "Cover image URL" }),
    ).toHaveAttribute("aria-invalid", "true");
    expect(view.queryByRole("img")).toBeNull();
  });

  it("falls back to a status message when the preview fails to load", () => {
    const view = renderComponent(
      <CoverImageField
        value="https://cdn.example.com/missing.png"
        onChange={() => undefined}
        readOnly={false}
      />,
    );

    fireEvent.error(view.getByRole("img", { name: "Cover image URL" }));
    expect(view.getByRole("status")).toBeInTheDocument();
    expect(view.queryByRole("img")).toBeNull();
  });

  it("hides the clear action in read-only mode", () => {
    const view = renderComponent(
      <CoverImageField
        value="https://cdn.example.com/release-cover.png"
        onChange={() => undefined}
        readOnly
      />,
    );

    expect(
      view.getByRole("textbox", { name: "Cover image URL" }),
    ).toHaveAttribute("readonly");
    expect(
      view.queryByRole("button", { name: "Remove cover image" }),
    ).toBeNull();
  });
});
