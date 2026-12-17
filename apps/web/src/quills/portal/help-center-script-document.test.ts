import { expect, it } from "vite-plus/test";
import { scriptDocument } from "./help-center-script-document";
const script = {
  domain: "docs.acme.org",
  code: 'document.title="</script><script>example";',
  collector: null,
};
const render = (url: string) => scriptDocument(script, new URL(url), "ws");
it("pins one script and denies network or access to the page URL", () => {
  const html = render(
    "https://docs.acme.org/portal/ws/hc/en/articles/1-billing?token=private",
  );
  expect(html).toContain("default-src 'none'; script-src 'nonce-");
  expect(html).toContain("connect-src 'none'");
  expect(html).toContain('data-page="/hc/en/articles/1-billing"');
  expect(html).not.toContain("private");
  expect(html?.match(/<\/script>/gi)).toHaveLength(1);
});
it.each([
  "https://app.example.org/portal/ws/hc",
  "https://docs.acme.org/portal/ws/boards",
  "https://docs.acme.org/portal/other/hc",
  "https://docs.acme.org/portal/ws/hc?preview=1",
  "https://docs.acme.org/widget",
  "http://docs.acme.org/portal/ws/hc",
  "https://docs.acme.org:9000/portal/ws/hc",
])("does not emit script on %s", (url) => expect(render(url)).toBeNull());
