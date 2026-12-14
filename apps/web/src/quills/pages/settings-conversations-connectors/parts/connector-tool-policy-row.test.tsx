import { describe, expect, it, vi } from "vite-plus/test";
import { choose } from "../../../test/actions";
import { renderComponent } from "../../../test/render";
import type { ConnectorToolItem } from "../connector.type";
import { ConnectorToolPolicyRow } from "./connector-tool-policy-row";

const destructiveWriteTool: ConnectorToolItem = {
  name: "delete_issue",
  title: "Delete issue",
  description: "Permanently deletes an issue",
  group: "write",
  destructive: true,
  policy: "approval",
};

describe("ConnectorToolPolicyRow", () => {
  it("renders badges and updates override or resets to group default", async () => {
    const onSelect = vi.fn();
    const view = renderComponent(
      <ConnectorToolPolicyRow
        tool={destructiveWriteTool}
        defaultPolicy="approval"
        override={undefined}
        disabled={false}
        onSelect={onSelect}
      />,
    );

    expect(view.getByText("Write")).toBeInTheDocument();
    expect(view.getByText("Destructive")).toBeInTheDocument();

    await choose("Delete issue", "Never allow");
    expect(onSelect).toHaveBeenCalledWith("never");

    await choose("Delete issue", "Use group default (Require approval)");
    expect(onSelect).toHaveBeenCalledWith(null);
  });
});
