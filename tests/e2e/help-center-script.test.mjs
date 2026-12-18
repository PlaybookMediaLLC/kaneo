import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:http";
import { once } from "node:events";
import { launchBrowser } from "@kaneo/browser-test";
import { scriptDocument } from "../../apps/web/src/quills/portal/help-center-script-document.ts";

async function verifyFrame(page, srcdoc) {
  return page.evaluate(async (html) => {
    if (!("credentialless" in HTMLIFrameElement.prototype))
      throw new Error("Credentialless frames unavailable");
    if (!document.cookie.includes("fixture=private"))
      throw new Error("Missing test cookie");
    const frame = document.createElement("iframe");
    frame.setAttribute("credentialless", "");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.referrerPolicy = "no-referrer";
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Script never ran")),
        5000,
      );
      window.addEventListener("message", (event) => {
        if (event.source !== frame.contentWindow) return;
        clearTimeout(timer);
        resolve({ origin: event.origin, ...event.data });
      });
      frame.srcdoc = html;
      document.body.append(frame);
    });
  }, srcdoc);
}

test("public help script executes without page, cookie, storage or API access", async () => {
  const browser = await launchBrowser();
  let calls = 0;
  const server = createServer((req, res) => {
    if (req.url === "/api/check") calls++;
    res.writeHead(200, {
      "Content-Type": "text/html",
      "Set-Cookie": "fixture=private; Path=/",
    });
    res.end("<!doctype html><title>Private</title><body>Test page</body>");
  });
  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const html = scriptDocument(
      {
        domain: "docs.acme.org",
        collector: null,
        code: `(async()=>{
     const denied=fn=>{try{fn();return false;}catch(error){return error.name==="SecurityError"}};
     const api=await fetch("/api/check",{credentials:"include"}).then(()=>false,()=>true);
     parent.postMessage({api,page:document.body.dataset.page,
       dom:denied(()=>parent.document.title),cookie:denied(()=>document.cookie),
       storage:denied(()=>localStorage.length)},"*");
   })();`,
      },
      new URL("https://docs.acme.org/portal/ws/hc/en?private=true"),
      "ws",
    );
    assert.ok(html);
    assert.deepEqual(await verifyFrame(page, html), {
      api: true,
      page: "/hc/en",
      dom: true,
      cookie: true,
      storage: true,
      origin: "null",
    });
    assert.equal(calls, 0);
  } finally {
    server.close();
    await browser.close();
  }
});
