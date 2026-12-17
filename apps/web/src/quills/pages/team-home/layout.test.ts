import { describe, expect, it } from "vite-plus/test";
import { defaultFocus, move, readLayout, preset } from "./layout";
describe("overview layout", () => {
  it("uses the enabled modules and admin role before a viewer chooses a preset", () => {
    expect(defaultFocus({ feedback: true, supportInbox: false })).toBe(
      "product",
    );
    expect(defaultFocus({ feedback: false, supportInbox: true })).toBe(
      "support",
    );
    expect(defaultFocus(undefined, "admin")).toBe("admin");
    expect(defaultFocus(undefined, "member")).toBe("general");
  });
  it("reorders visible siblings even when a hidden or narrow panel sits between them", () => {
    const layout = preset("general");
    layout.hidden = ["conversations"];
    layout.order = [
      "attention",
      "trending",
      "conversations",
      "feedback",
      "announce",
    ];
    expect(move(layout, "feedback", -1)).toEqual([
      "feedback",
      "trending",
      "conversations",
      "attention",
      "announce",
    ]);
    expect(move(layout, "trending", 1)).toBe(layout.order);
    expect(move(layout, "attention", -1)).toBe(layout.order);
  });
  it("recovers from invalid local preferences without duplicating panels", () => {
    expect(readLayout("{", "support")).toEqual(preset("support"));
    const layout = preset("general");
    expect(
      readLayout(
        JSON.stringify({
          ...layout,
          order: ["attention", "attention", "unexpected"],
          hidden: layout.order,
        }),
        "admin",
      ),
    ).toEqual(layout);
  });
});
