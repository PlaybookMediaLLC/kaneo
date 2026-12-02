const TARGET_TYPE_LABEL_KEYS = new Map([
  ["webhook", "settings:adminAuditLog.targetTypes.webhook"],
  ["user", "settings:adminAuditLog.targetTypes.user"],
  ["workspace", "settings:adminAuditLog.targetTypes.workspace"],
  ["role", "settings:adminAuditLog.targetTypes.role"],
  ["instance", "settings:adminAuditLog.targetTypes.instance"],
  ["post", "settings:adminAuditLog.targetTypes.post"],
  ["comment", "settings:adminAuditLog.targetTypes.comment"],
  ["board", "settings:adminAuditLog.targetTypes.board"],
  ["status", "settings:adminAuditLog.targetTypes.status"],
  ["integration", "settings:adminAuditLog.targetTypes.integration"],
  ["integration_sync", "settings:adminAuditLog.targetTypes.integrationSync"],
  ["sending_domain", "settings:adminAuditLog.targetTypes.sendingDomain"],
  ["custom_domain", "settings:adminAuditLog.targetTypes.customDomain"],
  ["brand", "settings:adminAuditLog.targetTypes.brand"],
  ["export_run", "settings:adminAuditLog.targetTypes.exportRun"],
  ["export_schedule", "settings:adminAuditLog.targetTypes.exportSchedule"],
  ["import_run", "settings:adminAuditLog.targetTypes.importRun"],
  ["spam_block", "settings:adminAuditLog.targetTypes.spamBlock"],
  ["principal", "settings:adminAuditLog.targetTypes.principal"],
  ["settings", "settings:adminAuditLog.targetTypes.settings"],
  ["portal_invite", "settings:adminAuditLog.targetTypes.portalInvite"],
  ["privacy_request", "settings:adminAuditLog.targetTypes.privacyRequest"],
  ["app", "settings:adminAuditLog.targetTypes.app"],
  ["api_key", "settings:adminAuditLog.targetTypes.apiKey"],
  ["conversation", "settings:adminAuditLog.targetTypes.conversation"],
  ["ticket", "settings:adminAuditLog.targetTypes.ticket"],
  [
    "assistant_connector",
    "settings:adminAuditLog.targetTypes.assistantConnector",
  ],
  ["support_merge", "settings:adminAuditLog.targetTypes.supportMerge"],
  ["contact_merge", "settings:adminAuditLog.targetTypes.contactMerge"],
]);

export function getAuditTargetTypeLabel(
  targetType: string,
  t: (key: string) => string,
) {
  const key = TARGET_TYPE_LABEL_KEYS.get(targetType);
  return key ? t(key) : targetType;
}
