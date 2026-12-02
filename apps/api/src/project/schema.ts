import { z } from "../openapi";

export const projectParam = z.object({
  id: z.string().openapi({
    description: "ID of the project.",
    example: "cef5d6uaajgxwpe38vkp4khl",
  }),
});

export const workspaceIdQuery = z.object({
  workspaceId: z.string().openapi({
    description: "ID of the workspace whose projects are reordered.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
});

export const listProjectsQuery = z.object({
  workspaceId: z.string().openapi({
    description: "ID of the workspace to list projects from.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
  includeArchived: z.string().optional().openapi({
    description:
      "Pass `true` to include archived projects in the list. Any other value, or omitting it, leaves them out.",
    example: "true",
  }),
});

const projectName = z.string().openapi({
  description: "Display name of the project.",
  example: "Website",
});

const projectIcon = z.string().openapi({
  description:
    "Icon name of the project, stored as given. The web app uses Lucide icon names such as `Layout` or `Rocket`.",
  example: "Rocket",
});

export const createProjectBody = z.object({
  name: projectName,
  workspaceId: z.string().openapi({
    description: "ID of the workspace to create the project in.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
  icon: projectIcon,
  slug: z.string().openapi({
    description:
      "Project key, used as the prefix of the project's task identifiers such as `WEB-12`. Stored as given. No other project in the workspace, archived ones included, may use the same key; keys are compared case-insensitively after Unicode NFKC normalization.",
    example: "WEB",
  }),
});

export const updateProjectBody = z.object({
  name: projectName,
  icon: projectIcon,
  slug: z.string().openapi({
    description:
      "Project key, used as the prefix of the project's task identifiers such as `WEB-12`. Stored as given. A changed key must not match the key of another project in the workspace, archived ones included; keys are compared case-insensitively after Unicode NFKC normalization.",
    example: "WEB",
  }),
  description: z.string().openapi({
    description:
      "Description of the project. Replaces the current description; an empty string clears it.",
    example: "Marketing site and docs.",
  }),
  isPublic: z.boolean().openapi({
    description:
      "Whether the project's board can be read without signing in through the public project endpoints. Changing it requires the `project:share` workspace permission.",
    example: false,
  }),
  includeSubtasks: z.boolean().optional().openapi({
    description:
      "Whether task views show subtasks by default. When omitted, the current setting is kept.",
    example: true,
  }),
});

export const reorderProjectsBody = z.object({
  // Positions express a relative order only; the controller renumbers the
  // workspace to 0..n-1, so the values just have to be sane.
  projects: z
    .array(
      z.object({
        id: z.string().openapi({
          description: "ID of a project in the workspace.",
          example: "cef5d6uaajgxwpe38vkp4khl",
        }),
        position: z.number().int().min(0).openapi({
          description:
            "Requested position of the project, a non-negative integer. Only the order relative to the other listed projects matters; stored positions are renumbered by the server.",
          example: 0,
        }),
      }),
    )
    .min(1)
    .openapi({
      description:
        "Projects to reorder, at least one, each listed once. Projects left out, such as archived ones, keep their current rank, and the listed projects fill the remaining slots in the requested order.",
    }),
});

export const uploadProjectBackgroundBody = z.object({
  contentType: z.string().openapi({
    description:
      "MIME type of the image, matched case-insensitively: `image/apng`, `image/avif`, `image/gif`, `image/heic`, `image/heif`, `image/jpeg`, `image/jpg`, `image/png` or `image/webp`.",
    example: "image/png",
  }),
  size: z.number().openapi({
    description:
      "Size of the image in bytes. Must be greater than zero and no larger than the server's image upload limit, 10 MiB by default.",
    example: 482133,
  }),
});

export const finalizeProjectBackgroundBody = z.object({
  key: z.string().openapi({
    description:
      "Storage key returned by the upload request. It must belong to this project and end with the given `version`.",
    example:
      "workspace/cfklow33tpuxgpxko9nxqllg/project/cef5d6uaajgxwpe38vkp4khl/backgrounds/background-tz4a98xxat96iws9zmbrgj3a",
  }),
  contentType: z.string().openapi({
    description:
      "MIME type of the uploaded image, as sent to the upload request. Stored with the background and used when the image is served.",
    example: "image/png",
  }),
  version: z.string().openapi({
    description:
      "Version returned by the upload request. Becomes the project's `backgroundVersion`.",
    example: "tz4a98xxat96iws9zmbrgj3a",
  }),
  size: z.number().openapi({
    description:
      "Size of the uploaded image in bytes, as sent to the upload request.",
    example: 482133,
  }),
});
export const moveProjectBody = z.object({
  workspaceId: z.string().min(1).openapi({
    description:
      "ID of the destination workspace. Must differ from the project's current workspace, and the caller must be a member of it.",
    example: "nqyu3k7a8yhe2cbw0xj9v5fd",
  }),
});
