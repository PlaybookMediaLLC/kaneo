import { describe, expect, it } from "vite-plus/test";
import { FALLBACK_TAG, routeTag } from "./route-tag";

describe("routeTag", () => {
  it("tags a teammate route by the first segment of its path", () => {
    expect(routeTag("teammate", "/conversations/{conversationId}")).toBe(
      "Conversations",
    );
    expect(routeTag("teammate", "/ticket-types")).toBe("Tickets");
    expect(routeTag("teammate", "/not-mapped-yet")).toBe(FALLBACK_TAG);
  });

  it("keeps app, widget, portal and signed routes in their own tags", () => {
    expect(routeTag("app", "/posts")).toBe("Webhooks and apps");
    expect(routeTag("widget", "/widget/session")).toBe("Widget (public)");
    expect(routeTag("public", "/widget/config")).toBe("Widget (public)");
    expect(routeTag("portal", "/portal/posts")).toBe(
      "Customer portal (public)",
    );
    expect(routeTag("public", "/status")).toBe("Customer portal (public)");
    expect(routeTag("signed", "/oauth/{type}/callback")).toBe(
      "Signed callbacks",
    );
  });
});
