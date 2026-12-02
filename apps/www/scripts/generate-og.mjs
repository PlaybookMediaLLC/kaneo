#!/usr/bin/env node
/**
 * Generates the Open Graph images: the site card (with a crop of the real inbox), one card
 * per comparison and guide, and one per blog post.
 *
 * SVG generation has no dependencies. Rasterising to PNG uses whichever of
 * rsvg-convert or ImageMagick is on the PATH, because `output: "export"` rules
 * out generating these at request time and the PNGs are committed instead.
 * Comparison and guide data is read from the TypeScript modules (Node strips the types).
 *
 *   node scripts/generate-og.mjs            # every card
 *   node scripts/generate-og.mjs <slug>...  # only these cards
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPO = path.resolve(ROOT, "..", "..");
const CONTENT_DIR = path.join(ROOT, "content", "blog");
const SVG_DIR = fs.mkdtempSync(path.join(tmpdir(), "og-"));
const PNG_DIR = path.join(ROOT, "public", "images");
const { brand, brandText } = createRequire(import.meta.url)(
  path.join(REPO, "branding", "index.cjs"),
);
const HOST = new URL(brand.publicUrl).host;

const WIDTH = 1200;
const HEIGHT = 630;
const PADDING = 80;
const TITLE_MAX_SIZE = 60;
const TITLE_MIN_SIZE = 42;
const TITLE_LEADING_RATIO = 1.32;
const MAX_TITLE_LINES = 3;
const FONT = "Geist, Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif";

/**
 * Inlines the approved brand logo (the file the build copies over public/logo-light.svg), so
 * the card never drifts from the mark. Cards are dark like the site, so it is the light ink.
 */
function logoMarkup(x, y, height) {
  const asset = brand.assets.find(
    (item) => item.target === "apps/site/public/logo-light.svg",
  );
  const source = fs.readFileSync(
    path.join(REPO, "branding", asset.source),
    "utf8",
  );
  const viewBox = source.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  const inner = source
    .replace(/^[\s\S]*?<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "")
    .replace(/<defs>[\s\S]*?<\/defs>/g, "")
    .replace(/\s*clip-path="url\(#[^"]*\)"/g, "")
    .trim();

  if (!viewBox) throw new Error("Could not read the logo viewBox.");
  const scale = height / Number(viewBox[2]);

  return `  <g transform="translate(${x} ${y}) scale(${scale.toFixed(5)})" style="color:#ffffff">\n${inner}\n  </g>`;
}

const NARROW = new Set("ijltfrI.,:;'`|!()[]{}-");
const WIDE = new Set("mwMW@%");
const UPPER = /[A-Z0-9]/;

/** Approximate advance width, good enough for greedy line breaking. */
function textWidth(text, size) {
  let units = 0;
  for (const char of text) {
    if (char === " ") units += 0.27;
    else if (NARROW.has(char)) units += 0.31;
    else if (WIDE.has(char)) units += 0.88;
    else if (UPPER.test(char)) units += 0.62;
    else units += 0.53;
  }
  return units * size;
}

function wrap(text, size, maxWidth, maxLines) {
  const lines = [];
  let line = "";

  for (const word of text.split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (textWidth(candidate, size) <= maxWidth || line === "") {
      line = candidate;
      continue;
    }
    lines.push(line);
    line = word;
    if (lines.length === maxLines) break;
  }

  if (line && lines.length < maxLines) lines.push(line);

  if (lines.length === maxLines) {
    const last = lines[maxLines - 1];
    const remaining = text.split(/\s+/).join(" ");
    if (lines.join(" ").length < remaining.length) {
      lines[maxLines - 1] = `${last.replace(/[.,;:]$/, "")}…`;
    }
  }

  return lines;
}

function escapeXml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function readFrontmatter(file) {
  const source = fs.readFileSync(file, "utf8");
  const end = source.indexOf("\n---", 3);
  const data = {};

  for (const line of source.slice(4, end).split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const at = trimmed.indexOf(":");
    if (at === -1) continue;
    let value = trimmed.slice(at + 1).trim();
    const quote = value[0];
    if ((quote === '"' || quote === "'") && value.endsWith(quote)) {
      value = value
        .slice(1, -1)
        .replace(new RegExp(`\\\\${quote}`, "g"), quote);
    }
    data[trimmed.slice(0, at).trim()] = value;
  }

  return data;
}

const AUTHORS = {
  team: { name: `The ${brand.name} team`, role: brand.name },
};

const CATEGORIES = {
  alternatives: "Alternatives",
  evergreens: "Evergreens",
  product: "Product",
  updates: "Updates",
};

/**
 * Breaks a title into groups of lines: the main clause, and a trailing
 * parenthetical kept whole so the OG title wraps the way the post's <h1> does.
 */
function layoutTitle(title, size, maxWidth) {
  const parenthetical = title.match(/^(.*\S)\s+(\(.+\))$/);
  if (!parenthetical) return [wrap(title, size, maxWidth, MAX_TITLE_LINES)];

  return [
    wrap(parenthetical[1], size, maxWidth, MAX_TITLE_LINES - 1),
    wrap(parenthetical[2], size, maxWidth, 1),
  ];
}

/** A group whose final line is a lone word reads as a typesetting mistake. */
function hasOrphan(groups) {
  return groups.some(
    (lines) =>
      lines.length > 1 && lines[lines.length - 1].split(" ").length === 1,
  );
}

/** Picks the largest size that fits the line budget without orphaning a word. */
function fitTitle(title, maxWidth) {
  let fallback = null;

  for (let size = TITLE_MAX_SIZE; size >= TITLE_MIN_SIZE; size -= 2) {
    const groups = layoutTitle(title, size, maxWidth);
    const lines = groups.flat();
    if (lines.length > MAX_TITLE_LINES) continue;

    fallback ??= { size, lines };
    if (!hasOrphan(groups)) return { size, lines };
  }

  return (
    fallback ?? {
      size: TITLE_MIN_SIZE,
      lines: layoutTitle(title, TITLE_MIN_SIZE, maxWidth).flat(),
    }
  );
}

function buildSvg({ title, category, author }) {
  const innerWidth = WIDTH - PADDING * 2;
  const { size, lines } = fitTitle(title, innerWidth);
  const leading = Math.round(size * TITLE_LEADING_RATIO);
  const blockHeight = lines.length * leading;
  const titleTop = 315 - blockHeight / 2 + size * 0.78;

  const titleLines = lines
    .map(
      (line, index) =>
        `  <text x="${PADDING}" y="${titleTop + index * leading}" font-family="${FONT}" font-size="${size}" font-weight="400" fill="#ffffff" letter-spacing="-0.8">${escapeXml(line)}</text>`,
    )
    .join("\n");

  const footerY = HEIGHT - PADDING - 18;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    <linearGradient id="wash" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#161616" />
      <stop offset="55%" stop-color="#090909" />
    </linearGradient>
  </defs>

  <rect width="${WIDTH}" height="${HEIGHT}" fill="#090909" />
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#wash)" />

${logoMarkup(PADDING, PADDING, 38)}
  <text x="${WIDTH - PADDING}" y="${PADDING + 26}" text-anchor="end" font-family="${FONT}" font-size="22" font-weight="500" fill="#858585" letter-spacing="1.5">${escapeXml(category.toUpperCase())}</text>

${titleLines}

  <rect x="${PADDING}" y="${footerY - 52}" width="${innerWidth}" height="1" fill="#212121" />
  <text x="${PADDING}" y="${footerY}" font-family="${FONT}" font-size="26" font-weight="500" fill="#ffffff">${escapeXml(author.name)}</text>
  <text x="${PADDING}" y="${footerY + 30}" font-family="${FONT}" font-size="22" fill="#858585">${escapeXml(author.role)}</text>
  <text x="${WIDTH - PADDING}" y="${footerY + 15}" text-anchor="end" font-family="${FONT}" font-size="24" font-weight="500" fill="#858585">${HOST}</text>
</svg>
`;
}

function rasterise(svgPath, pngPath) {
  const attempts = [
    [
      "rsvg-convert",
      ["-w", String(WIDTH), "-h", String(HEIGHT), "-o", pngPath, svgPath],
    ],
    ["magick", [svgPath, "-resize", `${WIDTH}x${HEIGHT}`, pngPath]],
    ["convert", [svgPath, "-resize", `${WIDTH}x${HEIGHT}`, pngPath]],
  ];

  for (const [command, args] of attempts) {
    try {
      execFileSync(command, args, { stdio: "pipe" });
      return command;
    } catch {}
  }

  return null;
}

/** The site card: the promise on the left, a crop of the real inbox spilling off the corner. */
function buildSiteSvg() {
  const crop = path.join(SVG_DIR, "inbox-crop.png");
  // The conversation list and thread, the same columns the homepage hero frames.
  execFileSync("magick", [
    path.join(PNG_DIR, "product", "support", "inbox-dark.png"),
    "-crop",
    "1670x1150+576+0",
    "-resize",
    "835x575",
    crop,
  ]);
  const image = fs.readFileSync(crop).toString("base64");
  const lines = [
    ["Answer customers.", "#ffffff"],
    ["Then ship what they", "#858585"],
    ["asked for.", "#858585"],
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    <clipPath id="shot"><rect x="640" y="250" width="835" height="575" rx="18" /></clipPath>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="#090909" />
${logoMarkup(PADDING, PADDING, 40)}
${lines
  .map(
    ([text, fill], index) =>
      `  <text x="${PADDING}" y="${245 + index * 66}" font-family="${FONT}" font-size="58" font-weight="400" fill="${fill}" letter-spacing="-1.5">${escapeXml(text)}</text>`,
  )
  .join("\n")}
  <text x="${PADDING}" y="${470}" font-family="${FONT}" font-size="25" fill="#858585">Inbox, AI assistant and help center,</text>
  <text x="${PADDING}" y="${505}" font-family="${FONT}" font-size="25" fill="#858585">with a roadmap and changelog built in.</text>
  <text x="${PADDING}" y="${HEIGHT - PADDING + 10}" font-family="${FONT}" font-size="24" font-weight="500" fill="#ffffff">${HOST}</text>
  <rect x="640" y="250" width="835" height="575" rx="18" fill="#111111" />
  <image x="640" y="250" width="835" height="575" clip-path="url(#shot)" href="data:image/png;base64,${image}" xlink:href="data:image/png;base64,${image}" />
  <rect x="640.5" y="250.5" width="834" height="574" rx="18" fill="none" stroke="#ffffff" stroke-opacity="0.12" />
</svg>
`;
}

/** The string fields a card needs, read from each entry an index lists, in its order. */
function readList(index, fields) {
  const source = fs.readFileSync(path.join(ROOT, index), "utf8");
  const files = Object.fromEntries(
    [...source.matchAll(/^import \{ (\w+) \} from "\.\/([\w-]+)";$/gm)].map(
      ([, name, file]) => [name, file],
    ),
  );
  return source
    .slice(source.indexOf("const all"))
    .match(/= \[([\s\S]*?)\]/)[1]
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => {
      const file = fs.readFileSync(
        path.join(ROOT, path.dirname(index), `${files[name]}.ts`),
        "utf8",
      );
      return Object.fromEntries(
        fields.map((field) => [
          field,
          JSON.parse(
            file.match(new RegExp(`${field}:\\s*("(?:[^"\\\\]|\\\\.)*")`))[1],
          ),
        ]),
      );
    });
}

const only = new Set(process.argv.slice(2));
const cards = [{ slug: "site", out: "og/site.png", svg: buildSiteSvg }];

for (const comparison of readList("lib/comparisons/index.ts", [
  "slug",
  "competitor",
  "heading",
]))
  cards.push({
    slug: comparison.slug,
    out: `og/alternatives/${comparison.slug}.png`,
    svg: () =>
      buildSvg({
        title: brandText(comparison.heading),
        category: "Comparison",
        author: {
          name: brandText(`Kaneo vs ${comparison.competitor}`),
          role: "Prices checked on their site",
        },
      }),
  });

for (const guide of readList("lib/guides/index.ts", ["slug", "question"]))
  cards.push({
    slug: guide.slug,
    out: `og/guides/${guide.slug}.png`,
    svg: () =>
      buildSvg({
        title: brandText(guide.question),
        category: "Guide",
        author: AUTHORS.team,
      }),
  });

for (const file of fs.existsSync(CONTENT_DIR)
  ? fs.readdirSync(CONTENT_DIR).filter((name) => name.endsWith(".md"))
  : []) {
  const slug = file.replace(/\.md$/, "");
  const data = readFrontmatter(path.join(CONTENT_DIR, file));
  const author = AUTHORS[data.author];
  const category = CATEGORIES[data.category];
  if (!author) throw new Error(`${file}: unknown author "${data.author}"`);
  if (!category)
    throw new Error(`${file}: unknown category "${data.category}"`);
  cards.push({
    slug,
    out: `blog/${slug}.png`,
    svg: () => buildSvg({ title: brandText(data.title), category, author }),
  });
}

const selected = cards.filter((card) => only.size === 0 || only.has(card.slug));
if (selected.length === 0) {
  console.error("No matching cards found.");
  process.exit(1);
}

let rasterised = 0;
for (const card of selected) {
  const svgPath = path.join(SVG_DIR, `${card.slug}.svg`);
  const pngPath = path.join(PNG_DIR, card.out);
  fs.mkdirSync(path.dirname(pngPath), { recursive: true });
  fs.writeFileSync(svgPath, card.svg());
  const tool = rasterise(svgPath, pngPath);
  if (tool) {
    rasterised += 1;
    console.log(`${card.out}  (${tool})`);
  } else {
    console.log(`${card.slug}.svg  (no rasteriser found, PNG not written)`);
  }
}
fs.rmSync(SVG_DIR, { recursive: true, force: true });

if (rasterised < selected.length) {
  console.log(
    "\nInstall rsvg-convert (librsvg) or ImageMagick to produce the PNGs, then rerun.",
  );
}
