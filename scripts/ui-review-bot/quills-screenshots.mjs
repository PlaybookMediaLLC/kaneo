// Real Quills UI, fictional data: the apps/web dev server renders against mocked API responses.
// Usage: node scripts/ui-review-bot/quills-screenshots.mjs [name...]  (SCREENSHOT_OUTPUT=dir to redirect)
import { readdir, mkdir, readFile, writeFile } from "node:fs/promises";
import { launchBrowser, fixedTime, screenshot } from "@kaneo/browser-test";
import { quillsOperationRoutes } from "../../apps/web/src/quills/test/operation-routes.ts";
import { execFileSync } from "node:child_process";
import { fixture, installFixtures } from "./fixtures.mjs";
import { data, date, workspaceId, workspaceName } from "./quills-fixtures.mjs";
import { origin, root, startWebApp } from "./web-app.mjs";

const output =
  process.env.SCREENSHOT_OUTPUT ||
  `${root}apps/www/public/images/product/support`;
const viewport = { width: 1440, height: 900 };
// The inbox is taller so the whole thread, from its first message to the composer, fits.
const viewports = { inbox: { width: 1680, height: 900 } };
// THEME=dark writes <name>-dark.png beside the light captures.
const theme = process.env.THEME === "dark" ? "dark" : "light";
const suffix = theme === "dark" ? "-dark" : "";
const team = (path) => `/feedback/${workspaceId}${path}`;
const portal = (path) => `/portal/${workspaceId}${path}`;
const shots = {
  inbox: team("/conversations/conv-1?view=open&status=open"),
  assistant: team("/autopilot"),
  "help-center": portal("/hc"),
  feedback: team("/roadmap"),
  status: portal("/status"),
  changelog: portal("/changelog"),
};
// Runs after the page settles: the composer starts as a reply, the thread at its newest message.
const prepare = {
  async inbox(page) {
    await page.evaluate(() =>
      [...document.querySelectorAll("button, [role=radio], [role=tab]")]
        .find((button) => button.textContent.trim() === "Reply")
        ?.click(),
    );
    await page.waitForTimeout(300);
    // A scrollbar thumb along the thread's edge reads as a rendering glitch in a still image.
    await page.evaluate(() => {
      const style = document.createElement("style");
      style.textContent =
        "*{scrollbar-width:none!important}*::-webkit-scrollbar{display:none!important}";
      document.head.append(style);
    });
    await page.evaluate(() => {
      document.activeElement?.blur();
      for (const element of document.querySelectorAll("*"))
        if (
          /auto|scroll/.test(getComputedStyle(element).overflowY) &&
          element.scrollHeight > element.clientHeight &&
          element.textContent.includes("Until it ships")
        )
          element.scrollTop = element.scrollHeight;
    });
  },
};

// Each operation answers with quills-fixtures.mjs data, else with its generated *.fixture.ts shape.
const generated = new Map();
const api = `${root}apps/web/src/quills/api`;
for (const area of await readdir(api, { withFileTypes: true })) {
  if (!area.isDirectory()) continue;
  for (const file of await readdir(`${api}/${area.name}`))
    if (file.endsWith(".fixture.ts"))
      for (const [name, value] of Object.entries(
        await import(`${api}/${area.name}/${file}`),
      ))
        generated.set(name.replace(/Fixture$/, ""), value);
}
const routes = quillsOperationRoutes.map((route) => ({
  ...route,
  pattern: new RegExp(`^${route.path.replace(/\{[^}]+\}/g, "([^/]+)")}$`),
  params: [...route.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]),
}));
// Literal segments win: /posts/counts is not /posts/{postId}.
routes.sort((a, b) => a.params.length - b.params.length);
const used = new Set();
function respond(url, method, body) {
  const { pathname, searchParams } = new URL(url);
  for (const route of routes) {
    if (route.method !== method) continue;
    const match = pathname.match(route.pattern);
    if (!match) continue;
    const params = Object.fromEntries(
      route.params.map((name, i) => [name, decodeURIComponent(match[i + 1])]),
    );
    const name = route.operationId.replace("Quills", "");
    used.add(name);
    const custom = data[name];
    if (custom !== undefined)
      return typeof custom === "function"
        ? custom({ params, query: searchParams, body })
        : custom;
    return generated.get(name)?.ok?.();
  }
  // The Kaneo workspace around the teammate app, renamed from the shared fixture's.
  if (/\/organization\/(list|get-full-organization)$/.test(pathname)) {
    const org = fixture(url, method);
    return Array.isArray(org)
      ? org.map((item) => ({ ...item, name: workspaceName }))
      : { ...org, name: workspaceName };
  }
  return undefined;
}

const names = process.argv.slice(2).length
  ? process.argv.slice(2)
  : Object.keys(shots);
await mkdir(output, { recursive: true });
const server = await startWebApp();
let browser;
try {
  for (const name of names) {
    const size = viewports[name] ?? viewport;
    browser = await launchBrowser({
      viewport: size,
      deviceScaleFactor: 2,
      colorScheme: theme,
    });
    const page = await browser.newPage();
    // The launch viewport leaves the headless window's chrome out of the page; set the page exactly.
    await browser
      .monitor(page)
      .session.send("Emulation.setDeviceMetricsOverride", {
        ...size,
        deviceScaleFactor: 2,
        mobile: false,
      });
    const diagnostics = { unhandled: [], blocked: [] };
    used.clear();
    await installFixtures(
      browser,
      page,
      origin,
      diagnostics,
      undefined,
      respond,
    );
    // After installFixtures, whose own init script stores the light theme.
    if (theme === "dark")
      await page.addInitScript(() => {
        localStorage.setItem("theme", "dark");
        localStorage.setItem("vite-ui-theme", "dark");
        localStorage.setItem(
          "user-preferences",
          JSON.stringify({
            state: { theme: "dark", weekStartsOn: 1 },
            version: 0,
          }),
        );
      });
    await fixedTime(page, date);
    await page.goto(`${origin}${shots[name]}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1500);
    await prepare[name]?.(page);
    await page.waitForTimeout(300);
    await page.hover(0, 0);
    await screenshot(page, `${output}/${name}${suffix}.png`);
    console.log(
      JSON.stringify({
        name,
        used: [...used],
        unhandled: diagnostics.unhandled,
        blocked: diagnostics.blocked,
        errors: browser.monitor(page).errors,
      }),
    );
    await browser.close();
    browser = undefined;
  }
} finally {
  await browser?.close();
  // vp starts vite as a child process; stop it too, or it keeps the port and this process alive.
  try {
    execFileSync("pkill", ["-TERM", "-P", String(server.pid)]);
  } catch {}
  server.kill("SIGTERM");
}

const manifest = {
  description: "Real quills UI with fictional seeded data.",
  viewport,
  deviceScaleFactor: 2,
  date,
  screenshots: [],
};
for (const name of Object.keys(shots))
  for (const [file, shade] of [
    [`${name}.png`, "light"],
    [`${name}-dark.png`, "dark"],
  ]) {
    const png = await readFile(`${output}/${file}`).catch(() => null);
    if (png)
      manifest.screenshots.push({
        file,
        width: png.readUInt32BE(16),
        height: png.readUInt32BE(20),
        theme: shade,
        view: name,
      });
  }
await writeFile(
  `${output}/manifest.json`,
  `${JSON.stringify(manifest, null, "\t")}\n`,
);
