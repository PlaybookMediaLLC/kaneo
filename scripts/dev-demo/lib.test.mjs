import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import { test } from "node:test";
import {
  AI_DEFAULTS,
  aiEnv,
  composeImage,
  demoEnv,
  isPortInUse,
  parseArgs,
} from "./lib.mjs";

const secrets = {
  AUTH_SECRET: "auth",
  NOTIFICATION_SECRET_ENCRYPTION_KEY: "enc",
  POSTGRES_PASSWORD: "p@ss/word",
  QUILLS_DEMO_PASSWORD: "demo",
};
const ports = { db: 1, api: 2, web: 3, smtp: 4, inbox: 5 };

test("parseArgs accepts --reset and --modules and refuses other arguments", () => {
  assert.deepEqual(parseArgs([]), { reset: false, modules: null });
  assert.deepEqual(parseArgs(["--", "--reset"]), {
    reset: true,
    modules: null,
  });
  assert.deepEqual(parseArgs(["--modules=portal,team"]), {
    reset: false,
    modules: "portal,team",
  });
  assert.deepEqual(parseArgs(["--reset", "--modules=portal,ai-studio"]), {
    reset: true,
    modules: "portal,ai-studio",
  });
  assert.throws(() => parseArgs(["--modules="]), /Missing value for --modules/);
  assert.throws(() => parseArgs(["--rest"]), /Unknown argument --rest/);
});

test("aiEnv is off without a key, and takes only the file's QUILLS_AI_ keys", () => {
  assert.equal(aiEnv({}), null);
  assert.equal(aiEnv({ QUILLS_AI_API_KEY: "" }), null);
  assert.deepEqual(
    aiEnv({ QUILLS_AI_API_KEY: "k", QUILLS_AI_MODEL: "m", DATABASE_URL: "x" }),
    {
      ...AI_DEFAULTS,
      QUILLS_AI_API_KEY: "k",
      QUILLS_AI_MODEL: "m",
    },
  );
});

test("demoEnv points every URL and the database at the demo stack", () => {
  const env = demoEnv(
    { PATH: "/bin", QUILLS_AI_API_KEY: "shell", SMTP_HOST: "mail" },
    secrets,
    null,
    ports,
  );
  const database = "postgresql://kaneo:p%40ss%2Fword@127.0.0.1:1/kaneo";
  assert.equal(env.PATH, "/bin");
  assert.equal(env.DATABASE_URL, database);
  assert.equal(env.QUILLS_MIGRATION_DATABASE_URL, database);
  assert.equal(env.AUTH_SECRET, "auth");
  assert.equal(env.NOTIFICATION_SECRET_ENCRYPTION_KEY, "enc");
  assert.equal(env.QUILLS_DEMO_PASSWORD, "demo");
  assert.equal(env.KANEO_API_PORT, "2");
  for (const key of ["KANEO_API_URL", "KANEO_INTERNAL_API_URL", "VITE_API_URL"])
    assert.equal(env[key], "http://127.0.0.1:2");
  for (const key of ["KANEO_CLIENT_URL", "CORS_ORIGINS", "VITE_CLIENT_URL"])
    assert.equal(env[key], "http://127.0.0.1:3");
  // Kaneo's mail goes to the local catcher, whatever the shell or a root .env says.
  assert.equal(env.SMTP_HOST, "127.0.0.1");
  assert.equal(env.SMTP_PORT, "4");
  assert.equal(env.SMTP_SECURE, "false");
  // Quills mail goes to the same catcher, with no login.
  assert.equal(env.EMAIL_SMTP_HOST, "127.0.0.1");
  assert.equal(env.EMAIL_SMTP_PORT, "4");
  assert.equal(env.EMAIL_SMTP_SECURE, "false");
  assert.equal(env.EMAIL_FROM, "Kaneo demo <demo@example.test>");
  for (const key of [
    "SMTP_USER",
    "EMAIL_SMTP_USER",
    "EMAIL_SMTP_PASS",
    "RESEND_API_KEY",
    "REDIS_URL",
  ])
    assert.equal(env[key], "");
  // AI off: an empty key also wins over a key in a root .env.
  assert.equal(env.QUILLS_AI_API_KEY, "");
});

test("demoEnv adds the AI settings when AI is on", () => {
  const env = demoEnv({}, secrets, aiEnv({ QUILLS_AI_API_KEY: "k" }), ports);
  assert.equal(env.QUILLS_AI_API_KEY, "k");
  assert.equal(env.QUILLS_AI_BASE_URL, "https://openrouter.ai/api/v1");
});

test("composeImage reads the postgres image of the repository's compose.yml", () => {
  const compose = readFileSync(
    new URL("../../compose.yml", import.meta.url),
    "utf8",
  );
  assert.match(composeImage(compose), /^pgvector\/pgvector:/);
  assert.throws(() => composeImage("services:\n  web:\n    image: x\n"));
});

test("isPortInUse is true only while a server listens", async () => {
  const server = createServer().listen(0, "127.0.0.1");
  await new Promise((done) => server.once("listening", done));
  const { port } = server.address();
  assert.equal(await isPortInUse(port), true);
  await new Promise((done) => server.close(done));
  assert.equal(await isPortInUse(port), false);
});
