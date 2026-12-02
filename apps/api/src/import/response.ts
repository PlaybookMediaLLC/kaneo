import { brandText } from "@kaneo/branding";
import { IMPORT_SOURCE_IDS } from "@kaneo/importers";
import { nullableResponseTimestamp, responseTimestamp, z } from "../openapi";
import {
  IMPORT_RUN_PROJECT_STATUSES,
  IMPORT_RUN_STATUSES,
} from "./import-run-project";

export const importSourceProjectSchema = z
  .object({
    id: z.string().openapi({
      description:
        "ID of the project in the source. Send it in `projectIds` to import the project.",
      example: "1357924680",
    }),
    name: z.string().openapi({
      description: "Name of the project in the source.",
      example: "Website redesign",
    }),
    detail: z.string().optional().openapi({
      description:
        "Extra context shown next to the name, such as the source workspace or team.",
      example: "Marketing team",
    }),
  })
  .openapi("ImportSourceProject", {
    description: "A project the source account can import.",
  });

export const importSourceProjectListSchema = z
  .object({
    projects: z.array(importSourceProjectSchema).openapi({
      description:
        "Projects the source account can import, in the source's order.",
    }),
  })
  .openapi("ImportSourceProjectList", {
    description: "Projects available in an import source.",
  });

const importCountsSchema = z
  .object({
    columns: z.number().int().openapi({
      description:
        "Number of columns on the new project. When the source has no columns, the default columns are kept and counted.",
      example: 4,
    }),
    tasks: z.number().int().openapi({
      description: "Number of tasks imported.",
      example: 120,
    }),
    labels: z.number().int().openapi({
      description:
        "Number of distinct label names used on the imported tasks. Workspace labels with the same name are reused.",
      example: 8,
    }),
    comments: z.number().int().openapi({
      description:
        "Number of comments imported. 0 when comments were not included.",
      example: 315,
    }),
    assignees: z.number().int().openapi({
      description: "Tasks that were assigned to a workspace member.",
      example: 96,
    }),
    relations: z.number().int().openapi({
      description: "Number of relations between tasks imported.",
      example: 12,
    }),
  })
  .openapi("ImportCounts", {
    description:
      "What was written for one project. All zero until the project is completed.",
  });

export const importRunProjectSchema = z
  .object({
    sourceId: z.string().openapi({
      description: "ID of the project in the source.",
      example: "1357924680",
    }),
    name: z.string().openapi({
      description:
        "Name of the project in the source, or `Untitled project` when it has none.",
      example: "Website redesign",
    }),
    status: z.enum(IMPORT_RUN_PROJECT_STATUSES).openapi({
      description:
        "Progress of this project: `pending` (not started yet), `running` (being read or saved), `completed` (saved as a new project), or `failed` (see `error`).",
      example: "completed",
    }),
    projectId: z
      .string()
      .nullable()
      .openapi({
        description: brandText(
          "The Kaneo project created by the import, once completed.",
        ),
        example: "cef5d6uaajgxwpe38vkp4khl",
      }),
    projectSlug: z.string().nullable().openapi({
      description:
        "Key of the created project, taken from the source project's key when it has one or derived from its name, and made unique in the workspace. Null until the project is completed.",
      example: "WEB",
    }),
    counts: importCountsSchema,
    warnings: z.array(z.string()).openapi({
      description:
        "Notes about data that could not be imported as is, such as tasks assigned to people who are not workspace members.",
      example: [
        "1 task was assigned to someone who is not a member of this workspace (Sam Lee). Invite them, then assign the task.",
      ],
    }),
    error: z.string().nullable().openapi({
      description: "Why this project failed. Null unless `status` is `failed`.",
      example: "The source took too long to answer.",
    }),
  })
  .openapi("ImportRunProject", {
    description: "One selected source project and its import outcome.",
  });

export const importRunSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the import run.",
      example: "h7i3jtaehpaixygugf24uy51",
    }),
    workspaceId: z.string().openapi({
      description: "ID of the workspace the projects are imported into.",
      example: "cfklow33tpuxgpxko9nxqllg",
    }),
    source: z.enum(IMPORT_SOURCE_IDS).openapi({
      description:
        "Source the projects are imported from. `kaneo` is another instance of this app, reached by URL and API key.",
      example: "linear",
    }),
    status: z.enum(IMPORT_RUN_STATUSES).openapi({
      description:
        "completed once every selected project was attempted, even if some failed; check each project's status. failed means the run itself stopped.",
      example: "running",
    }),
    includeComments: z.boolean().openapi({
      description: "Whether task comments are imported.",
      example: true,
    }),
    message: z.string().nullable().openapi({
      description: "Latest progress line while the run is running.",
      example: "Reading Website redesign",
    }),
    error: z.string().nullable().openapi({
      description: "Why the run stopped. Null unless `status` is `failed`.",
      example: "The import was interrupted before it finished.",
    }),
    projects: z.array(importRunProjectSchema).openapi({
      description: "The selected source projects, in import order.",
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the import started, in UTC.",
      example: "2026-11-18T10:42:00.000Z",
    }),
    finishedAt: nullableResponseTimestamp.openapi({
      description:
        "Time the import finished or stopped, in UTC. Null while it is running.",
      example: "2026-11-18T10:47:30.000Z",
    }),
  })
  .openapi("ImportRun", {
    description:
      "An import of one or more source projects into a workspace, with its progress and outcome. A run whose server stopped reporting progress for more than two minutes is reported as failed.",
  });

export const importRunEnvelopeSchema = z
  .object({ run: importRunSchema })
  .openapi("ImportRunEnvelope", { description: "One import run." });

export const importRunListSchema = z
  .object({
    runs: z.array(importRunSchema).openapi({
      description: "Up to 20 import runs, newest first.",
    }),
  })
  .openapi("ImportRunList", { description: "Recent import runs." });

export const trelloAuthorizeUrlSchema = z
  .object({
    authorizeUrl: z
      .string()
      .nullable()
      .openapi({
        description: brandText(
          "Trello page where the user approves read access for Kaneo and copies a token. The token is read-only and expires after one day. null when the server has no TRELLO_API_KEY; the user then sends their own Trello API key with the token.",
        ),
      }),
  })
  .openapi("TrelloAuthorizeUrl", {
    description: "Link for getting a Trello token to import with.",
  });

export type ImportRunResponse = z.infer<typeof importRunSchema>;
