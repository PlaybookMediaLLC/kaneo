import { z } from "../openapi";
import { MAX_AVATAR_BYTES, MAX_AVATAR_INPUT_CHARS } from "./avatar";

export const uploadAvatarBody = z.object({
  contentType: z.string().max(64).openapi({
    description:
      "MIME type of the image: `image/png`, `image/jpeg` or `image/webp`. Case and surrounding spaces are ignored, and `image/jpg` is read as `image/jpeg`. The image bytes must match this type.",
    example: "image/png",
  }),
  data: z
    .string()
    .max(MAX_AVATAR_INPUT_CHARS)
    .openapi({
      description: `Base64 encoded image bytes. A \`data:<type>;base64,\` prefix and whitespace are removed before decoding. The decoded image must not be empty and must be at most ${MAX_AVATAR_BYTES / 1024} KB.`,
      example:
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    }),
});

export const userSessionParam = z.object({
  sessionId: z.string().min(1).max(200).openapi({
    description:
      "ID of the session to sign out, as returned by `listOwnSessions`.",
    example: "soermrtacx0z70uq94qjhn8o",
  }),
});
