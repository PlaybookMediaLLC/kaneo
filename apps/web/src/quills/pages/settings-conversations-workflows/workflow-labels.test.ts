import { describe, expect, it } from "vite-plus/test";
import {
  CONDITION_OP_KEYS,
  CONDITION_OPS,
  LIST_CONDITION_OPS,
  NO_VALUE_CONDITION_OPS,
  STANDARD_CONDITION_FIELD_KEYS,
  STANDARD_CONDITION_FIELDS,
  WORKFLOW_ACTION_TYPE_KEYS,
  WORKFLOW_ACTION_TYPES,
  WORKFLOW_TRIGGER_KEYS,
  WORKFLOW_TRIGGERS,
} from "./workflow-labels";

describe("workflow-labels", () => {
  it("provides i18n keys for every trigger, field, op, and action", () => {
    for (const trigger of WORKFLOW_TRIGGERS) {
      expect(WORKFLOW_TRIGGER_KEYS[trigger]).toContain("support-ops.workflows");
    }
    for (const field of STANDARD_CONDITION_FIELDS) {
      expect(STANDARD_CONDITION_FIELD_KEYS[field]).toContain(
        "support-ops.workflows",
      );
    }
    for (const op of CONDITION_OPS) {
      expect(CONDITION_OP_KEYS[op]).toContain("support-ops.workflows");
    }
    for (const action of WORKFLOW_ACTION_TYPES) {
      expect(WORKFLOW_ACTION_TYPE_KEYS[action]).toContain(
        "support-ops.workflows",
      );
    }
  });

  it("keeps list and no-value operator sets disjoint", () => {
    for (const op of LIST_CONDITION_OPS) {
      expect(NO_VALUE_CONDITION_OPS.has(op)).toBe(false);
    }
  });
});
