import { describe, expect, it } from "vite-plus/test";
import { fieldsToSave, moveRow } from "./ticket-form";
describe("ticket form order", () => {
  it("does not move a row off either end", () => {
    const rows = ["a", "b"];
    expect(moveRow(rows, 0, -1)).toBe(rows);
    expect(moveRow(rows, 1, 2)).toBe(rows);
  });
  it("saves visual order, drops draft identifiers and removes stale choices", () => {
    const field = {
      row: "tmp",
      key: "a",
      label: "A",
      visibleToCustomer: true,
      type: "text" as const,
      order: 9,
      required: false,
      options: ["old"],
    };
    const fields = fieldsToSave(
      moveRow(
        [
          field,
          { ...field, key: "b", type: "select", options: [" yes ", "", "no"] },
        ],
        1,
        0,
      ),
    );
    expect(fields[0]).toMatchObject({
      key: "b",
      order: 0,
      options: ["yes", "no"],
    });
    expect(fields[1]).toMatchObject({ key: "a", order: 1 });
    expect(fields[1]).not.toHaveProperty("row");
    expect(fields[1]).not.toHaveProperty("options");
  });
});
