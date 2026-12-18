import { createHash, randomUUID } from "node:crypto";
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createId } from "@paralleldrive/cuid2";
import { and, eq, inArray, like, lt } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import mainDb from "../../database";
import type { Database } from "../../database/quills/client";
import { jobLeaseTable } from "../../database/schema";
import { matchesRasterMagicBytes } from "./raster-magic";
import {
  lockStorageObjects,
  queueStorageCleanup,
  withStorageObject,
} from "../../storage/cleanup-queue";
import { describeStorageError } from "../../storage/describe-storage-error";
import {
  buildLocalSignedUrl,
  getLocalObject,
  getStorageDriver,
  headLocalObject,
  putLocalObject,
  signLocalStorageToken,
} from "../../storage/local-driver";
import {
  applyKeyPrefix,
  getFileExtension,
  InvalidUploadedAssetError,
  isImageContentType,
  quillsStorageConfig,
  resolveS3Credentials,
  sanitizePathSegment,
  validateTaskAssetUploadInput,
  readS3ObjectHeaderBytes,
  verifyTaskAssetUpload,
} from "../../storage/s3";
import { z } from "../../openapi";
import {
  avatarContentTypes,
  MAX_CUSTOMER_AVATAR_BYTES,
} from "../files/customer-avatar";

export { isImageContentType };

// Managed Quills uploads on Kaneo's storage: server-derived keys, presigned PUT (or signed local
// upload route when STORAGE_DRIVER=local), then a verification lease that protects the object
// until the scoped transaction commits its reference.

export const contentPurposes = [
  "file",
  "post_image",
  "changelog_image",
] as const;
export const settingsPurposes = [
  "logo",
  "favicon",
  "header_logo",
  "assistant_avatar",
  "widget_hero",
  "widget_icon",
] as const;
/** Purposes registered in `quills.files`. Settings keys register in their own column. */
export const filePurposes = [...contentPurposes, "assistant_avatar"] as const;
/**
 * Portal and widget uploads. Their keys have one more path segment, the customer's ID, so a
 * customer can verify only its own uploads.
 */
export const customerPurposes = [
  "customer_file",
  "customer_image",
  "customer_avatar",
] as const;
export type Purpose =
  | (typeof contentPurposes)[number]
  | (typeof settingsPurposes)[number]
  | (typeof customerPurposes)[number];
const isCustomerPurpose = (purpose: Purpose | "export") =>
  (customerPurposes as readonly string[]).includes(purpose);
/** What a customer may attach besides images: no markup, scripts or executables. */
const customerFileTypes = new Set([
  "application/pdf",
  "text/plain",
  "text/csv",
]);

const contentType = z
  .string()
  .trim()
  .toLowerCase()
  .max(100)
  .regex(
    /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/,
    "Invalid content type",
  )
  .openapi({
    description:
      "MIME type of the file, for example image/png. The upload must send the same Content-Type.",
    example: "image/png",
  });
// The configured S3_MAX_IMAGE_UPLOAD_BYTES limit applies at run time.
const size = z
  .number()
  .int()
  .positive()
  .max(1024 ** 3)
  .openapi({
    description:
      "Size of the file in bytes. The upload may not send more. A server limit on file size also applies.",
    example: 48213,
  });

export const uploadRequest = <P extends readonly [Purpose, ...Purpose[]]>(
  purposes: P,
) =>
  z.object({
    purpose: z.enum(purposes).openapi({
      description:
        "What the file is for. It decides the allowed types and where the file is stored.",
      example: purposes[0],
    }),
    filename: z.string().trim().min(1).max(255).openapi({
      description:
        "The file's name on the caller's device. Its extension is kept on the stored file.",
      example: "screenshot.png",
    }),
    contentType,
    size,
  });
export const uploadResponse = z.object({
  key: z.string().openapi({
    description:
      "Storage key of the new file. Send it back unchanged when you attach or register the upload.",
  }),
  uploadUrl: z.string().openapi({
    description:
      "Short-lived URL. Send the file's bytes to it in a PUT request, with the headers below.",
    example: "https://storage.example.com/upload?token=abc123",
  }),
  headers: z
    .object({
      "Content-Type": z.string().openapi({
        description: "The content type from the request.",
        example: "image/png",
      }),
    })
    .openapi({ description: "Headers to send with the PUT request." }),
  expiresAt: z.string().openapi({
    description:
      "When uploadUrl stops working, as an ISO 8601 date and time in UTC.",
    example: "2026-03-14T09:31:53.589Z",
  }),
});
/** The object a client uploaded with a URL from an upload route. */
export const uploadedObject = z.object({
  key: z.string().min(1).max(1024).openapi({
    description: "The key from the upload response.",
  }),
  contentType,
  size,
});

export const isQuillsStorageConfigured = () => {
  if (getStorageDriver() === "local") return true;
  try {
    quillsStorageConfig();
    return true;
  } catch {
    return false;
  }
};

type StorageConfig = ReturnType<typeof quillsStorageConfig>;
/** The feedback app's bucket: QUILLS_STORAGE_* (for example R2) when set, else Kaneo's. */
function storage() {
  try {
    return quillsStorageConfig();
  } catch {
    throw new HTTPException(503, { message: "File storage is not configured" });
  }
}

// ponytail: storage/s3.ts keeps its client private and signs only task and project keys, so this
// repeats its client options and cache. Use an upstream export that signs any key when one exists.
let cached: { key: string; client: S3Client } | undefined;
function client(config: StorageConfig) {
  const key = JSON.stringify([
    config.endpoint,
    config.region,
    config.accessKeyId,
    config.forcePathStyle,
  ]);
  // One client per configuration, so credentials from the default provider chain stay cached.
  if (cached?.key !== key)
    cached = {
      key,
      client: new S3Client({
        endpoint: config.endpoint,
        region: config.region,
        forcePathStyle: config.forcePathStyle,
        requestChecksumCalculation: "WHEN_REQUIRED",
        credentials: resolveS3Credentials(
          config.accessKeyId,
          config.secretAccessKey,
        ),
      }),
    };
  return cached.client;
}

/** A customer purpose takes the customer's ID as `owner`; no other purpose takes one. */
function namespace(
  keyPrefix: string,
  workspaceId: string,
  purpose: Purpose | "export",
  owner?: string,
) {
  if (isCustomerPurpose(purpose) !== Boolean(owner))
    throw new Error(`Upload owner mismatch for ${purpose}`);
  const segments = [
    "workspace",
    sanitizePathSegment(workspaceId),
    "quills",
    purpose,
    ...(owner ? [sanitizePathSegment(owner)] : []),
  ];
  return `${applyKeyPrefix(keyPrefix, segments.join("/"))}/`;
}

/** Verifies that a storage key lives strictly inside `workspaceId`'s Quills prefix. */
export function isWorkspaceQuillsStorageKey(
  storageKey: string,
  workspaceId: string,
): boolean {
  if (!storageKey || storageKey.includes("..") || storageKey.includes("\\")) {
    return false;
  }
  let keyPrefix = "";
  if (getStorageDriver() !== "local") {
    try {
      keyPrefix = quillsStorageConfig().keyPrefix ?? "";
    } catch {
      return false;
    }
  }
  const expectedPrefix = `${applyKeyPrefix(
    keyPrefix,
    `workspace/${sanitizePathSegment(workspaceId)}/quills`,
  )}/`;
  return storageKey.startsWith(expectedPrefix);
}

const MAX_WIDGET_ICON_BYTES = 512 * 1024;
const RESTRICTED_RASTER_LIMITS: Partial<
  Record<Purpose, { maxBytes: number; message: string }>
> = {
  customer_avatar: {
    maxBytes: MAX_CUSTOMER_AVATAR_BYTES,
    message: "Upload a PNG, JPEG, WebP or GIF picture of at most 1 MB.",
  },
  widget_icon: {
    maxBytes: MAX_WIDGET_ICON_BYTES,
    message: "Upload a PNG, JPEG, WebP or GIF icon of at most 512 KB.",
  },
};

function checkUpload(purpose: Purpose, type: string, bytes: number) {
  // Avatars and widget icons are served directly on public surfaces: raster-only, small files.
  const limit = RESTRICTED_RASTER_LIMITS[purpose];
  if (limit && (!avatarContentTypes.has(type) || bytes > limit.maxBytes)) {
    throw new HTTPException(400, { message: limit.message });
  }
  if (
    purpose === "customer_file"
      ? !isImageContentType(type) && !customerFileTypes.has(type)
      : purpose !== "file" && !isImageContentType(type)
  )
    throw new HTTPException(400, {
      message:
        purpose === "customer_file"
          ? "Upload an image, a PDF or a text file."
          : "Upload a supported image.",
    });
  try {
    validateTaskAssetUploadInput(type, bytes);
  } catch (error) {
    throw new HTTPException(400, { message: (error as Error).message });
  }
}

/**
 * A presigned PUT for a new key in this workspace's namespace for `purpose`. `customer`: the
 * caller's customer ID, required for customer purposes.
 */
export async function createUpload(
  workspaceId: string,
  input: z.output<ReturnType<typeof uploadRequest>>,
  customer?: string,
): Promise<z.input<typeof uploadResponse>> {
  checkUpload(input.purpose, input.contentType, input.size);
  const extension = getFileExtension(input.filename);
  if (getStorageDriver() === "local") {
    const ttl = 300;
    const key = `${namespace("", workspaceId, input.purpose, customer)}${createId()}${extension ? `.${extension}` : ""}`;
    const token = signLocalStorageToken(
      {
        op: "upload",
        key,
        contentType: input.contentType,
        maxBytes: input.size,
      },
      ttl,
    );
    return {
      key,
      uploadUrl: buildLocalSignedUrl("upload", token),
      headers: { "Content-Type": input.contentType },
      expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
    };
  }
  const config = storage();
  const key = `${namespace(config.keyPrefix, workspaceId, input.purpose, customer)}${createId()}${extension ? `.${extension}` : ""}`;
  const uploadUrl = await getSignedUrl(
    client(config),
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      ContentType: input.contentType,
      ContentLength: input.size,
    }),
    {
      expiresIn: config.presignTtlSeconds,
      signableHeaders: new Set(["content-length", "content-type"]),
    },
  );
  return {
    key,
    uploadUrl,
    // The browser sets Content-Length from the body; it is signed but must not be set by script.
    headers: { "Content-Type": input.contentType },
    expiresAt: new Date(
      Date.now() + config.presignTtlSeconds * 1000,
    ).toISOString(),
  };
}

/** RFC 6266 disposition with an ASCII fallback and an RFC 5987 UTF-8 name. */
function disposition(type: "inline" | "attachment", name: string) {
  const ascii = name.replace(/[^\x20-\x7e]|["\\]/g, "_");
  const encoded = encodeURIComponent(name).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

/** A short-lived GET for a registered file. Only images open inline. */
export async function createDownload(file: {
  storageKey: string;
  name: string;
  contentType: string;
}) {
  const disp = disposition(
    isImageContentType(file.contentType) ? "inline" : "attachment",
    file.name,
  );
  if (getStorageDriver() === "local") {
    const ttl = 300;
    const token = signLocalStorageToken(
      {
        op: "download",
        key: file.storageKey,
        contentType: file.contentType,
        disposition: disp,
      },
      ttl,
    );
    return {
      downloadUrl: buildLocalSignedUrl("download", token),
      downloadExpiresAt: new Date(Date.now() + ttl * 1000),
    };
  }
  const config = storage();
  return {
    downloadUrl: await getSignedUrl(
      client(config),
      new GetObjectCommand({
        Bucket: config.bucket,
        Key: file.storageKey,
        ResponseContentType: file.contentType,
        ResponseContentDisposition: disp,
      }),
      { expiresIn: config.presignTtlSeconds },
    ),
    downloadExpiresAt: new Date(Date.now() + config.presignTtlSeconds * 1000),
  };
}

/**
 * A short-lived inline GET for a verified image key that has no file row (a customer avatar). The
 * object keeps the image type that its verified upload stored. Null when storage is not configured.
 */
export async function imageUrl(key: string, contentType?: string) {
  if (!isQuillsStorageConfigured()) return null;
  if (getStorageDriver() === "local") {
    const token = signLocalStorageToken(
      { op: "download", key, disposition: "inline" },
      300,
    );
    return buildLocalSignedUrl("download", token);
  }
  const config = storage();
  return getSignedUrl(
    client(config),
    new GetObjectCommand({
      Bucket: config.bucket,
      Key: key,
      ResponseContentDisposition: "inline",
      ...(contentType ? { ResponseContentType: contentType } : {}),
    }),
    { expiresIn: config.presignTtlSeconds },
  );
}

/**
 * A new key for a file that the server writes, in this workspace's export namespace. Store the key
 * on its row before `putObject`, so the storage trigger queues cleanup when the row lets it go.
 */
/** A signed image URL and how long a client may keep it: until a minute before it expires. */
export async function imageRedirect(key: string, contentType?: string) {
  const url = await imageUrl(key, contentType);
  const ttl =
    getStorageDriver() === "local" ? 300 : storage().presignTtlSeconds;
  return url && { url, maxAge: Math.max(0, ttl - 60) };
}

export const exportKey = (workspaceId: string, extension: string) =>
  `${namespace(getStorageDriver() === "local" ? "" : storage().keyPrefix, workspaceId, "export")}${createId()}.${extension}`;

export const inboundEmailFileKey = (workspaceId: string, extension: string) =>
  `${namespace(getStorageDriver() === "local" ? "" : storage().keyPrefix, workspaceId, "file")}${createId()}.${extension}`;

/** Writes a file that the server generated or received from inbound email, with a time limit. */
export async function putObject(
  key: string,
  body: string | Uint8Array | Buffer,
  type: string,
) {
  if (getStorageDriver() === "local") {
    await putLocalObject(key, body, type);
    return;
  }
  const config = storage();
  await client(config).send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: body,
      ContentType: type,
    }),
    { abortSignal: AbortSignal.timeout(120_000) },
  );
}

/** Reads a stored object with a time limit. More than `maxBytes` throws. */
export async function readObject(key: string, maxBytes: number) {
  if (getStorageDriver() === "local") {
    const obj = await getLocalObject(key);
    if (!obj) throw new Error("Stored object not found");
    if (obj.size > maxBytes) throw new Error("Stored object exceeds the limit");
    return obj.body;
  }
  const config = storage();
  const object = await client(config).send(
    new GetObjectCommand({ Bucket: config.bucket, Key: key }),
    { abortSignal: AbortSignal.timeout(60_000) },
  );
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of object.Body as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > maxBytes) throw new Error("Stored object exceeds the limit");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export type VerifiedUpload = {
  key: string;
  contentType: string;
  size: number;
  /** The reference must commit before this time, or the lease no longer protects the object. */
  deadline: number;
};

// The lease name and duration of withVerifiedStorageObject in storage/cleanup-queue.ts; the cleanup
// worker skips an object while this lease is live. lifecycle.test.ts runs the real worker against it.
const LEASE_MS = 60_000;
const leaseName = (key: string) => `storage-verification:${key}`;
// Room for clock skew between API instances that read the same lease.
const SKEW_MS = 10_000;
const expired = () =>
  new HTTPException(503, {
    message: "Upload verification expired; retry the upload.",
  });

/**
 * Checks that `input.key` is an upload of this workspace for one of `purposes`, takes the shared
 * verification lease and verifies the stored object. Call from a route's `load`, never inside the
 * transaction: verification holds no pooled connection. The handler then calls `holdVerifiedUpload`.
 *
 * ponytail: a verified lease is not released after commit, because define-route has no post-commit
 * hook for mutations. It expires after 60 s (a retry of the same key in that time gets 503), and a
 * later verification deletes it.
 */
export async function verifyUpload(
  workspaceId: string,
  purposes: readonly Purpose[],
  input: z.output<typeof uploadedObject>,
  options?: { customer?: string },
): Promise<VerifiedUpload>;
export async function verifyUpload(
  workspaceId: string,
  purposes: readonly Purpose[],
  input: z.output<typeof uploadedObject>,
  options: { digest: true; customer?: string },
): Promise<VerifiedUpload & { sha256: string }>;
/** `customer`: the caller's customer ID, required for customer purposes. */
export async function verifyUpload(
  workspaceId: string,
  purposes: readonly Purpose[],
  input: z.output<typeof uploadedObject>,
  options: { digest?: boolean; customer?: string } = {},
): Promise<VerifiedUpload & { sha256?: string }> {
  const isLocal = getStorageDriver() === "local";
  const config = isLocal ? null : storage();
  const keyPrefix = config ? config.keyPrefix : "";
  const prefix = (p: Purpose) =>
    namespace(keyPrefix, workspaceId, p, options.customer);
  const purpose = purposes.find((p) => input.key.startsWith(prefix(p)));
  const suffix = purpose ? input.key.slice(prefix(purpose).length) : "";
  // Another workspace's or customer's key, another purpose's key or a path suffix is not this upload.
  if (!purpose || !/^[A-Za-z0-9_-][A-Za-z0-9._-]*$/.test(suffix))
    throw new HTTPException(404, { message: "Upload not found" });
  checkUpload(purpose, input.contentType, input.size);

  const owner = randomUUID();
  const expiresAt = new Date(Date.now() + LEASE_MS);
  const deadline = expiresAt.getTime() - SKEW_MS;
  await withStorageObject(input.key, async (tx) => {
    const current = await tx.query.jobLeaseTable.findFirst({
      where: eq(jobLeaseTable.name, leaseName(input.key)),
    });
    if (current && current.expiresAt > new Date())
      throw new HTTPException(503, {
        message: "Upload verification is already in progress.",
      });
    await tx
      .insert(jobLeaseTable)
      .values({ name: leaseName(input.key), owner, expiresAt })
      .onConflictDoUpdate({
        target: jobLeaseTable.name,
        set: { owner, expiresAt },
      });
    // Committed uploads keep their lease row; remove Quills rows that expired an hour ago.
    await tx.delete(jobLeaseTable).where(
      inArray(
        jobLeaseTable.name,
        tx
          .select({ name: jobLeaseTable.name })
          .from(jobLeaseTable)
          .where(
            and(
              like(jobLeaseTable.name, "storage-verification:%/quills/%"),
              lt(jobLeaseTable.expiresAt, new Date(Date.now() - 3_600_000)),
            ),
          )
          .limit(100),
      ),
    );
  });
  try {
    let stored: { contentType: string; size: number };
    let sha256: string | undefined;
    if (isLocal) {
      const meta = await headLocalObject(input.key);
      if (!meta) {
        throw new HTTPException(404, { message: "Upload not found" });
      }
      const detectedType = (
        meta.contentType || input.contentType
      ).toLowerCase();
      stored = {
        contentType: detectedType,
        size: meta.size,
      };
      if (options.digest || avatarContentTypes.has(detectedType)) {
        const obj = await getLocalObject(input.key);
        if (!obj) {
          throw new HTTPException(404, { message: "Upload not found" });
        }
        if (
          avatarContentTypes.has(detectedType) &&
          !matchesRasterMagicBytes(obj.body, detectedType)
        ) {
          throw new HTTPException(400, {
            message: "Uploaded image content does not match declared type.",
          });
        }
        if (options.digest) {
          sha256 = createHash("sha256").update(obj.body).digest("hex");
        }
      }
    } else {
      stored = await verifyTaskAssetUpload(input.key, input, config!).catch(
        (error) => {
          throw new HTTPException(
            error instanceof InvalidUploadedAssetError ? 400 : 503,
            {
              message:
                error instanceof InvalidUploadedAssetError
                  ? error.message
                  : "Unable to verify uploaded object.",
            },
          );
        },
      );
      const storedType = stored.contentType.toLowerCase();
      if (avatarContentTypes.has(storedType)) {
        const header = await readS3ObjectHeaderBytes(
          input.key,
          16,
          config!,
        ).catch(() => {
          throw new HTTPException(503, {
            message: "Unable to verify uploaded object.",
          });
        });
        if (!matchesRasterMagicBytes(header, storedType)) {
          throw new HTTPException(400, {
            message: "Uploaded image content does not match declared type.",
          });
        }
      }
      sha256 = options.digest
        ? await digest(config!, input.key, deadline)
        : undefined;
    }
    // A lease that was taken over or removed while the object was read protects nothing.
    await withStorageObject(input.key, async (tx) => {
      const lease = await tx.query.jobLeaseTable.findFirst({
        where: eq(jobLeaseTable.name, leaseName(input.key)),
      });
      if (lease?.owner !== owner || Date.now() >= deadline) throw expired();
    });
    return {
      key: input.key,
      contentType: stored.contentType.toLowerCase(),
      size: stored.size,
      sha256,
      deadline,
    };
  } catch (error) {
    // A failed verification commits nothing, so the lease can go now.
    await withStorageObject(input.key, (tx) =>
      tx
        .delete(jobLeaseTable)
        .where(
          and(
            eq(jobLeaseTable.name, leaseName(input.key)),
            eq(jobLeaseTable.owner, owner),
          ),
        ),
    );
    throw error;
  }
}

/** Reads the object once, on its own client and with a time limit, so a stalled read ends. */
async function digest(config: StorageConfig, key: string, deadline: number) {
  const hash = createHash("sha256");
  try {
    const object = await client(config).send(
      new GetObjectCommand({ Bucket: config.bucket, Key: key }),
      { abortSignal: AbortSignal.timeout(Math.max(1, deadline - Date.now())) },
    );
    for await (const chunk of object.Body as AsyncIterable<Uint8Array>)
      hash.update(chunk);
  } catch (error) {
    console.error(
      "Unable to read uploaded object:",
      describeStorageError(error),
    );
    throw new HTTPException(503, {
      message: "Unable to verify uploaded object.",
    });
  }
  return hash.digest("hex");
}

/**
 * Call in the handler before the reference write. The object lock serializes this transaction with
 * the cleanup worker until commit, so a lease that is live now protects the object through commit.
 */
export async function holdVerifiedUpload(db: Database, upload: VerifiedUpload) {
  await lockStorageObjects(db, [upload.key]);
  if (Date.now() >= upload.deadline) throw expired();
}

/**
 * Registers a short verification lease and storage cleanup queue entry for an object
 * uploaded outside a DB transaction (such as an inbound email attachment), so rejected
 * or rolled-back webhooks automatically reap orphaned objects.
 */
export async function registerInboundStorageObject(
  workspaceId: string,
  key: string,
) {
  const leaseUntil = new Date(Date.now() + 5 * 60_000);
  await mainDb
    .insert(jobLeaseTable)
    .values({
      name: `storage-verification:${key}`,
      owner: `inbound-email:${workspaceId}`,
      expiresAt: leaseUntil,
    })
    .onConflictDoUpdate({
      target: jobLeaseTable.name,
      set: { expiresAt: leaseUntil },
    });
  await queueStorageCleanup(mainDb, [key]);
}

export interface StoredRawEml {
  storageKey: string;
  sha256: string;
  size: number;
}

/**
 * Stores a raw RFC 5322 `.eml` payload outside any DB transaction and registers
 * a 5-minute verification lease so rolled-back ingests are automatically reaped.
 * Returns null if Quills object storage is not configured.
 */
export async function storeInboundRawEml(
  workspaceId: string,
  rawBytes: Uint8Array,
): Promise<StoredRawEml | null> {
  if (!isQuillsStorageConfigured() || rawBytes.byteLength === 0) return null;
  const storageKey = inboundEmailFileKey(workspaceId, "eml");
  await putObject(storageKey, rawBytes, "message/rfc822");
  await registerInboundStorageObject(workspaceId, storageKey);
  const sha256 = createHash("sha256").update(rawBytes).digest("hex");
  return { storageKey, sha256, size: rawBytes.byteLength };
}

/** Queues orphaned Quills object keys for deletion through the platform storage cleanup table. */
export async function queueQuillsStorageCleanup(keys: string[]) {
  await queueStorageCleanup(mainDb, keys);
}

const BRANDING_PATHS = {
  logo: "branding/logo",
  favicon: "branding/favicon",
  header_logo: "branding/header-logo",
  widget_icon: "widget/launcher-icon",
} as const;

/**
 * Durable versioned public URL for workspace branding images (never exposes a 300s presigned URL).
 * Absolute when KANEO_API_URL is set: mails, the widget on customer sites and a separately hosted
 * web app all load it from elsewhere. Same-origin installs without it get a relative path.
 */
export function durableBrandingImageUrl(
  workspace: string,
  kind: keyof typeof BRANDING_PATHS,
  key: string | null | undefined,
): string | null {
  if (!key) return null;
  const version = createHash("sha256").update(key).digest("hex").slice(0, 12);
  const path = `/quills-public/${encodeURIComponent(workspace)}/${BRANDING_PATHS[kind]}?v=${version}`;
  // Same normalization as apiBase(): KANEO_API_URL may or may not end in /api.
  const base = (process.env.KANEO_API_URL || "").replace(/\/+$/, "");
  if (!base) return `/api${path}`;
  return `${base.endsWith("/api") ? base : `${base}/api`}${path}`;
}
