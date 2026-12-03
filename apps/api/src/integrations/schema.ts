import { z } from "../openapi";

export const projectIdParam = z.object({
  projectId: z.string().openapi({
    description: "ID of the project the integration belongs to.",
    example: "cef5d6uaajgxwpe38vkp4khl",
  }),
});

export const deletedSchema = z.object({
  success: z.boolean().openapi({
    description: "Always `true` when the integration was removed.",
    example: true,
  }),
});

export const projectIdBody = z.object({
  projectId: z.string().openapi({
    description: "ID of the project the integration belongs to.",
    example: "cef5d6uaajgxwpe38vkp4khl",
  }),
});
