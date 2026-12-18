import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { Result } from "effect";
import { slugify } from "../admin/workspace-slug.js";
import { InvalidArgument } from "../errors/errors.js";

const DOC_EXTENSIONS = new Set([".md", ".mdx", ".txt"]);
const IGNORED_DIRS = new Set([
  ".git",
  "node_modules",
  ".next",
  ".turbo",
  "dist",
]);

export type ScannedDoc = {
  readonly filePath: string;
  readonly relativePath: string;
  readonly fileName: string;
  readonly mimeType: "text/plain" | "text/markdown";
  readonly title: string;
  readonly slug: string;
  readonly description: string | null;
  readonly categoryName: string | null;
  readonly categorySlug: string | null;
  readonly content: string;
  readonly published?: boolean;
};

type Frontmatter = {
  readonly data: Record<string, string | boolean>;
  readonly body: string;
};

function stripQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

export function parseFrontmatter(raw: string): Frontmatter {
  const normalized = raw.replace(/\r\n?/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return { data: {}, body: normalized };
  }
  const end = normalized.indexOf("\n---", 4);
  if (end === -1) {
    return { data: {}, body: normalized };
  }
  const afterEnd = normalized.slice(end + 4);
  if (afterEnd.length > 0 && !afterEnd.startsWith("\n")) {
    return { data: {}, body: normalized };
  }
  const header = normalized.slice(4, end);
  const body = afterEnd.replace(/^\n+/, "");
  const data: Record<string, string | boolean> = {};
  for (const line of header.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const colon = trimmed.indexOf(":");
    if (colon <= 0) continue;
    const key = trimmed.slice(0, colon).trim().toLowerCase();
    const rawValue = trimmed.slice(colon + 1).trim();
    if (rawValue === "true") {
      data[key] = true;
    } else if (rawValue === "false") {
      data[key] = false;
    } else if (rawValue !== "") {
      data[key] = stripQuotes(rawValue);
    }
  }
  return { data, body };
}

export function humanizeName(stem: string): string {
  const cleaned = stem.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) return "Untitled";
  return cleaned
    .split(" ")
    .map((word) =>
      word.length > 0 ? word[0]!.toUpperCase() + word.slice(1) : word,
    )
    .join(" ");
}

function extractH1(body: string): string | null {
  for (const line of body.split("\n")) {
    const match = /^#\s+(.+?)\s*#*\s*$/.exec(line.trim());
    if (match?.[1]) return match[1].trim();
  }
  return null;
}

function collectFiles(currentDir: string, out: string[]) {
  const entries = readdirSync(currentDir, { withFileTypes: true }).sort(
    (a, b) => a.name.localeCompare(b.name),
  );
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      collectFiles(fullPath, out);
      continue;
    }
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (DOC_EXTENSIONS.has(ext)) {
      out.push(fullPath);
    }
  }
}

function parseStringField(
  data: Record<string, string | boolean>,
  key: string,
): string {
  const value = data[key];
  return typeof value === "string" ? value.trim() : "";
}

function resolveCategory(
  relativePath: string,
  frontmatterCategory: string,
): {
  readonly categoryName: string | null;
  readonly categorySlug: string | null;
} {
  const segments = relativePath.split("/");
  const topDir = segments.length > 1 ? segments[0]! : null;
  const categoryName =
    frontmatterCategory || (topDir ? humanizeName(topDir) : null);
  const categorySlug = categoryName ? slugify(categoryName) || null : null;
  return { categoryName, categorySlug };
}

function validateDocsDirectory(
  dir: string,
): Result.Result<string, InvalidArgument> {
  const resolved = path.resolve(dir);
  let stats: ReturnType<typeof statSync>;
  try {
    stats = statSync(resolved);
  } catch {
    return Result.fail(
      new InvalidArgument({
        message: `Directory not found: ${dir}`,
        hint: "Pass an existing folder containing .md, .mdx, or .txt files.",
      }),
    );
  }
  if (!stats.isDirectory()) {
    return Result.fail(
      new InvalidArgument({
        message: `Not a directory: ${dir}`,
        hint: "Pass a folder path rather than a single file.",
      }),
    );
  }
  return Result.succeed(resolved);
}

function buildScannedDoc(rootDir: string, filePath: string): ScannedDoc {
  const relativePath = path
    .relative(rootDir, filePath)
    .split(path.sep)
    .join("/");
  const fileName = path.basename(filePath);
  const ext = path.extname(fileName).toLowerCase();
  const stem = path.basename(fileName, ext);
  const { data, body } = parseFrontmatter(readFileSync(filePath, "utf8"));

  const fmTitle = parseStringField(data, "title");
  const fmSlug = parseStringField(data, "slug");
  const fmDescription = parseStringField(data, "description");
  const fmCategory = parseStringField(data, "category");
  const fmPublished =
    typeof data.published === "boolean" ? data.published : undefined;

  const title = fmTitle || extractH1(body) || humanizeName(stem);
  const slug = slugify(fmSlug || stem || title) || "article";
  const { categoryName, categorySlug } = resolveCategory(
    relativePath,
    fmCategory,
  );

  return {
    filePath,
    relativePath,
    fileName,
    mimeType: ext === ".txt" ? "text/plain" : "text/markdown",
    title,
    slug,
    description: fmDescription || null,
    categoryName,
    categorySlug,
    content: body.trim(),
    ...(fmPublished !== undefined ? { published: fmPublished } : {}),
  };
}

export function scanDocsDirectory(
  dir: string,
): Result.Result<ReadonlyArray<ScannedDoc>, InvalidArgument> {
  const validated = validateDocsDirectory(dir);
  if (Result.isFailure(validated)) return Result.fail(validated.failure);

  const files: string[] = [];
  collectFiles(validated.success, files);
  return Result.succeed(
    files.map((filePath) => buildScannedDoc(validated.success, filePath)),
  );
}
