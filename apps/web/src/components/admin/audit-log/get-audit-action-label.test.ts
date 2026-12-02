import { describe, expect, it } from "vite-plus/test";
import { getAuditActionLabel } from "./get-audit-action-label";

const t = (key: string) => `t(${key})`;

describe("getAuditActionLabel", () => {
  it("labels plugin data purges", () => {
    expect(getAuditActionLabel("instance.plugin_data_purged", t)).toBe(
      "t(settings:adminAuditLog.actions.pluginDataPurged)",
    );
  });

  it("labels feedback and ownership transfer actions", () => {
    expect(getAuditActionLabel("feedback.post_approved", t)).toBe(
      "t(settings:adminAuditLog.actions.feedbackPostApproved)",
    );
    expect(getAuditActionLabel("feedback.integration_connected", t)).toBe(
      "t(settings:adminAuditLog.actions.feedbackIntegrationConnected)",
    );
    expect(getAuditActionLabel("workspace.owner_transfer_initiated", t)).toBe(
      "t(settings:adminAuditLog.actions.workspaceOwnerTransferInitiated)",
    );
  });

  it("shows actions this client does not know as they are", () => {
    expect(getAuditActionLabel("plugin.unknown", t)).toBe("plugin.unknown");
  });
});
