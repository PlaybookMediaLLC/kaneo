import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import * as fs from "node:fs";
import { join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import * as clack from "@clack/prompts";
import { CONTAINER } from "../dev-demo/docker.mjs";
import { VALID_MODULE_NAMES } from "./catalog.mjs";
import { formatProgressMessage, printNote } from "./format.mjs";
import { redactDatabaseUrl, runSeed } from "./runner.mjs";

const NAME_RE = /^[a-z0-9][a-z0-9_-]{0,47}$/;
const LOCAL = new Set(["localhost", "127.0.0.1"]);
const DUMP_FLAGS = ["--no-owner"];
const RESTORE_FLAGS = ["--single-transaction", "-v", "ON_ERROR_STOP=1"];
export const RESTORE_PREAMBLE = `${[
  "DO $$ DECLARE r RECORD; BEGIN FOR r IN SELECT nspname FROM pg_namespace WHERE nspname NOT LIKE 'pg_%' AND nspname <> 'information_schema' LOOP EXECUTE format('DROP SCHEMA %I CASCADE', r.nspname); END LOOP; END $$;",
  "CREATE SCHEMA IF NOT EXISTS public;",
].join("\n")}\n`;
const JOURNALS = [
  "apps/api/drizzle/meta/_journal.json",
  "apps/api/drizzle/quills/meta/_journal.json",
];
export const getSnapshotDir = (r) => join(r, ".cache/dev-demo/snapshots");
const fmtSize = (b) =>
  b >= 1e6 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, b >> 10)} KB`;
const fmtAge = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return "just now";
  const [d, u] = s < 3600 ? [60, "m"] : s < 86400 ? [3600, "h"] : [86400, "d"];
  return `${Math.floor(s / d)}${u} ago`;
};

export function assertLocalSnapshotAllowed(url, env = process.env.NODE_ENV) {
  if (/^production$/i.test(String(env || "").trim()))
    throw new Error("Refusing snapshot in NODE_ENV=production.");
  let u;
  try {
    u = new URL(url || "");
  } catch {
    throw new Error("Valid local DATABASE_URL required.");
  }
  if (!/^postgres(?:ql)?:$/.test(u.protocol))
    throw new Error(`Unsupported protocol: ${u.protocol}`);
  const host = u.hostname.toLowerCase();
  if (!LOCAL.has(host))
    throw new Error(`Non-local host "${host}" (${redactDatabaseUrl(url)}).`);
}

export function sanitizeSnapshotName(name) {
  const val = String(name ?? "").trim();
  if (!NAME_RE.test(val)) throw new Error(`Invalid snapshot name "${val}".`);
  return val;
}

export function computeSchemaFingerprint(root) {
  const h = createHash("sha256");
  for (const rel of JOURNALS) {
    const abs = join(root, rel);
    if (!fs.existsSync(abs)) throw new Error(`Missing journal: ${rel}`);
    h.update(`${rel}\n${fs.readFileSync(abs, "utf8")}\n`);
  }
  return h.digest("hex");
}

function buildPgCmd(dump, db) {
  if (db.source === "dev-demo") {
    const sub = dump
      ? ["pg_dump", "-U", "kaneo", "-d", "kaneo", ...DUMP_FLAGS]
      : ["psql", ...RESTORE_FLAGS, "-U", "kaneo", "-d", "kaneo"];
    const args = ["exec", "-i", CONTAINER, ...sub];
    return { cmd: "docker", args, env: process.env };
  }
  const u = new URL(db.databaseUrl);
  const env = { ...process.env, DATABASE_URL: db.databaseUrl };
  if (u.password) env.PGPASSWORD = decodeURIComponent(u.password);
  u.password = "";
  const flags = dump ? DUMP_FLAGS : RESTORE_FLAGS;
  return {
    cmd: dump ? "pg_dump" : "psql",
    args: [...flags, "-d", u.toString()],
    env,
  };
}

async function* createRestoreInput(filePath, preamble) {
  if (preamble) yield preamble;
  for await (const chunk of fs.createReadStream(filePath)) yield chunk;
}

async function execPg(spec, spawnFn, io, label) {
  const stdio = [io.in ? "pipe" : "ignore", io.out ? "pipe" : "ignore", "pipe"];
  const child = spawnFn(spec.cmd, spec.args, { env: spec.env, stdio });
  const errs = [];
  child.stderr.on("data", (c) => errs.push(String(c)));
  if (io.in) child.stdin.on("error", () => undefined);
  const exit = new Promise((ok, no) =>
    child.once("error", no).once("close", (c) => ok(c ?? 1)),
  );
  const skip = (e) => {
    if (!["EPIPE", "ERR_STREAM_PREMATURE_CLOSE"].includes(e?.code)) throw e;
  };
  try {
    const p = io.out
      ? pipeline(child.stdout, fs.createWriteStream(io.out))
      : pipeline(createRestoreInput(io.in, io.preamble), child.stdin).catch(
          skip,
        );
    const [code] = await Promise.all([exit, p]);
    if (code !== 0)
      throw new Error(`${label} failed (${code}): ${errs.join("").trim()}`);
  } catch (e) {
    const m = String(e?.message || e);
    throw new Error(m.replace(/postgres(?:ql)?:\/\/[^@\s]+@/gi, "pg://***@"));
  }
}

function paths(root, name) {
  const safeName = sanitizeSnapshotName(name);
  const dir = resolve(getSnapshotDir(root));
  const sql = resolve(dir, `${safeName}.sql`);
  return { safeName, dir, sql, meta: resolve(dir, `${safeName}.meta.json`) };
}

export async function saveSnapshot(opts) {
  const db = opts.dbConfig;
  assertLocalSnapshotAllowed(db?.databaseUrl, opts.nodeEnv);
  const p = paths(opts.root, opts.name ?? "maximal");
  const fp = computeSchemaFingerprint(opts.root);
  fs.mkdirSync(p.dir, { recursive: true });
  const tag = `${process.pid}.${randomBytes(4).toString("hex")}`;
  const [tSql, tMeta] = [`${p.sql}.tmp.${tag}`, `${p.meta}.tmp.${tag}`];
  const t0 = Date.now();
  try {
    const cmd = buildPgCmd(true, db);
    await execPg(cmd, opts.spawnFn ?? spawn, { out: tSql }, "pg_dump");
    const sizeBytes = fs.statSync(tSql).size;
    if (sizeBytes === 0) throw new Error("pg_dump produced an empty snapshot.");
    const target = db.target || redactDatabaseUrl(db.databaseUrl);
    const meta = {
      name: p.safeName,
      createdAt: new Date().toISOString(),
      schemaFingerprint: fp,
      target,
      sizeBytes,
      durationMs: Date.now() - t0,
    };
    fs.writeFileSync(tMeta, `${JSON.stringify(meta, null, 2)}\n`);
    fs.renameSync(tSql, p.sql);
    fs.renameSync(tMeta, p.meta);
    return meta;
  } catch (err) {
    for (const f of [tSql, tMeta]) fs.rmSync(f, { force: true });
    throw err;
  }
}

export async function restoreSnapshot(opts) {
  const db = opts.dbConfig;
  assertLocalSnapshotAllowed(db?.databaseUrl, opts.nodeEnv);
  const p = paths(opts.root, opts.name ?? "maximal");
  if (!fs.existsSync(p.sql) || !fs.existsSync(p.meta))
    throw new Error(`Snapshot "${p.safeName}" not found.`);
  const meta = JSON.parse(fs.readFileSync(p.meta, "utf8"));
  const stale = meta.schemaFingerprint !== computeSchemaFingerprint(opts.root);
  if (stale && !opts.force)
    throw new Error(`Snapshot "${p.safeName}" is stale. Pass --force.`);
  const t0 = Date.now();
  const cmd = buildPgCmd(false, db);
  await execPg(
    cmd,
    opts.spawnFn ?? spawn,
    { in: p.sql, preamble: RESTORE_PREAMBLE },
    "psql",
  );
  const sizeBytes = fs.statSync(p.sql).size;
  return { name: p.safeName, durationMs: Date.now() - t0, sizeBytes, stale };
}

export function listSnapshots({ root }) {
  const dir = getSnapshotDir(root);
  if (!fs.existsSync(dir)) return [];
  const hasJ = JOURNALS.every((j) => fs.existsSync(join(root, j)));
  const hash = hasJ ? computeSchemaFingerprint(root) : null;
  const rows = [];
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith(".meta.json")) continue;
    const sql = join(dir, `${f.slice(0, -10)}.sql`);
    if (!fs.existsSync(sql)) continue;
    try {
      const m = JSON.parse(fs.readFileSync(join(dir, f), "utf8"));
      const ageMs = Math.max(0, Date.now() - Date.parse(m.createdAt) || 0);
      const sizeLabel = fmtSize(m.sizeBytes ?? fs.statSync(sql).size);
      const current = Boolean(hash && m.schemaFingerprint === hash);
      rows.push({ ...m, sizeLabel, ageMs, ageLabel: fmtAge(ageMs), current });
    } catch {
      continue;
    }
  }
  const ts = (x) => Date.parse(x.createdAt) || 0;
  return rows.sort((a, b) => ts(b) - ts(a));
}

export async function fastResetMaximal(opts) {
  assertLocalSnapshotAllowed(opts.dbConfig?.databaseUrl, opts.nodeEnv);
  const cur = listSnapshots({ root: opts.root });
  if (cur.some((s) => s.name === "maximal" && s.current)) {
    const r = await restoreSnapshot({ ...opts, name: "maximal" });
    return {
      mode: "snapshot",
      durationMs: r.durationMs,
      sizeBytes: r.sizeBytes,
    };
  }
  const t0 = Date.now();
  const seed = opts.runSeedFn ?? runSeed;
  await seed({ ...opts, modules: [...VALID_MODULE_NAMES], reset: true });
  const snapshot = await saveSnapshot({ ...opts, name: "maximal" });
  return { mode: "seed", durationMs: Date.now() - t0, snapshot };
}

async function spin(msg, fn) {
  const s = clack.spinner();
  s.start(msg);
  try {
    s.stop(await fn(s));
  } catch (e) {
    s.error("Failed.");
    throw e;
  }
}

export async function promptSnapshotMenu({ root, dbConfig }) {
  assertLocalSnapshotAllowed(dbConfig?.databaseUrl);
  const opt = (value, label, hint) => ({ value, label, hint });
  const check = (v) =>
    NAME_RE.test(String(v ?? "").trim()) ? undefined : "Invalid name.";
  while (true) {
    const list = listSnapshots({ root });
    const hasMax = list.some((s) => s.name === "maximal" && s.current);
    const options = [
      opt("fast-reset", "Fast-reset maximal", hasMax ? "<1s" : "Seed+save"),
      opt("save", "Save snapshot"),
      opt("restore", "Restore snapshot", `${list.length} saved`),
      opt("list", "List snapshots"),
      opt("back", "Back"),
    ];
    const act = await clack.select({ message: "DB snapshots", options });
    if (clack.isCancel(act) || act === "back") return;
    if (act === "fast-reset") {
      await spin("Fast-resetting...", async (s) => {
        const onProgress = (e) => s.message(formatProgressMessage(e));
        const r = await fastResetMaximal({ root, dbConfig, onProgress });
        return `${r.mode} reset in ${r.durationMs}ms.`;
      });
    } else if (act === "save") {
      const name = await clack.text({
        message: "Name",
        initialValue: "maximal",
        validate: check,
      });
      if (clack.isCancel(name)) continue;
      await spin(`Saving ${name}...`, async () => {
        const m = await saveSnapshot({ root, name, dbConfig });
        return `Saved ${m.name} (${fmtSize(m.sizeBytes)}).`;
      });
    } else if (act === "restore") {
      if (!list.length) {
        clack.log.warn("No snapshots.");
        continue;
      }
      const ro = list.map((s) => {
        const st = s.current ? "" : ", STALE";
        return opt(s.name, s.name, `${s.sizeLabel}, ${s.ageLabel}${st}`);
      });
      const pick = await clack.select({ message: "Restore", options: ro });
      if (clack.isCancel(pick)) continue;
      const force = !list.find((s) => s.name === pick).current;
      const m = `Force stale "${pick}"?`;
      if (force && (await clack.confirm({ message: m })) !== true) continue;
      await spin(`Restoring ${pick}...`, async () => {
        const r = await restoreSnapshot({ root, name: pick, dbConfig, force });
        return `Restored ${r.name} in ${r.durationMs}ms.`;
      });
    } else {
      const row = (s) =>
        `${s.name.padEnd(16)} ${s.sizeLabel.padEnd(8)} ${s.ageLabel.padEnd(8)} ${s.current ? "current" : "stale"}`;
      printNote(list.length ? list.map(row).join("\n") : "None.", "Snapshots");
    }
  }
}
