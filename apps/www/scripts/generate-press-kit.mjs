import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  utimesSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Regenerate the committed archive after changing source images.
// Requires the zip CLI (available on macOS and in most Linux development images).
// Logos come from the approved brand assets (public/ holds the upstream files, which the
// build only replaces in out/); screenshots are the real support screens.
const site = fileURLToPath(new URL("../", import.meta.url));
const repo = join(site, "../..");
const { brand } = createRequire(import.meta.url)(
  join(repo, "branding/index.cjs"),
);
const approved = (target) =>
  join(
    repo,
    "branding",
    brand.assets.find((asset) => asset.target === target).source,
  );
const name = brand.name;
const screens = [
  "inbox",
  "assistant",
  "help-center",
  "feedback",
  "changelog",
  "status",
];
const assets = [
  [approved("apps/site/public/logo-dark.svg"), `${name}-wordmark-dark.svg`],
  [approved("apps/site/public/logo-light.svg"), `${name}-wordmark-light.svg`],
  [approved("apps/site/public/logo-512.png"), `${name}-icon.png`],
  ...screens.flatMap((screen) => [
    [
      join(site, `public/images/product/support/${screen}.png`),
      `${name}-${screen}-light.png`,
    ],
    [
      join(site, `public/images/product/support/${screen}-dark.png`),
      `${name}-${screen}-dark.png`,
    ],
  ]),
];
const output = join(site, "public/press");
const temporary = mkdtempSync(join(tmpdir(), "press-"));

try {
  mkdirSync(output, { recursive: true });
  const folder = join(temporary, `${name}-press-kit`);
  mkdirSync(folder);
  for (const [source, destination] of assets) {
    copyFileSync(source, join(folder, destination));
  }
  const files = assets.map(([, file]) => file).sort();
  // Stable timestamps and ordering keep the archive reproducible.
  const timestamp = new Date("2000-01-01T00:00:00Z");
  for (const file of files) {
    utimesSync(join(folder, file), timestamp, timestamp);
  }
  const archive = join(temporary, "press-kit.zip");
  execFileSync(
    "zip",
    ["-X", "-q", archive, ...files.map((file) => `${name}-press-kit/${file}`)],
    {
      cwd: temporary,
      env: { ...process.env, TZ: "UTC" },
    },
  );
  copyFileSync(archive, join(output, "press-kit.zip"));
  console.log("Generated public/press/press-kit.zip");
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
