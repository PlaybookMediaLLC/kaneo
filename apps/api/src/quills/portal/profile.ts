import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z } from "../../openapi";
import { principal, user as customer } from "../../database/quills/schema/auth";
import { defineQuillsRoute } from "../framework/define-route";
import { imageUrl } from "../framework/files";
import { httpUrl, requirePortal } from "./feedback/viewer";

/** An uploaded avatar (files/customer.ts) as a short-lived URL wins; else an http(s) image URL. */
const avatarUrl = async (row: {
  image: string | null;
  imageKey: string | null;
}) => (row.imageKey && (await imageUrl(row.imageKey))) || httpUrl(row.image);

// The calling Kaneo account's customer profile in this workspace (decision D1). Every route
// acts on the caller's own link; no route takes another person's ID except the public avatar.
// The Kaneo account (its email, password and sessions) belongs to Kaneo and is never changed here.

const profile = z.object({
  linked: z.boolean().openapi({
    description:
      "Whether the account has a customer profile in this workspace. False until the account first acts here.",
    example: true,
  }),
  principalId: z.string().nullable().openapi({
    description:
      "The caller's principal ID in this workspace. Null until linked.",
    example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
  }),
  customerId: z.string().nullable().openapi({
    description:
      "The caller's customer ID in this workspace. Null until linked.",
    example: "user_01m8rxfrbhfzr9r84qkepvgcsq",
  }),
  name: z.string().openapi({
    description:
      "The profile's display name; the account name until the profile has its own",
    example: "Jane Doe",
  }),
  email: z.string().openapi({
    description: "The account's email address",
    example: "jane@example.com",
  }),
  avatarUrl: z.string().nullable().openapi({
    description:
      "The avatar: a short-lived URL for an uploaded image, else an http or https image URL. Null when none is set.",
    example: "https://cdn.example.com/avatars/jane.png",
  }),
});

const getProfile = defineQuillsRoute({
  audience: "portal",
  method: "get",
  path: "/user/profile",
  operationId: "getQuillsCustomerProfile",
  summary: "Get the caller's customer profile",
  description:
    "Returns the signed-in caller's customer profile in this workspace. The caller authenticates with their session cookie. linked is false until the account first acts in this workspace; name and email then come from the account. Answers 404 while the portal is off.",
  action: "read",
  response: profile,
  responseDescription: "The caller's customer profile",
  handler: async ({ db, caller }) => {
    await requirePortal(db);
    const account = caller.account!;
    const [row] = caller.customerId
      ? await db
          .select({
            name: customer.name,
            image: customer.image,
            imageKey: customer.imageKey,
          })
          .from(customer)
          .where(eq(customer.id, caller.customerId))
          .limit(1)
      : [];
    return {
      linked: Boolean(caller.principalId),
      principalId: caller.principalId,
      customerId: caller.customerId,
      name: row?.name ?? account.name,
      email: account.email,
      avatarUrl: row ? await avatarUrl(row) : httpUrl(account.image),
    };
  },
});

const updateProfile = defineQuillsRoute({
  audience: "portal",
  ensureCustomer: true,
  method: "put",
  path: "/user/profile",
  operationId: "updateQuillsCustomerProfile",
  summary: "Update the caller's customer profile",
  description:
    "Sets the display name of the signed-in caller's customer profile, in this workspace only; the account is not changed. The caller authenticates with their session cookie; creates the caller's customer profile when missing. Records a `customer.profile_updated` event. Limited to 30 attempts per client IP and workspace per 10 minutes.",
  action: "update",
  // Each unlink and update can create a new profile; bound how often one client can do it.
  rateLimit: { limit: 30, windowSeconds: 600 },
  body: z.object({
    name: z.string().trim().min(2).max(100).openapi({
      description: "The new display name, trimmed",
      example: "Jane Doe",
    }),
  }),
  response: profile,
  responseDescription: "The caller's customer profile",
  event: (_input, result) => ({
    type: "customer.profile_updated",
    entityType: "principal",
    entityId: result.principalId!,
  }),
  handler: async ({ db, caller, body }) => {
    await requirePortal(db);
    const [row] = await db
      .update(customer)
      .set({ name: body.name })
      .where(eq(customer.id, caller.customerId!))
      .returning({ image: customer.image, imageKey: customer.imageKey });
    await db
      .update(principal)
      .set({ displayName: body.name })
      .where(eq(principal.id, caller.principalId!));
    return {
      linked: true,
      principalId: caller.principalId,
      customerId: caller.customerId,
      name: body.name,
      email: caller.account!.email,
      avatarUrl: row ? await avatarUrl(row) : null,
    };
  },
});

const unlinkProfile = defineQuillsRoute({
  audience: "portal",
  method: "delete",
  path: "/user/profile",
  operationId: "unlinkQuillsCustomerProfile",
  summary: "Unlink the caller's customer profile",
  description:
    "Removes the link between the signed-in account and its customer profile in this workspace. The profile, its history and the account stay; the account's next action here creates a new profile. The caller authenticates with their session cookie. Records a `customer.profile_unlinked` event when a link was removed. Limited to 30 attempts per client IP and workspace per 10 minutes.",
  action: "delete",
  rateLimit: { limit: 30, windowSeconds: 600 },
  response: z.object({
    changed: z.boolean().openapi({
      description:
        "Whether a link was removed. False when the account had no profile here.",
      example: true,
    }),
  }),
  responseDescription: "Whether a link was removed",
  event: ({ workspaceId }, result) =>
    result.changed && {
      type: "customer.profile_unlinked",
      entityType: "workspace",
      entityId: workspaceId,
    },
  handler: async ({ db, caller }) => {
    await requirePortal(db);
    return {
      changed:
        (
          await db
            .update(customer)
            .set({ kaneoUserId: null })
            .where(eq(customer.kaneoUserId, caller.account!.id))
            .returning({ id: customer.id })
        ).length > 0,
    };
  },
});

const avatar = defineQuillsRoute({
  audience: "public",
  method: "get",
  path: "/user/avatar/{customerId}",
  operationId: "getQuillsCustomerAvatar",
  summary: "Get a customer's avatar URL",
  description:
    "Returns the avatar URL of a customer who is a person of this portal. Needs no credential. Answers with JSON rather than a redirect. An uploaded avatar comes as a short-lived URL; otherwise only an http or https image URL is returned. Answers 404 while the portal is off.",
  action: "read",
  params: z.object({
    customerId: flexibleToTypeIdSchema("user").openapi({
      description: "The customer ID",
      example: "user_01m8rxfrbhfzr9r84qkepvgcsq",
    }),
  }),
  response: z.object({
    url: z.string().nullable().openapi({
      description: "The avatar URL. Null when the customer has no avatar.",
      example: "https://cdn.example.com/avatars/jane.png",
    }),
  }),
  responseDescription: "The avatar URL, or null",
  errors: {
    404: "No customer with this ID has a principal in this workspace",
  },
  handler: async ({ db, params }) => {
    await requirePortal(db);
    const [row] = await db
      .select({ image: customer.image, imageKey: customer.imageKey })
      .from(customer)
      // Only a customer with a principal is a person of this workspace's portal.
      .innerJoin(principal, eq(principal.userId, customer.id))
      .where(eq(customer.id, params.customerId))
      .limit(1);
    if (!row) throw new HTTPException(404, { message: "Customer not found" });
    return { url: await avatarUrl(row) };
  },
});

export default apiRouter()
  .openapi(...getProfile)
  .openapi(...updateProfile)
  .openapi(...unlinkProfile)
  .openapi(...avatar);
