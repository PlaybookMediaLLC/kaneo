import { describe, expect, it, vi } from "vite-plus/test";
import { fireEvent } from "@testing-library/react";
import { describeFormContract } from "../../../test/contracts";
import { renderComponent } from "../../../test/render";
import { NewReleaseForm } from "./new-release-form";

describe("NewReleaseForm", () => {
  describeFormContract<{
    version: string;
    title?: string;
    content?: string;
  }>({
    render: (onSubmit) =>
      renderComponent(
        <NewReleaseForm onSubmit={onSubmit} onCancel={vi.fn()} />,
      ),
    fieldName: "Version",
    issuePath: "version",
    submitName: "Create draft",
    validValue: "v2.1.0",
    expectedValues: {
      version: "v2.1.0",
      title: undefined,
      content: undefined,
    },
  });

  it("calls onCancel when Cancel is clicked", () => {
    const onCancel = vi.fn();
    const view = renderComponent(
      <NewReleaseForm onSubmit={vi.fn()} onCancel={onCancel} />,
    );
    fireEvent.click(view.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
