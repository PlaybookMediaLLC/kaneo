import { describe, expect, it } from "vite-plus/test";
import { MAIL_TYPES } from "../portal/unsubscribe-token";
import { workspaceShippedInAppDefault } from "./shipped-preferences";

describe("workspaceShippedInAppDefault", () => {
  const key = MAIL_TYPES.unsubscribe_shipped;

  it("reads a boolean inApp default for shipped notices", () => {
    expect(
      workspaceShippedInAppDefault({ matrix: { [key]: { inApp: false } } }),
    ).toBe(false);
    expect(
      workspaceShippedInAppDefault({ matrix: { [key]: { inApp: true } } }),
    ).toBe(true);
  });

  it("ignores missing, malformed and non-boolean values", () => {
    for (const raw of [
      undefined,
      null,
      "x",
      [],
      { matrix: [] },
      { matrix: { [key]: [] } },
      { matrix: { [key]: { inApp: "no" } } },
      { matrix: { other: { inApp: false } } },
    ]) {
      expect(workspaceShippedInAppDefault(raw)).toBeUndefined();
    }
  });
});
