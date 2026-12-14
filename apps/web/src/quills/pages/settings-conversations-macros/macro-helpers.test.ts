import { describe, expect, it } from "vite-plus/test";
import {
  createDraftAction,
  insertVariableText,
  resolveEmptyEmailVariable,
  toMacroActionDraft,
  toMacroActionInput,
} from "./macro-helpers";

describe("macro-helpers", () => {
  it("inserts variable chip at cursor range", () => {
    const result = insertVariableText("Hi , thanks!", "firstName", 3, 3);
    expect(result.nextBody).toBe("Hi {firstName}, thanks!");
    expect(result.nextCursor).toBe(14);
  });

  it("round-trips set_attribute list, boolean, number, and null modes", () => {
    const listDraft = toMacroActionDraft({
      type: "set_attribute",
      key: "tiers",
      values: ["pro", "enterprise"],
    });
    expect(toMacroActionInput(listDraft)).toEqual({
      type: "set_attribute",
      key: "tiers",
      value: ["pro", "enterprise"],
    });

    const boolDraft = toMacroActionDraft({
      type: "set_attribute",
      key: "vip",
      value: true,
    });
    expect(toMacroActionInput(boolDraft)).toEqual({
      type: "set_attribute",
      key: "vip",
      value: true,
    });

    const nullDraft = toMacroActionDraft({
      type: "set_attribute",
      key: "legacy",
      value: null,
    });
    expect(toMacroActionInput(nullDraft)).toEqual({
      type: "set_attribute",
      key: "legacy",
      value: null,
    });
  });

  it("rejects incomplete action drafts", () => {
    expect(toMacroActionInput(createDraftAction("assign_agent"))).toBeNull();
    expect(toMacroActionInput(createDraftAction("assign_team"))).toBeNull();
    expect(toMacroActionInput(createDraftAction("add_tag"))).toBeNull();
    expect(toMacroActionInput(createDraftAction("close"))).toEqual({
      type: "close",
    });
  });

  it("replaces empty {email} interpolation with a graceful fallback", () => {
    expect(
      resolveEmptyEmailVariable(
        "A copy of the updated receipt has been sent to {email}.",
        "A copy of the updated receipt has been sent to .",
        "your email on file",
        null,
      ),
    ).toBe(
      "A copy of the updated receipt has been sent to your email on file.",
    );
    expect(
      resolveEmptyEmailVariable(
        "Hi {firstName}, sent to {email}.",
        "Hi Ada, sent to ada@example.com.",
        "your email on file",
      ),
    ).toBe("Hi Ada, sent to ada@example.com.");
    expect(
      resolveEmptyEmailVariable(
        "Sent to {email}.",
        "Sent to {email}.",
        "your email on file",
        "",
      ),
    ).toBe("Sent to your email on file.");
  });
});
