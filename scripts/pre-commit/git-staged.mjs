import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const PATHSPEC_CHUNK_SIZE = 500;
const REGULAR_FILE_MODES = new Set(["100644", "100755"]);

/**
 * Parse `git diff --cached --raw --no-renames -z` output.
 * Each record is `:<oldMode> <newMode> <oldHash> <newHash> <status>\0<path>\0`.
 * Only regular file blobs (100644/100755) enter `addedOrModified`; symlinks
 * (120000) and gitlinks (160000) are tracked in `allTouched` without being
 * sent to formatters, linters, or AST scanners.
 */
export function parseCachedDiffRawZ(rawOutput) {
  const addedOrModified = [];
  const deleted = [];
  const allTouched = new Set();

  if (!rawOutput) {
    return { addedOrModified, deleted, allTouched: [] };
  }

  const tokens = rawOutput.split("\0");
  for (let i = 0; i + 1 < tokens.length; i += 2) {
    const meta = tokens[i];
    const rawPath = tokens[i + 1];
    if (!meta || !rawPath) continue;

    const parts = meta.replace(/^:/, "").split(" ");
    const newMode = parts[1] ?? "";
    const status = parts[4] ?? "";
    const filePath = rawPath.replace(/\\/g, "/");

    allTouched.add(filePath);
    if (status === "D") {
      deleted.push(filePath);
    } else if (REGULAR_FILE_MODES.has(newMode)) {
      addedOrModified.push(filePath);
    }
  }

  return {
    addedOrModified: [...new Set(addedOrModified)].sort(),
    deleted: [...new Set(deleted)].sort(),
    allTouched: [...allTouched].sort(),
  };
}

async function findUnstagedSubset(rootDir, files) {
  if (files.length === 0) return new Set();
  const unstaged = new Set();
  for (let i = 0; i < files.length; i += PATHSPEC_CHUNK_SIZE) {
    const chunk = files.slice(i, i + PATHSPEC_CHUNK_SIZE);
    const { stdout } = await execFileAsync(
      "git",
      [
        "--literal-pathspecs",
        "diff-files",
        "--name-only",
        "-z",
        "--",
        ...chunk,
      ],
      {
        cwd: rootDir,
        encoding: "utf8",
        maxBuffer: 16 * 1024 * 1024,
      },
    );
    for (const entry of stdout.split("\0")) {
      if (entry) unstaged.add(entry.replace(/\\/g, "/"));
    }
  }
  return unstaged;
}

/**
 * Collect staged files without walking the working tree (`git status` or
 * unfiltered `git diff-files` stats thousands of files in a monorepo).
 */
export async function getStagedFiles(rootDir) {
  const { stdout } = await execFileAsync(
    "git",
    ["diff", "--cached", "--raw", "--no-renames", "-z"],
    {
      cwd: rootDir,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  const { addedOrModified, deleted, allTouched } = parseCachedDiffRawZ(stdout);

  if (addedOrModified.length === 0) {
    return {
      addedOrModified,
      deleted,
      fullyStaged: [],
      partiallyStaged: [],
      allTouched,
    };
  }

  const unstagedSet = await findUnstagedSubset(rootDir, addedOrModified);
  const fullyStaged = [];
  const partiallyStaged = [];
  for (const filePath of addedOrModified) {
    if (unstagedSet.has(filePath)) partiallyStaged.push(filePath);
    else fullyStaged.push(filePath);
  }

  return {
    addedOrModified,
    deleted,
    fullyStaged,
    partiallyStaged,
    allTouched,
  };
}

export function readStagedBlobBuffer(rootDir, relPath) {
  return execFileSync("git", ["show", `:0:${relPath}`], {
    cwd: rootDir,
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 32 * 1024 * 1024,
  });
}

export function readStagedBlob(rootDir, relPath) {
  return readStagedBlobBuffer(rootDir, relPath).toString("utf8");
}

function isMissingFromIndexError(error) {
  const stderr = error?.stderr ? String(error.stderr) : "";
  return (
    error?.status === 128 &&
    (/does not exist in/i.test(stderr) ||
      /does not exist \(neither on disk nor in the index\)/i.test(stderr) ||
      /exists on disk, but not in/i.test(stderr) ||
      /path .* not in the index/i.test(stderr) ||
      /invalid object name/i.test(stderr))
  );
}

/**
 * Read a file from the git index, returning `null` only when the path is not
 * present in the index. Unexpected git or buffer errors propagate (fail closed).
 */
export function tryReadStagedBlob(rootDir, relPath) {
  try {
    return readStagedBlob(rootDir, relPath);
  } catch (error) {
    if (isMissingFromIndexError(error)) return null;
    throw error;
  }
}

export function listIndexedFiles(rootDir, pathPrefix) {
  const stdout = execFileSync(
    "git",
    ["--literal-pathspecs", "ls-files", "--cached", "-z", "--", pathPrefix],
    {
      cwd: rootDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  return stdout
    .split("\0")
    .filter(Boolean)
    .map((entry) => entry.replace(/\\/g, "/"))
    .sort();
}

export async function stageFiles(rootDir, files) {
  if (files.length === 0) return;
  for (let i = 0; i < files.length; i += PATHSPEC_CHUNK_SIZE) {
    const chunk = files.slice(i, i + PATHSPEC_CHUNK_SIZE);
    await execFileAsync("git", ["--literal-pathspecs", "add", "--", ...chunk], {
      cwd: rootDir,
      encoding: "utf8",
      maxBuffer: 8 * 1024 * 1024,
    });
  }
}
