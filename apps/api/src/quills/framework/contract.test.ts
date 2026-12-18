import { Readable } from "node:stream";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { samplePdf } from "../assistant/pdf.fixture";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as kaneo from "../../database/schema";
import quillsRouter from "../index";
import * as appFixtures from "../apps/index.fixture";
import * as automationFixtures from "../automation/index.fixture";
import * as assistantFixtures from "../assistant/index.fixture";
import * as contentFixtures from "../content/index.fixture";
import * as deliveryFixtures from "../delivery/index.fixture";
import publicRouter from "../public";
import * as directoryFixtures from "../directory/index.fixture";
import * as feedbackFixtures from "../feedback/core.fixture";
import * as fileFixtures from "../files/routes.fixture";
import * as contextFixtures from "../index.fixture";
import * as inboundFixtures from "../inbound/email.fixture";
import * as integrationFixtures from "../integrations/index.fixture";
import * as jobFixtures from "../jobs/routes.fixture";
import * as wakeFixtures from "../jobs/wake.fixture";
import * as linkFixtures from "../links.fixture";
import * as portalFixtures from "../portal/index.fixture";
import * as operationsFixtures from "../operations/index.fixture";
import * as reportingFixtures from "../reporting/index.fixture";
import * as settingsFixtures from "../settings/index.fixture";
import * as teamFixtures from "../teams.fixture";
import * as taxonomyFixtures from "../feedback/taxonomy.fixture";
import * as widgetFixtures from "../widget/index.fixture";
import * as ticketFixtures from "../support/tickets-router.fixture";
import * as supportFixtures from "../support/index.fixture";
import * as privacyFixtures from "../privacy/index.fixture";
import * as releaseFixtures from "../releases/index.fixture";
import * as agentIntakeFixtures from "../agent-intake/routes.fixture";
import * as shareFixtures from "../shares.fixture";
import * as workItemLinkFixtures from "../links/index.fixture";
import * as mailboxFixtures from "../mailboxes/index.fixture";
import * as socialChannelFixtures from "../channels/social.fixture";
import * as voiceChannelFixtures from "../channels/voice.fixture";
import {
  checkRoute,
  contractApp,
  contractEnv,
  contractSession,
  startContract,
  stopContract,
  unregisteredRoutes,
  type Fixture,
} from "./contract";
import { registry } from "./registry";

let pool: Pool;
vi.mock("../../database/index", () => ({
  getDatabasePool: () => pool,
  get schema() {
    return kaneo;
  },
  default: new Proxy(
    {},
    {
      get(_target, property) {
        const db = drizzle(pool, { schema: kaneo });
        const value = Reflect.get(db, property);
        return typeof value === "function" ? value.bind(db) : value;
      },
    },
  ),
}));
// Object-store network calls only: an upload exists with its declared size and type.
vi.mock("../../storage/s3", async (original) => ({
  ...(await original<typeof import("../../storage/s3")>()),
  verifyTaskAssetUpload: vi.fn(
    async (_key: string, expected: { size: number; contentType: string }) =>
      expected,
  ),
}));
// The upload digest reads through its own client: answer that GET with the stored bytes.
vi.spyOn(S3Client.prototype, "send").mockImplementation((async (
  command: unknown,
) => {
  if (!(command instanceof GetObjectCommand))
    throw new Error("Unexpected storage call");
  const key = command.input.Key ?? "";
  return {
    Body: Readable.from([
      key.endsWith(".pdf")
        ? Buffer.from(samplePdf("Refunds take 5 business days."))
        : key.endsWith(".eml")
          ? Buffer.from(
              "From: vip@client.test\r\nTo: support@acme.test\r\nSubject: Private Thread\r\nMessage-ID: <reproc@client.test>\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=utf-8\r\n\r\nReprocessed body",
            )
          : Buffer.from([
              0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00,
              0x0d,
            ]),
    ]),
  };
}) as never);
// Portal routes read the Kaneo session; the contract signs in the x-test-user account instead.
vi.mock("../../utils/get-user-session", () => ({
  getUserSession: (headers: Headers) => contractSession(headers),
}));
const url = process.env.QUILLS_TEST_DATABASE_URL;
const fixtures: Record<string, Fixture> = {
  ...contextFixtures,
  ...fileFixtures,
  ...feedbackFixtures,
  ...deliveryFixtures,
  ...jobFixtures,
  ...linkFixtures,
  ...teamFixtures,
  ...directoryFixtures,
  ...settingsFixtures,
  ...taxonomyFixtures,
  ...portalFixtures,
  ...widgetFixtures,
  ...contentFixtures,
  ...integrationFixtures,
  ...operationsFixtures,
  ...ticketFixtures,
  ...supportFixtures,
  ...reportingFixtures,
  ...automationFixtures,
  ...assistantFixtures,
  ...inboundFixtures,
  ...wakeFixtures,
  ...appFixtures,
  ...privacyFixtures,
  ...releaseFixtures,
  ...agentIntakeFixtures,
  ...shareFixtures,
  ...workItemLinkFixtures,
  ...mailboxFixtures,
  ...socialChannelFixtures,
  ...voiceChannelFixtures,
};
const app = contractApp(quillsRouter, publicRouter);
// CI runs the routes in shards ("2/3"). Each fingerprint hashes every row that earlier routes seeded.
const shardSpec = process.env.QUILLS_CONTRACT_SHARD ?? "1/1";
const [shard, shards] = shardSpec.split("/").map(Number) as [number, number];
if (!(Number.isInteger(shard) && shard >= 1 && shard <= shards))
  throw new Error(`QUILLS_CONTRACT_SHARD must be i/n, got ${shardSpec}`);
const routes = [...registry.keys()].filter((_, i) => i % shards === shard - 1);

describe.skipIf(!url)("Albus route contract", () => {
  beforeAll(async () => {
    // Presigning is local; these values never reach a network.
    vi.stubEnv("S3_ENDPOINT", "http://127.0.0.1:9");
    vi.stubEnv("S3_BUCKET", "quills-contract");
    vi.stubEnv("S3_ACCESS_KEY_ID", "contract");
    vi.stubEnv("S3_SECRET_ACCESS_KEY", "contract-secret");
    vi.stubEnv("S3_KEY_PREFIX", "");
    vi.stubEnv(
      "MAILBOX_CREDENTIAL_ENCRYPTION_KEY",
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    );
    pool = new Pool({ connectionString: url, max: 5 });
    await startContract(pool, url!);
  }, 120000);
  // The teardown deletes two workspaces with the rows of every route. It needs more than the 10-second default.
  afterAll(async () => {
    vi.unstubAllEnvs();
    await stopContract();
  }, 120000);

  it("mounts every Albus route through defineQuillsRoute", () => {
    expect(registry.size).toBeGreaterThan(0);
    expect(unregisteredRoutes(app)).toEqual([]);
  });
  it.each(routes.map((d) => [d.operationId, d] as const))(
    "%s passes every contract check",
    async (operationId, d) => {
      const fixture = fixtures[operationId];
      const cleanup = await fixture?.setup?.(contractEnv());
      try {
        expect(await checkRoute(app, d, fixture)).toEqual([]);
      } finally {
        await cleanup?.();
      }
    },
    60000,
  );
});
