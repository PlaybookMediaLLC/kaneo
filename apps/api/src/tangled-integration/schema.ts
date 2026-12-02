import { z } from "../openapi";
import { tangledRepositoryDidSchema } from "../plugins/tangled/api-contract";

export const tangledProjectConnectionBody = z.object({
  baseUrl: z.string().min(1).openapi({
    description:
      "HTTPS origin of the Tangled read API, for example https://api.tangled.org. Must be a hostname on port 443 with no path, trailing slash, query or credentials.",
    example: "https://tangled.example.com",
  }),
  repositoryDid: tangledRepositoryDidSchema.describe(
    "Stable repository DID, distinct from the webhook repository identity. Used to read the repository from the Tangled read API. Cannot be changed after connecting.",
  ),
  repositoryId: z.string().min(1).openapi({
    description:
      "Webhook repository.full_name: owner DID followed by / and the lowercased repository name. Deliveries for any other repository are rejected.",
    example: "did:plc:acmeexampleowner0000000/website",
  }),
  repositoryUrl: z.string().min(1).openapi({
    description:
      "HTTPS URL of the repository's web page, without credentials. Branch links on tasks point to `<repositoryUrl>/tree/<branch>`.",
    example: "https://tangled.example.com/acme.example.com/website",
  }),
  branchPattern: z.string().min(1).openapi({
    description:
      "Template that branch names must follow to be linked to a task. One of `{slug}-{number}`, `{slug}-{number}-{title}`, `{number}`, `{number}-{title}`, `feature/{slug}-{number}`, `feature/{number}-{title}`, `fix/{slug}-{number}` or `fix/{number}-{title}`, where `{slug}` is the project slug, `{number}` the task number and `{title}` the task title.",
    example: "{slug}-{number}",
  }),
  isActive: z.boolean().openapi({
    description:
      "Whether webhook deliveries are processed. When `true`, the repository is verified against the Tangled read API before saving. Deliveries to an inactive connection return 404.",
    example: true,
  }),
  webhookSecret: z.string().min(1).openapi({
    description:
      "Shared secret used to check the HMAC-SHA256 signature of each webhook delivery. Enter the same value in Tangled. Write-only: it is never returned, and `hasSecret` reports whether one is stored.",
    example: "example-webhook-secret",
  }),
});

export const updateTangledProjectConnectionBody = tangledProjectConnectionBody
  .partial()
  .refine(
    (body) => Object.keys(body).length > 0,
    "At least one field is required",
  );

export type TangledProjectConnectionBody = z.infer<
  typeof tangledProjectConnectionBody
>;
export type UpdateTangledProjectConnectionBody = z.infer<
  typeof updateTangledProjectConnectionBody
>;
