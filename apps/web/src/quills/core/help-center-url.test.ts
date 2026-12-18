import { describe, expect, it } from "vite-plus/test";
import {
  helpCenterArticlePortalPath,
  helpCenterArticleSubpath,
  helpCenterArticleUrl,
  helpCenterHomeUrl,
} from "./help-center-url";

describe("help-center-url", () => {
  it("builds a safe relative subpath with default locale fallback", () => {
    expect(helpCenterArticleSubpath("en", 42, "reset-password")).toBe(
      "hc/en/articles/42-reset-password",
    );
    expect(helpCenterArticleSubpath("", 7, "hello-world")).toBe(
      "hc/en/articles/7-hello-world",
    );
  });

  it("builds a portalHref path encoding workspace IDs", () => {
    expect(
      helpCenterArticlePortalPath("ws/one", "pt-br", 12, "getting-started"),
    ).toBe("/portal/ws%2Fone/hc/pt-br/articles/12-getting-started");
  });

  it("uses the active help_center custom domain when present", () => {
    expect(
      helpCenterArticleUrl({
        workspaceId: "ws_1",
        locale: "fr",
        urlId: 42,
        slug: "mot-de-passe",
        origin: "https://app.example.com",
        domains: [
          { kind: "portal", domain: "feedback.acme.test", active: true },
          { kind: "help_center", domain: "help.acme.test/", active: true },
        ],
      }),
    ).toBe("https://help.acme.test/hc/fr/articles/42-mot-de-passe");
  });

  it("falls back to portalHref when custom domain is inactive or absent", () => {
    expect(
      helpCenterArticleUrl({
        workspaceId: "ws_1",
        locale: "en",
        urlId: 9,
        slug: "billing",
        origin: "https://app.example.com",
        domains: [
          { kind: "help_center", domain: "help.acme.test", active: false },
        ],
      }),
    ).toBe("https://app.example.com/portal/ws_1/hc/en/articles/9-billing");
  });

  it("computes the help center home URL with or without custom domain", () => {
    expect(
      helpCenterHomeUrl("ws_1", "https://app.example.com", [
        { kind: "help_center", domain: "help.acme.test", active: true },
      ]),
    ).toBe("https://help.acme.test");
    expect(helpCenterHomeUrl("ws_1", "https://app.example.com", [])).toBe(
      "https://app.example.com/portal/ws_1/hc",
    );
  });
});
