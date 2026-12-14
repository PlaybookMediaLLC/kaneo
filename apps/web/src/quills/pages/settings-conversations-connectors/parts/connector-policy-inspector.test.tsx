import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { getConnectorFixture } from "../../../api/team/get-connector.fixture";
import { choose } from "../../../test/actions";
import { renderComponent } from "../../../test/render";
import { ConnectorPolicyInspector } from "./connector-policy-inspector";

describe("ConnectorPolicyInspector", () => {
  it("edits group defaults and per-tool overrides then saves policies", async () => {
    const onSavePolicies = vi.fn(async () => undefined);
    const connector = getConnectorFixture.ok({
      id: "conn_1",
      name: "Linear",
      toolPolicies: {
        groupDefaults: { read: "always", write: "approval" },
        tools: [{ name: "list_issues", policy: "always" }],
      },
      tools: [
        {
          name: "list_issues",
          title: "List issues",
          description: "List Linear issues",
          group: "read",
          destructive: false,
          policy: "always",
        },
        {
          name: "create_issue",
          title: "Create issue",
          description: "Create Linear issue",
          group: "write",
          destructive: false,
          policy: "approval",
        },
      ],
    });

    const view = renderComponent(
      <ConnectorPolicyInspector
        connector={connector}
        canManage={true}
        saving={false}
        onSavePolicies={onSavePolicies}
      />,
    );

    await choose("Write tools default", "Never allow");
    await choose("Create issue", "Always allow");
    fireEvent.click(view.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onSavePolicies).toHaveBeenCalledTimes(1));
    expect(onSavePolicies).toHaveBeenCalledWith({
      groupDefaults: { read: "always", write: "never" },
      tools: [
        { name: "list_issues", policy: "always" },
        { name: "create_issue", policy: "always" },
      ],
    });
  });

  it("shows empty tools message and hides save button when viewer cannot manage", () => {
    const connector = getConnectorFixture.ok({
      id: "conn_empty",
      name: "Empty",
      tools: [],
    });

    const view = renderComponent(
      <ConnectorPolicyInspector
        connector={connector}
        canManage={false}
        saving={false}
        onSavePolicies={vi.fn(async () => undefined)}
      />,
    );

    expect(view.getByText(/No tools discovered yet/i)).toBeInTheDocument();
    expect(view.queryByRole("button", { name: "Save" })).toBeNull();
  });
});
