import { brandText } from "@kaneo/branding";
import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { MAX_AVATAR_BYTES, MAX_AVATAR_REQUEST_BYTES } from "../user/avatar";
import { uploadAvatarBody } from "../user/schema";
import { boundedRequestBody } from "../utils/bounded-request-body";
import { requireInstancePermission } from "./roles/require-instance-permission";
import { requireManageableUser } from "./roles/require-manageable-user";
import { requireTrustedAdminOrigin } from "./roles/require-trusted-admin-origin";
import { requireUserSession } from "../utils/require-user-session";
import { adminAuditRequest } from "./audit/admin-audit-request";
import createUser from "./controllers/create-user";
import markEmailVerified from "./controllers/mark-email-verified";
import removeUserAvatar from "./controllers/remove-user-avatar";
import sendPasswordResetEmail from "./controllers/send-password-reset-email";
import sendVerificationEmail from "./controllers/send-verification-email";
import setUserAvatar from "./controllers/set-user-avatar";
import {
  adminEmailSentSchema,
  adminEmailVerifiedSchema,
  adminUserAvatarRemovedSchema,
  adminUserAvatarSchema,
  createdAdminUserSchema,
} from "./response";
import { adminUserParam, createAdminUserBody } from "./schema";

const forbidden = errorResponse(
  "The caller lacks the required instance permission (code INSTANCE_PERMISSION_REQUIRED), the user holds instance permissions the caller lacks (code USER_HAS_MORE_PERMISSIONS), or the request used an API key instead of a user session (code SESSION_REQUIRED)",
);
const managedPictureForbidden = errorResponse(
  "The caller lacks the `users:update` instance permission (code INSTANCE_PERMISSION_REQUIRED), the user holds instance permissions the caller lacks (code USER_HAS_MORE_PERMISSIONS), the identity provider manages the user's picture (code PROFILE_FIELD_MANAGED_BY_PROVIDER), or the request used an API key (code SESSION_REQUIRED)",
);
const notFound = errorResponse("No user has this ID");
const manageableUser =
  "The caller must hold every instance permission the user holds, unless the caller is a built-in administrator.";
const emailErrors = {
  502: errorResponse(
    "The SMTP server did not accept the email (code EMAIL_DELIVERY_FAILED)",
  ),
  503: errorResponse(
    "Email delivery is not configured on this instance (code EMAIL_DELIVERY_NOT_CONFIGURED)",
  ),
};

const createUserRoute = createRoute({
  method: "post",
  operationId: "createAdminUser",
  path: "/",
  tags: ["Admin"],
  summary: "Create a user",
  description:
    "Creates an account with an instance role and returns it. No password is set or returned. When password sign-in and password registration are both available, the account starts with an unverified email and the user is emailed a single-use link, valid for 2 days, to choose their own password; `passwordSetupEmail` says whether it was sent, and a failed email does not undo the account. When password registration or the login form is disabled, the account is created with a verified email so the user can sign in with single sign-on, and no email is sent. Registration restrictions do not apply to administrators. Records `user.created` in the audit log. Requires the `users:create` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("users:create"),
  ] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: createAdminUserBody } },
    },
  },
  responses: {
    201: jsonResponse("The new user", createdAdminUserSchema),
    400: errorResponse(
      "Invalid name, email or role, an unknown role (code UNKNOWN_ROLE), or a disposable email address on an instance that blocks them (code DISPOSABLE_EMAIL_NOT_ALLOWED)",
    ),
    403: errorResponse(
      "The caller lacks the `users:create` instance permission (code INSTANCE_PERMISSION_REQUIRED), asked for `admin` without being an administrator (code ADMIN_ROLE_REQUIRED), asked for a role with permissions they lack (code ROLE_EXCEEDS_YOUR_PERMISSIONS), or used an API key (code SESSION_REQUIRED)",
    ),
    409: errorResponse(
      "A user with this email address already exists (code USER_ALREADY_EXISTS)",
    ),
  },
});

const sendPasswordResetRoute = createRoute({
  method: "post",
  operationId: "sendAdminUserPasswordReset",
  path: "/{userId}/password-reset-email",
  tags: ["Admin"],
  summary: "Email a password reset link",
  description: `Emails the user a single-use link to choose a new password, valid for the regular password reset lifetime. The link is never returned to the administrator, and the current password keeps working until it is changed. Records \`user.password_reset_sent\` in the audit log. Requires the \`users:credentials\` instance permission. Cookie-authenticated requests require a trusted origin. API keys are rejected. ${manageableUser}`,
  middleware: [
    requireUserSession,
    requireTrustedAdminOrigin,
    requireInstancePermission("users:credentials"),
    requireManageableUser,
  ] as const,
  request: { params: adminUserParam },
  responses: {
    200: jsonResponse("The email was sent", adminEmailSentSchema),
    403: forbidden,
    404: notFound,
    409: errorResponse(
      "The user is a guest without an email address (code GUEST_ACCOUNT), or password sign-in is disabled on this instance (code PASSWORD_SIGN_IN_DISABLED)",
    ),
    ...emailErrors,
  },
});

const sendVerificationRoute = createRoute({
  method: "post",
  operationId: "sendAdminUserVerificationEmail",
  path: "/{userId}/verification-email",
  tags: ["Admin"],
  summary: "Email a verification link",
  description: `Emails the user a link, valid for 24 hours, that confirms their email address. The link is never returned to the administrator. Records \`user.verification_sent\` in the audit log. Requires the \`users:credentials\` instance permission. Cookie-authenticated requests require a trusted origin. API keys are rejected. ${manageableUser}`,
  middleware: [
    requireUserSession,
    requireTrustedAdminOrigin,
    requireInstancePermission("users:credentials"),
    requireManageableUser,
  ] as const,
  request: { params: adminUserParam },
  responses: {
    200: jsonResponse("The email was sent", adminEmailSentSchema),
    403: forbidden,
    404: notFound,
    409: errorResponse(
      "The address is already verified (code EMAIL_ALREADY_VERIFIED), or the user is a guest without an email address (code GUEST_ACCOUNT)",
    ),
    ...emailErrors,
  },
});

const markEmailVerifiedRoute = createRoute({
  method: "put",
  operationId: "markAdminUserEmailVerified",
  path: "/{userId}/email-verified",
  tags: ["Admin"],
  summary: "Mark an email as verified",
  description: `Marks a non-guest user's email address as verified without asking them, for example so a single sign-on identity with the same address can link to the account. The request is idempotent: an address that is already verified is left as it is, and only an actual change records \`user.email_verified\` in the audit log. Requires the \`users:credentials\` instance permission; API keys are rejected. ${manageableUser}`,
  middleware: [
    requireUserSession,
    requireInstancePermission("users:credentials"),
    requireManageableUser,
  ] as const,
  request: { params: adminUserParam },
  responses: {
    200: jsonResponse("The email is verified", adminEmailVerifiedSchema),
    403: forbidden,
    404: notFound,
    409: errorResponse(
      "Guest accounts have no email address to verify (code GUEST_ACCOUNT)",
    ),
  },
});

const setAvatarRoute = createRoute({
  method: "put",
  operationId: "setAdminUserAvatar",
  path: "/{userId}/avatar",
  tags: ["Admin"],
  summary: "Set a user's avatar",
  description: `Stores a base64-encoded image (PNG, JPEG, or WebP, up to ${Math.floor(
    MAX_AVATAR_BYTES / 1024,
  )}KB) for the user, makes it their profile picture, and returns its path. Not available when the identity provider manages the user's picture. Records \`user.avatar_changed\` in the audit log. Requires the \`users:update\` instance permission; API keys are rejected. ${manageableUser}`,
  middleware: [
    requireUserSession,
    requireInstancePermission("users:update"),
    requireManageableUser,
    boundedRequestBody(MAX_AVATAR_REQUEST_BYTES),
  ] as const,
  request: {
    params: adminUserParam,
    body: {
      required: true,
      content: { "application/json": { schema: uploadAvatarBody } },
    },
  },
  responses: {
    200: jsonResponse("The new picture", adminUserAvatarSchema),
    400: errorResponse(
      "Invalid body, or an image that is not PNG, JPEG or WebP, is not valid base64, is empty, is over the size limit, or does not match its declared type",
    ),
    403: managedPictureForbidden,
    404: notFound,
    413: errorResponse("The request body is larger than the upload limit"),
  },
});

const removeAvatarRoute = createRoute({
  method: "delete",
  operationId: "removeAdminUserAvatar",
  path: "/{userId}/avatar",
  tags: ["Admin"],
  summary: "Remove a user's avatar",
  description: brandText(
    `Removes the user's profile picture and any picture uploaded for them, and says whether there was one to remove. A picture managed by the identity provider can't be removed, but an earlier upload can. Records \`user.avatar_removed\` in the audit log when something was removed. Requires the \`users:update\` instance permission; API keys are rejected. ${manageableUser}`,
  ),
  middleware: [
    requireUserSession,
    requireInstancePermission("users:update"),
    requireManageableUser,
  ] as const,
  request: { params: adminUserParam },
  responses: {
    200: jsonResponse("Picture removed", adminUserAvatarRemovedSchema),
    403: managedPictureForbidden,
    404: notFound,
  },
});

const adminUserRoutes = apiRouter()
  .openapi(createUserRoute, async (c) =>
    c.json(await createUser(c.req.valid("json"), adminAuditRequest(c)), 201),
  )
  .openapi(sendPasswordResetRoute, async (c) =>
    c.json(
      await sendPasswordResetEmail(
        c.req.valid("param").userId,
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(sendVerificationRoute, async (c) =>
    c.json(
      await sendVerificationEmail(
        c.req.valid("param").userId,
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(markEmailVerifiedRoute, async (c) =>
    c.json(
      await markEmailVerified(
        c.req.valid("param").userId,
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(setAvatarRoute, async (c) =>
    c.json(
      await setUserAvatar(
        { userId: c.req.valid("param").userId, ...c.req.valid("json") },
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(removeAvatarRoute, async (c) =>
    c.json(
      await removeUserAvatar(c.req.valid("param").userId, adminAuditRequest(c)),
      200,
    ),
  );

export default adminUserRoutes;
