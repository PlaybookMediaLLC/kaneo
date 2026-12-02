import { and, eq, isNotNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z } from "../../openapi";
import {
  principal,
  settings,
  user as customer,
} from "../../database/quills/schema/auth";
import type { QuillsCaller } from "../framework/audience";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  createUpload,
  holdVerifiedUpload,
  imageUrl,
  uploadedObject,
  uploadRequest,
  uploadResponse,
  verifyUpload,
} from "../framework/files";
import { httpUrl, requirePortal } from "../portal/feedback/viewer";
import { requirePortalAccess } from "../portal/gate";
import { readConfig } from "../settings/widget";
import { customerAvatarUrl } from "./customer-avatar";
import {
  fileBody,
  fileEvent,
  registerFile,
  registeredFile,
  registrationErrors,
} from "./files";

// Portal and widget uploads and the customer avatar. A key is derived on the server from the
// workspace, the purpose and the caller's customer ID, so a customer verifies and registers only
// its own uploads. `prepare` runs the gate and finds the customer; signing and verification run in
// `call`, outside any transaction.

const attachments = ["customer_file", "customer_image"] as const;
/** Uploads per client and workspace: the source's 20 a minute. */
const perMinute = { limit: 20, windowSeconds: 60 };

/**
 * The caller's customer ID. A portal account needs its customer profile here first (the source's
 * 403); a removed customer keeps the profile row but has no principal.
 */
function owner(caller: QuillsCaller) {
  if (!caller.customerId || !caller.principalId)
    throw new HTTPException(403, {
      message: "Create your customer profile first",
    });
  return caller.customerId;
}

/**
 * Widget attachments: the widget's feedback, messenger or tickets tab is on, and the host app
 * identified the visitor. Stricter than the source, which also lets an anonymous session upload:
 * an anonymous session must not fill storage. A feedback post attaches these files (a screenshot);
 * retention removes an unattached one after a day.
 */
async function widgetUploader(db: Database, caller: QuillsCaller) {
  const customerId = owner(caller);
  const [row] = await db.select().from(settings).limit(1);
  const config = row && readConfig(row);
  if (
    !config?.enabled ||
    !(config.tabs.feedback || config.tabs.messenger || config.tabs.tickets)
  )
    throw new HTTPException(404, { message: "Widget attachments not found" });
  const [person] = await db
    .select({ type: principal.type })
    .from(principal)
    .where(eq(principal.id, caller.principalId!))
    .limit(1);
  if (person?.type !== "user")
    throw new HTTPException(403, {
      message: "The host app must identify the visitor first",
    });
  return customerId;
}

const preparePortalUpload = defineQuillsRoute({
  audience: "portal",
  ensureCustomer: true,
  method: "post",
  path: "/portal/uploads/prepare",
  operationId: "prepareQuillsPortalUpload",
  summary: "Prepare the signed-in customer's upload profile",
  description:
    "Creates the caller's customer profile in this workspace when it is missing, so that the caller can upload files. The caller authenticates with their session cookie. Answers 404 while the portal is off and 403 when a private portal does not admit the caller. Repeating the call changes nothing. Limited to 20 requests per minute per client IP and workspace. Records no event.",
  action: "create",
  rateLimit: perMinute,
  response: z.object({
    ready: z.boolean().openapi({
      description:
        "Always true: the caller has a customer profile and may upload",
      example: true,
    }),
  }),
  responseDescription: "Upload profile ready",
  errors: { 403: "A private portal does not admit the caller" },
  event: {
    none: "The audience framework creates the canonical customer profile if missing",
  },
  handler: async ({ db, caller }) => {
    await requirePortalAccess(db, caller);
    owner(caller);
    return { ready: true };
  },
});

const portalUpload = defineQuillsRoute({
  audience: "portal",
  method: "post",
  path: "/portal/uploads",
  operationId: "createQuillsPortalUpload",
  summary: "Request an upload URL for a portal attachment or avatar",
  description:
    "Returns a presigned PUT URL for a key in the caller's own namespace. Upload the file there, then register an attachment with POST /portal/files or set an avatar with PUT /user/avatar; an unregistered upload is not a reference. The caller authenticates with their session cookie. Answers 404 while the portal is off. Limited to 20 requests per minute per client IP and workspace. Records no event.",
  action: "create",
  rateLimit: perMinute,
  body: uploadRequest([...attachments, "customer_avatar"]),
  response: uploadResponse,
  responseDescription: "Presigned upload",
  errors: {
    400: "The content type or size is not allowed for the purpose",
    403: "The caller has no customer profile here (call prepareQuillsPortalUpload), or a private portal does not admit the caller",
  },
  event: { none: "Signs an upload URL; a later request registers it" },
  prepare: async ({ db, caller }) => {
    await requirePortalAccess(db, caller);
    return owner(caller);
  },
  call: (customerId, { body, workspaceId }) =>
    createUpload(workspaceId, body, customerId),
  handler: async ({ called }) => called,
});

const portalFile = defineQuillsRoute({
  audience: "portal",
  method: "post",
  path: "/portal/files",
  operationId: "createQuillsPortalFiles",
  summary: "Register a portal attachment",
  description:
    "Verifies an object that the caller uploaded with POST /portal/uploads (purpose customer_file or customer_image) and registers it as a file. Idempotent per key: registering the same key again returns the same file and records no event. The caller authenticates with their session cookie. Answers 404 while the portal is off. Limited to 20 requests per minute per client IP and workspace. Records a `file.created` event when the file is new.",
  action: "create",
  rateLimit: perMinute,
  body: fileBody,
  response: registeredFile,
  responseDescription: "Registered file",
  errors: {
    ...registrationErrors,
    403: "The caller has no customer profile here, or a private portal does not admit the caller",
  },
  event: fileEvent,
  prepare: async ({ db, caller }) => {
    await requirePortalAccess(db, caller);
    return owner(caller);
  },
  call: (customerId, { body, workspaceId }) =>
    verifyUpload(workspaceId, attachments, body, {
      digest: true,
      customer: customerId,
    }),
  // The gate again: the portal may have closed while the object was verified.
  handler: async ({ db, caller, body, called }) => {
    await requirePortalAccess(db, caller);
    return registerFile(db, called, {
      name: body.name,
      declaredType: body.contentType,
      source: "portal",
      uploadedById: caller.principalId,
    });
  },
});

const widgetUpload = defineQuillsRoute({
  audience: "widget",
  method: "post",
  path: "/widget/uploads",
  operationId: "createQuillsWidgetUpload",
  summary: "Request an upload URL for a widget attachment or avatar",
  description:
    "Returns a presigned PUT URL for a key in the visitor's own namespace. Upload the file there, then register an attachment with POST /widget/files and attach it to a feedback post, or set an avatar with PUT /widget/avatar. Needs the widget on with its feedback, messenger or tickets tab. Send the widget session token from identifyQuillsWidgetVisitor as `Authorization: Bearer <token>`; an anonymous session gets 403. Limited to 20 requests per minute per client IP and workspace. Records no event.",
  action: "create",
  rateLimit: perMinute,
  body: uploadRequest([...attachments, "customer_avatar"]),
  response: uploadResponse,
  responseDescription: "Presigned upload",
  errors: {
    400: "The content type or size is not allowed for the purpose",
    403: "The visitor is anonymous: the host app has not identified them",
    404: "The widget is off, or its feedback, messenger and tickets tabs are all off",
  },
  event: { none: "Signs an upload URL; a later request registers it" },
  prepare: ({ db, caller }) => widgetUploader(db, caller),
  call: (customerId, { body, workspaceId }) =>
    createUpload(workspaceId, body, customerId),
  handler: async ({ called }) => called,
});

const widgetFile = defineQuillsRoute({
  audience: "widget",
  method: "post",
  path: "/widget/files",
  operationId: "createQuillsWidgetFiles",
  summary: "Register a widget attachment",
  description:
    "Verifies an object that the visitor uploaded with POST /widget/uploads (purpose customer_file or customer_image) and registers it as a file. Idempotent per key: registering the same key again returns the same file and records no event. An unattached file is removed by retention after a day. Send the widget session token from identifyQuillsWidgetVisitor as `Authorization: Bearer <token>`; an anonymous session gets 403. Limited to 20 requests per minute per client IP and workspace. Records a `file.created` event when the file is new.",
  action: "create",
  rateLimit: perMinute,
  body: fileBody,
  response: registeredFile,
  responseDescription: "Registered file",
  errors: {
    ...registrationErrors,
    403: "The visitor is anonymous: the host app has not identified them",
    404: "The key is not an upload of the visitor, the uploaded object is missing or does not match, or widget attachments are off",
  },
  event: fileEvent,
  prepare: ({ db, caller }) => widgetUploader(db, caller),
  call: (customerId, { body, workspaceId }) =>
    verifyUpload(workspaceId, attachments, body, {
      digest: true,
      customer: customerId,
    }),
  handler: async ({ db, caller, body, called }) => {
    await widgetUploader(db, caller);
    return registerFile(db, called, {
      name: body.name,
      declaredType: body.contentType,
      source: "visitor",
      uploadedById: caller.principalId,
    });
  },
});

const avatarResult = z.object({
  changed: z.boolean().openapi({
    description:
      "Whether the stored avatar changed. False when there was nothing to change.",
    example: true,
  }),
  principalId: z.string().nullable().openapi({
    description:
      "The caller's principal ID, whose avatar is shown to teammates. Null when a removed customer has no principal.",
    example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
  }),
  avatarUrl: z.string().nullable().openapi({
    description:
      "The avatar URL now in effect: the uploaded image after a save, or the sign-in provider's (or host app's) picture after a removal. Null when there is none.",
    example: "https://cdn.example.com/avatars/jane.png",
  }),
});
const avatarEvent = (_input: unknown, result: z.output<typeof avatarResult>) =>
  result.changed && {
    type: "customer.profile_updated" as const,
    entityType: "principal" as const,
    entityId: result.principalId!,
  };

/**
 * Puts an uploaded avatar on the customer's principal: the key, and the stable URL that every
 * list showing people reads (posts, comments, conversations, voters), so teammates see it too.
 */
async function showAvatar(
  db: Database,
  workspaceId: string,
  customerId: NonNullable<QuillsCaller["customerId"]>,
  key: string,
) {
  const rows = await db
    .select({ id: principal.id })
    .from(principal)
    .where(eq(principal.userId, customerId));
  for (const row of rows)
    await db
      .update(principal)
      .set({
        avatarKey: key,
        avatarUrl: customerAvatarUrl(workspaceId, row.id, key),
      })
      .where(eq(principal.id, row.id));
}

const saveAvatar = defineQuillsRoute({
  audience: "portal",
  method: "put",
  path: "/user/avatar",
  operationId: "saveQuillsCustomerAvatar",
  summary: "Set the caller's avatar to an uploaded image",
  description:
    "Verifies an image that the caller uploaded with POST /portal/uploads (purpose customer_avatar) and makes it the caller's avatar, also on the profile that teammates see. The previous uploaded avatar is queued for cleanup. The caller authenticates with their session cookie. Answers 404 while the portal is off. Limited to 10 requests per client IP and workspace per 10 minutes. Records a `customer.profile_updated` event when the avatar changed.",
  action: "update",
  rateLimit: { limit: 10, windowSeconds: 600 },
  body: uploadedObject,
  response: avatarResult,
  responseDescription: "The caller's avatar",
  errors: {
    403: "The caller has no customer profile here",
    404: "The key is not an avatar upload of the caller, or the uploaded object is missing or does not match",
  },
  event: avatarEvent,
  prepare: async ({ db, caller }) => {
    await requirePortal(db);
    return owner(caller);
  },
  // Signing may resolve provider credentials, so the URL is signed here too, outside the transaction.
  call: (customerId, { body, workspaceId }) =>
    verifyAvatar(customerId, workspaceId, body),
  handler: async ({ db, caller, called, workspaceId }) => {
    await requirePortal(db);
    return storeAvatar(db, caller, workspaceId, called);
  },
});

const deleteAvatar = defineQuillsRoute({
  audience: "portal",
  method: "delete",
  path: "/user/avatar",
  operationId: "deleteQuillsCustomerAvatar",
  summary: "Remove the caller's uploaded avatar",
  description:
    "Removes the caller's uploaded avatar and queues the image for cleanup. An avatar from the sign-in provider stays and shows again. Removing when there is no uploaded avatar answers changed false. The caller authenticates with their session cookie. Answers 404 while the portal is off. Limited to 10 requests per client IP and workspace per 10 minutes. Records a `customer.profile_updated` event when the avatar changed.",
  action: "update",
  rateLimit: { limit: 10, windowSeconds: 600 },
  response: avatarResult,
  responseDescription: "The caller's avatar",
  event: avatarEvent,
  handler: async ({ db, caller }) => {
    await requirePortal(db);
    return clearAvatar(db, caller);
  },
});

/** Verifies an uploaded avatar, outside any transaction, and signs its URL for the response. */
async function verifyAvatar(
  customerId: NonNullable<QuillsCaller["customerId"]>,
  workspaceId: string,
  body: z.output<typeof uploadedObject>,
) {
  const upload = await verifyUpload(workspaceId, ["customer_avatar"], body, {
    customer: customerId,
  });
  return { upload, avatarUrl: await imageUrl(upload.key) };
}

/** Puts a verified avatar on the customer and their principal. The previous upload is cleaned up. */
async function storeAvatar(
  db: Database,
  caller: QuillsCaller,
  workspaceId: string,
  called: Awaited<ReturnType<typeof verifyAvatar>>,
) {
  await holdVerifiedUpload(db, called.upload);
  const customerId = owner(caller);
  const changed = await db
    .update(customer)
    .set({ imageKey: called.upload.key })
    .where(eq(customer.id, customerId))
    .returning({ id: customer.id });
  await showAvatar(db, workspaceId, customerId, called.upload.key);
  return {
    changed: changed.length > 0,
    principalId: caller.principalId,
    avatarUrl: called.avatarUrl,
  };
}

/** Removes the uploaded avatar; teammates see the sign-in provider's picture again, or initials. */
async function clearAvatar(db: Database, caller: QuillsCaller) {
  // A removed customer keeps its profile row but has no principal: nothing of it is changed here.
  if (!caller.customerId || !caller.principalId)
    return { changed: false, principalId: null, avatarUrl: null };
  const changed = await db
    .update(customer)
    .set({ imageKey: null })
    .where(
      and(eq(customer.id, caller.customerId), isNotNull(customer.imageKey)),
    )
    .returning({ id: customer.id });
  const [row] = await db
    .select({ image: customer.image })
    .from(customer)
    .where(eq(customer.id, caller.customerId));
  const provider = httpUrl(row?.image ?? null);
  await db
    .update(principal)
    .set({ avatarKey: null, avatarUrl: provider })
    .where(eq(principal.userId, caller.customerId));
  return {
    changed: changed.length > 0,
    principalId: caller.principalId,
    avatarUrl: provider,
  };
}

const saveWidgetAvatar = defineQuillsRoute({
  audience: "widget",
  method: "put",
  path: "/widget/avatar",
  operationId: "saveQuillsWidgetAvatar",
  summary: "Set the identified visitor's avatar to an uploaded image",
  description:
    "Verifies an image that the visitor uploaded with POST /widget/uploads (purpose customer_avatar) and makes it the visitor's avatar, also on the profile that teammates see. The previous uploaded avatar is queued for cleanup. Needs the widget on with its feedback, messenger or tickets tab. Send the widget session token from identifyQuillsWidgetVisitor as `Authorization: Bearer <token>`; an anonymous session gets 403. Limited to 10 requests per client IP and workspace per 10 minutes. Records a `customer.profile_updated` event when the avatar changed.",
  action: "update",
  rateLimit: { limit: 10, windowSeconds: 600 },
  body: uploadedObject,
  response: avatarResult,
  responseDescription: "The visitor's avatar",
  errors: {
    403: "The visitor is anonymous: the host app has not identified them",
    404: "The key is not an avatar upload of the visitor, the uploaded object is missing or does not match, or widget attachments are off",
  },
  event: avatarEvent,
  prepare: ({ db, caller }) => widgetUploader(db, caller),
  call: (customerId, { body, workspaceId }) =>
    verifyAvatar(customerId, workspaceId, body),
  handler: async ({ db, caller, called, workspaceId }) => {
    await widgetUploader(db, caller);
    return storeAvatar(db, caller, workspaceId, called);
  },
});

const deleteWidgetAvatar = defineQuillsRoute({
  audience: "widget",
  method: "delete",
  path: "/widget/avatar",
  operationId: "deleteQuillsWidgetAvatar",
  summary: "Remove the identified visitor's uploaded avatar",
  description:
    "Removes the visitor's uploaded avatar and queues the image for cleanup. A picture that the host app sent stays and shows again. Removing when there is no uploaded avatar answers changed false. Needs the widget on with its feedback, messenger or tickets tab. Send the widget session token from identifyQuillsWidgetVisitor as `Authorization: Bearer <token>`; an anonymous session gets 403. Limited to 10 requests per client IP and workspace per 10 minutes. Records a `customer.profile_updated` event when the avatar changed.",
  action: "update",
  rateLimit: { limit: 10, windowSeconds: 600 },
  response: avatarResult,
  responseDescription: "The visitor's avatar",
  errors: {
    403: "The visitor is anonymous: the host app has not identified them",
    404: "The widget is off, or its feedback, messenger and tickets tabs are all off",
  },
  event: avatarEvent,
  handler: async ({ db, caller }) => {
    await widgetUploader(db, caller);
    return clearAvatar(db, caller);
  },
});

export default apiRouter()
  .openapi(...preparePortalUpload)
  .openapi(...portalUpload)
  .openapi(...portalFile)
  .openapi(...widgetUpload)
  .openapi(...widgetFile)
  .openapi(...saveAvatar)
  .openapi(...deleteAvatar)
  .openapi(...saveWidgetAvatar)
  .openapi(...deleteWidgetAvatar);
