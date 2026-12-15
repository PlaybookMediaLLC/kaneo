import { describe, expect, it } from "vite-plus/test";
import {
  helpCenterLocales,
  isHelpCenterLocale,
  languageName,
} from "./help-center-locales";

describe("help-center-locales", () => {
  it("validates supported Help Center locale codes", () => {
    expect(helpCenterLocales).toContain("en");
    expect(isHelpCenterLocale("fr")).toBe(true);
    expect(isHelpCenterLocale("pt-br")).toBe(true);
    expect(isHelpCenterLocale("xx")).toBe(false);
    expect(isHelpCenterLocale("")).toBe(false);
  });

  it("formats display names and falls back safely for invalid codes", () => {
    expect(languageName("fr", "en-US")).toMatch(/French/i);
    expect(languageName("not-a-valid-locale-code!!!", "en-US")).toBe(
      "not-a-valid-locale-code!!!",
    );
  });
});
