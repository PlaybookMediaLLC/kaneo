import { describe, expect, it } from "vite-plus/test";
import { realEmail } from "./customer";

describe("realEmail", () => {
  it("hides synthetic anonymous placeholders, current and legacy", () => {
    expect(realEmail("temp-a@anon.usealbus.app")).toBeNull();
    expect(realEmail("temp-a@ANON.QUILLS.IO")).toBeNull();
    expect(realEmail("temp-a@anon.quackback.io")).toBeNull();
    expect(realEmail(null)).toBeNull();
    expect(realEmail("   ")).toBeNull();
  });

  it("keeps real addresses, including lookalike domains", () => {
    expect(realEmail(" ada@usealbus.app ")).toBe("ada@usealbus.app");
    expect(realEmail("ada@notanon.usealbus.app")).toBe(
      "ada@notanon.usealbus.app",
    );
  });
});
