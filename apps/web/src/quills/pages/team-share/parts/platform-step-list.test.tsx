import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { PlatformStepList } from "./platform-step-list";

describe("PlatformStepList", () => {
  it("renders each platform step heading and code block", () => {
    const view = renderComponent(
      <PlatformStepList
        steps={[
          { label: "1. Install", code: "pnpm add @quills/widget" },
          { label: "2. Mount", code: "<QuillsSupportAgent />" },
        ]}
      />,
    );
    expect(view.getByRole("figure", { name: "1. Install" })).toHaveTextContent(
      "pnpm add @quills/widget",
    );
    expect(view.getByRole("figure", { name: "2. Mount" })).toHaveTextContent(
      "<QuillsSupportAgent />",
    );
  });
});
