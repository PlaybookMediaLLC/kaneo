import { fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { EmailHtmlBody, sanitizeEmailHtml } from "./email-html-body";

describe("EmailHtmlBody", () => {
  it("strips scripts and quills-file URIs and blocks remote images until clicked", () => {
    const raw =
      '<p>Hello</p><script>alert(1)</script><img src="https://tracker.test/p.gif"><img src="quills-file://file_1">';
    const blocked = sanitizeEmailHtml(raw, false);
    expect(blocked.html).not.toContain("<script");
    expect(blocked.html).not.toContain("quills-file://");
    expect(blocked.html).not.toContain(' src="https://tracker.test/p.gif"');
    expect(blocked.blockedImages).toBe(1);

    const view = renderComponent(
      <EmailHtmlBody html={raw} quotedText="> Older reply" />,
    );
    const iframe = view.getByTitle("Email message content");
    expect(iframe).toHaveAttribute(
      "sandbox",
      "allow-popups allow-popups-to-escape-sandbox",
    );
    expect(
      view.getByText("Remote images are blocked for privacy."),
    ).toBeVisible();
    fireEvent.click(view.getByRole("button", { name: "Load remote images" }));
    expect(iframe.getAttribute("srcdoc")).toContain(
      "https://tracker.test/p.gif",
    );
    fireEvent.click(view.getByRole("button", { name: "Show quoted email" }));
    expect(view.getByText("> Older reply")).toBeVisible();
  });

  it("handles server data-remote-src, preserves data-quills-inline images, counts quoted images, and hardens links/attrs", () => {
    const serverHtml =
      '<p style="background:url(https://evil.test/x)"><a href="https://example.com">Link</a><img data-remote-src="https://tracker.test/pixel.png"><img src="https://files.test/signed.png" data-quills-inline="1" srcset="https://evil.test/2x.png 2x"></p>';
    const blocked = sanitizeEmailHtml(serverHtml, false);
    expect(blocked.blockedImages).toBe(1);
    expect(blocked.html).toContain('src="https://files.test/signed.png"');
    expect(blocked.html).not.toContain("style=");
    expect(blocked.html).not.toContain("srcset=");
    expect(blocked.html).toContain('rel="noopener noreferrer"');

    const allowed = sanitizeEmailHtml(serverHtml, true);
    expect(allowed.blockedImages).toBe(0);
    expect(allowed.html).toContain('src="https://tracker.test/pixel.png"');

    const quotedOnly = renderComponent(
      <EmailHtmlBody
        html="<p>Clean body</p>"
        quotedHtml='<img data-remote-src="https://quoted.test/q.png">'
      />,
    );
    expect(
      quotedOnly.getByText("Remote images are blocked for privacy."),
    ).toBeVisible();
  });
});
