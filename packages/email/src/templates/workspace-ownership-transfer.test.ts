import { createElement } from "react";
import { render } from "react-email";
import { describe, expect, it } from "vite-plus/test";
import { WorkspaceOwnershipTransferEmail } from "../index";

describe("WorkspaceOwnershipTransferEmail", () => {
  it("renders workspace name, initiator, CTA link, fallback link, and transfer details", async () => {
    const html = await render(
      createElement(WorkspaceOwnershipTransferEmail, {
        workspaceName: "Acme Corp",
        initiatedByName: "Sarah Chen",
        initiatedByEmail: "sarah@acme.com",
        recipientName: "Maya",
        acceptUrl:
          "https://cloud.kaneo.app/workspace/transfer/accept?token=tok123",
        to: "maya@acme.com",
        expiresAt: new Date("2026-10-13T12:00:00Z"),
        instance: "cloud.kaneo.app",
      }),
    );

    expect(html).toContain("Transfer ownership of Acme Corp");
    expect(html).toContain("Sarah Chen (sarah@acme.com)");
    expect(html).toContain("Accept ownership transfer");
    expect(html).toContain(
      "https://cloud.kaneo.app/workspace/transfer/accept?token=tok123",
    );
    expect(html).toContain("maya@acme.com");
    expect(html).toContain("Ownership will not change unless you accept.");
  });
});
