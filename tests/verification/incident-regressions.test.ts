import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { blocksNewCheckout } from "../../apps/api/src/billing/subscription-state";
import { verifyGiteaSignature } from "../../apps/api/src/plugins/gitea/utils/verify-signature";
import { listTasksQuery } from "../../apps/api/src/task/schema";
import { validateCustomFieldValue } from "../../apps/api/src/task/validate-task-fields";
import { isDisallowedAddress } from "../../apps/api/src/utils/assert-public-destination";
import { hasInstanceAdminRole } from "../../apps/api/src/utils/instance-admin-role";
import {
  isStrictIsoDateString,
  validateAndParseDate,
} from "../../apps/api/src/utils/validate-dates";

const ROOT = resolve(import.meta.dirname, "../..");

function readRepoFile(relPath: string): string {
  return readFileSync(resolve(ROOT, relPath), "utf8");
}

describe("Permanent Incident & Audit Defect Regressions (INC-001..INC-012)", () => {
  it("[INC-001] moveProject deletes task_share rows and WS shared fanout verifies workspace membership", () => {
    const moveSrc = readRepoFile(
      "apps/api/src/project/controllers/move-project.ts",
    );
    expect(moveSrc).toMatch(/delete\s*\(\s*taskShareTable\s*\)/);
    const wsSrc = readRepoFile("apps/api/src/ws/index.ts");
    const fanoutSection = wsSrc.slice(
      wsSrc.indexOf("async function fanoutSharedTaskUpdate"),
      wsSrc.indexOf("for (const eventName of taskUpdateEvents)"),
    );
    expect(fanoutSection).toContain("innerJoin");
    expect(fanoutSection).toContain("workspaceUserTable");
  });

  it("[INC-002] bulk removeLabel scopes label lookup to the authorized workspaceId", () => {
    const bulkSrc = readRepoFile(
      "apps/api/src/task/controllers/bulk-update-tasks.ts",
    );
    expect(bulkSrc).toContain("bulkTaskLabels(");
    const labelSrc = readRepoFile(
      "apps/api/src/label/controllers/bulk-task-labels.ts",
    );
    expect(labelSrc).toContain("eq(labelTable.id, labelId)");
    expect(labelSrc).toContain("eq(labelTable.workspaceId, workspaceId)");
    const removeBlock = labelSrc.slice(
      labelSrc.indexOf('if (operation === "removeLabel")'),
      labelSrc.indexOf("return { assignments, refreshed: [] };"),
    );
    expect(removeBlock).toContain("eq(labelTable.workspaceId, workspaceId)");
  });

  it("[INC-003] invalid dueBefore/dueAfter fail validation (400) and ISO calendar rollovers are rejected", () => {
    expect(listTasksQuery.safeParse({ dueBefore: "2025-02-31" }).success).toBe(
      false,
    );
    expect(listTasksQuery.safeParse({ dueAfter: "invalid" }).success).toBe(
      false,
    );
    expect(isStrictIsoDateString("2025-02-31")).toBe(false);
    expect(() => validateAndParseDate("2025-02-31", "dueDate")).toThrow();
    expect(listTasksQuery.safeParse({ dueBefore: "2026-05-01" }).success).toBe(
      true,
    );
  });

  it("[INC-004] globalSearch escapes SQL LIKE wildcards in searchPattern", () => {
    const searchSrc = readRepoFile(
      "apps/api/src/search/controllers/global-search.ts",
    );
    expect(searchSrc).toContain(
      `const searchPattern = \`%\${escapeLikePattern(query.toLowerCase())}%\``,
    );
  });

  it("[INC-005] setCustomFieldValue delegates to canonical validateCustomFieldValue (rejects Infinity and invalid dates)", () => {
    const cfSrc = readRepoFile(
      "apps/api/src/custom-field/controllers/set-custom-field-value.ts",
    );
    expect(cfSrc).toContain("validateCustomFieldValue");
    expect(cfSrc).not.toContain("function isMultiselectEmpty");
    expect(
      validateCustomFieldValue("Infinity", "number", "Effort"),
    ).not.toBeNull();
    expect(
      validateCustomFieldValue("2025-02-31", "date", "Start"),
    ).not.toBeNull();
  });

  it("[INC-006] stale billing webhook fallback is guarded by creemSubscriptionId and duplicate checkout blocks trialing/past_due/scheduled_cancel", () => {
    const webhookSrc = readRepoFile(
      "apps/api/src/billing/controllers/handle-webhook.ts",
    );
    expect(webhookSrc).toContain(
      "isNull(workspaceBillingTable.creemSubscriptionId)",
    );
    expect(blocksNewCheckout({ status: "active" })).toBe(true);
    expect(blocksNewCheckout({ status: "trialing" })).toBe(true);
    expect(blocksNewCheckout({ status: "past_due" })).toBe(true);
    expect(blocksNewCheckout({ status: "scheduled_cancel" })).toBe(true);
    expect(blocksNewCheckout({ status: "expired" })).toBe(false);
    expect(blocksNewCheckout({ status: "canceled" })).toBe(false);
  });

  it("[INC-007] seat reconciliation excludes FREE_SEAT_ROLES using canonical @kaneo/permissions", () => {
    const reconSrc = readRepoFile(
      "apps/api/src/scheduler/seat-reconciliation.ts",
    );
    expect(reconSrc).toContain("FREE_SEAT_ROLES");
    expect(reconSrc).toContain("SEAT_SYNC_STATUSES");
  });

  it("[INC-008] deactivateUser enforces active last-admin guard and revokes all user WebSockets", () => {
    const deactivateSrc = readRepoFile(
      "apps/api/src/admin/controllers/deactivate-user.ts",
    );
    expect(deactivateSrc).toContain("hasOtherInstanceAdmin(tx, userId)");
    expect(deactivateSrc).toContain("CANNOT_DEACTIVATE_LAST_ADMIN");
    expect(deactivateSrc).toContain("revokeUserConnections(userId)");
  });

  it("[INC-009] local storage and provider config use canonical resolveRuntimeSecret and local cleanup deletes local files", () => {
    const localSrc = readRepoFile("apps/api/src/storage/local-driver.ts");
    const providerSrc = readRepoFile(
      "apps/api/src/admin/providers/provider-config.ts",
    );
    const cleanupSrc = readRepoFile("apps/api/src/storage/cleanup-queue.ts");
    expect(localSrc).toContain("resolveRuntimeSecret");
    expect(localSrc).not.toContain("dev-local-storage-fallback-secret");
    expect(providerSrc).toContain("resolveRuntimeSecret");
    expect(providerSrc).not.toContain("kaneo-dev-fallback-secret-change-me");
    expect(cleanupSrc).toContain('getStorageDriver() === "local"');
    expect(cleanupSrc).toContain("deleteLocalObject");
  });

  it("[INC-010] Gitea HMAC rejects trailing non-hex chars and SSRF blocks multicast/reserved IP ranges", () => {
    const sig = createHmac("sha256", "sec").update("body").digest("hex");
    expect(verifyGiteaSignature("body", "sec", `${sig}junk`)).toBe(false);
    expect(isDisallowedAddress("224.0.0.1")).toBe(true);
    expect(isDisallowedAddress("240.0.0.1")).toBe(true);
    expect(isDisallowedAddress("ff02::1")).toBe(true);
    expect(isDisallowedAddress("93.184.216.34")).toBe(false);
  });

  it("[INC-011] Quills postLink enforces onVisibleBoard, boardDeniedSql uses canonical quantifier, and retention excludes already-tombstoned rows", () => {
    const linksSrc = readRepoFile("apps/api/src/quills/links.ts");
    expect(linksSrc).toContain("onVisibleBoard(projects)");
    const serviceSrc = readRepoFile("apps/api/src/quills/links/service.ts");
    expect(serviceSrc).toContain("AND NOT EXISTS");
    expect(serviceSrc).not.toContain("bp.project_id NOT IN");
    const retentionSrc = readRepoFile(
      "apps/api/src/quills/privacy/retention-policies.ts",
    );
    expect(retentionSrc).toContain(
      "ne(conversations.visitorPrincipalId, tombstoneId)",
    );
    expect(retentionSrc).toContain("isNull(conversations.source)");
  });

  it("[INC-012] avatar mutations require user session, rejected invitations are invalid, and portalOnly checks multi-role admins", () => {
    const userRouteSrc = readRepoFile("apps/api/src/user/index.ts");
    expect(userRouteSrc).toMatch(
      /uploadAvatarRoute[\s\S]*?middleware:\s*\[\s*requireUserSession/,
    );
    expect(userRouteSrc).toMatch(
      /deleteAvatarRoute[\s\S]*?middleware:\s*\[\s*requireUserSession/,
    );
    const inviteSrc = readRepoFile(
      "apps/api/src/utils/check-registration-allowed.ts",
    );
    expect(inviteSrc).toContain('row.status === "rejected"');
    expect(inviteSrc).toContain('row.status !== "pending"');
    const portalSrc = readRepoFile(
      "apps/api/src/utils/quills-portal-session.ts",
    );
    expect(portalSrc).toContain("hasInstanceAdminRole(user.role)");
    expect(hasInstanceAdminRole("user,admin")).toBe(true);
  });
});
