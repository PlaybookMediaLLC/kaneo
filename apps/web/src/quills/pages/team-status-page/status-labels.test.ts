import { describe, expect, it } from "vite-plus/test";
import {
  statusToneForComponent,
  subscribersToCsv,
  swapOrder,
} from "./status-labels";

describe("status-labels", () => {
  it("maps component statuses to semantic tones", () => {
    expect(statusToneForComponent("operational")).toBe("success");
    expect(statusToneForComponent("major_outage")).toBe("destructive");
    expect(statusToneForComponent("under_maintenance")).toBe("neutral");
  });

  it("swaps ordered IDs safely", () => {
    expect(swapOrder(["a", "b", "c"], "b", -1)).toEqual(["b", "a", "c"]);
    expect(swapOrder(["a", "b"], "a", -1)).toBeNull();
  });

  it("serializes subscribers to escaped CSV", () => {
    const csv = subscribersToCsv([
      {
        displayName: 'Ada, "Admin"',
        email: "ada@example.com",
        scope: "page",
        componentCount: 0,
        source: "admin",
        unsubscribedAt: null,
        createdAt: "2026-10-14T17:03:21.000Z",
      },
    ]);
    expect(csv).toContain('"Ada, ""Admin""",ada@example.com');
  });
});
