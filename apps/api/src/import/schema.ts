import { brandText } from "@kaneo/branding";
import { z } from "../openapi";

const NEVER_STORED = "Used only for this import and never stored or logged.";

function sourceUrl(
  description: string,
  example = "https://planka.example.com",
) {
  return z.string().trim().min(1).max(2048).openapi({ description, example });
}

function secret(description: string) {
  return z
    .string()
    .trim()
    .min(1)
    .max(4096)
    .openapi({ description: `${description} ${NEVER_STORED}` });
}

const plankaConnection = z
  .object({
    source: z
      .literal("planka")
      .openapi({ description: "Import source: PLANKA." }),
    url: sourceUrl("Address of the PLANKA instance."),
    apiKey: secret(
      "A PLANKA API key. Send it, or username and password.",
    ).optional(),
    username: z.string().trim().min(1).max(256).optional().openapi({
      description:
        "Username or email of a PLANKA account, used with password when no API key is sent.",
    }),
    password: z
      .string()
      .min(1)
      .max(4096)
      .optional()
      .openapi({
        description: `Password of that PLANKA account. ${NEVER_STORED}`,
      }),
  })
  .refine(
    (connection) =>
      Boolean(connection.apiKey) ||
      Boolean(connection.username && connection.password),
    {
      message: "Enter a PLANKA API key, or a username and password",
      path: ["apiKey"],
    },
  )
  .openapi("PlankaImportConnection", {
    description:
      "Sign-in for a PLANKA instance, with an API key or a username and password.",
  });

const planeConnection = z
  .object({
    source: z
      .literal("plane")
      .openapi({ description: "Import source: Plane." }),
    url: sourceUrl(
      "Address of the Plane instance, e.g. https://app.plane.so for Plane Cloud.",
    ),
    apiKey: secret("A Plane personal access token."),
    workspaceSlug: z.string().trim().min(1).max(256).optional().openapi({
      description:
        "Slug of the Plane workspace to read. Optional when the URL already names it.",
      example: "acme",
    }),
  })
  .openapi("PlaneImportConnection", {
    description:
      "Sign-in for Plane Cloud or another Plane instance, with a personal access token.",
  });

const linearConnection = z
  .object({
    source: z
      .literal("linear")
      .openapi({ description: "Import source: Linear." }),
    apiKey: secret("A Linear personal API key."),
  })
  .openapi("LinearImportConnection", {
    description: "Sign-in for Linear, with a personal API key.",
  });

const jiraConnection = z
  .object({
    source: z.literal("jira").openapi({ description: "Import source: Jira." }),
    url: sourceUrl(
      "Address of the Jira site, e.g. https://your-site.atlassian.net for Jira Cloud, or your own domain for Jira Data Center.",
      "https://your-site.atlassian.net",
    ),
    email: z.string().trim().min(1).max(320).optional().openapi({
      description:
        "Email of the Atlassian account the API token belongs to. Required for Jira Cloud; leave it out for Jira Data Center.",
      example: "alex@example.com",
    }),
    apiToken: secret(
      "A Jira Cloud API token, sent with email, or a Jira Data Center personal access token, sent without email.",
    ),
  })
  .openapi("JiraImportConnection", {
    description:
      "Sign-in for Jira Cloud, with an email and API token, or for Jira Data Center, with a personal access token.",
  });

const trelloConnection = z
  .object({
    source: z
      .literal("trello")
      .openapi({ description: "Import source: Trello." }),
    token: secret(
      brandText("A Trello token authorized for this Kaneo instance."),
    ),
    apiKey: z.string().trim().min(1).max(256).optional().openapi({
      description:
        "Trello API key, a public app identifier. Defaults to the server's TRELLO_API_KEY.",
    }),
  })
  .openapi("TrelloImportConnection", {
    description:
      "Sign-in for Trello, with a token from the Trello authorize page and, when the server has no Trello app, your own Trello API key.",
  });

const kaneoConnection = z
  .object({
    source: z.literal("kaneo").openapi({
      description: brandText("Import source: another Kaneo instance."),
    }),
    url: sourceUrl(brandText("Address of the Kaneo instance to import from.")),
    apiKey: secret(brandText("An API key from that Kaneo instance.")),
  })
  .openapi("KaneoImportConnection", {
    description: brandText(
      "Sign-in for another Kaneo instance, with an API key from it.",
    ),
  });

export const importConnectionSchema = z
  .discriminatedUnion("source", [
    plankaConnection,
    planeConnection,
    linearConnection,
    jiraConnection,
    trelloConnection,
    kaneoConnection,
  ])
  .openapi("ImportConnection", {
    description: `Where to import from and how to sign in. Credentials are used only for this request and the import it starts; they are never stored, logged, or returned.`,
  });

export type ImportConnectionInput = z.infer<typeof importConnectionSchema>;

export const listImportSourceProjectsBody = z.object({
  workspaceId: z.string().min(1).openapi({
    description:
      "ID of the workspace you plan to import into. Used to check your permissions.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
  connection: importConnectionSchema,
});

export const startImportRunBody = z.object({
  workspaceId: z.string().min(1).openapi({
    description:
      "ID of the workspace to import into. Each source project becomes a new project in it.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
  connection: importConnectionSchema,
  projectIds: z
    .array(z.string().trim().min(1).max(512))
    .min(1)
    .max(50)
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Project IDs must be unique",
    })
    .openapi({
      description:
        "Source project IDs from listImportSourceProjects, imported in this order. 1 to 50 unique IDs of up to 512 characters each.",
      example: ["1357924680", "2468013579"],
    }),
  includeComments: z.boolean().default(true).openapi({
    description: "Import task comments too. Defaults to true.",
    example: true,
  }),
});

export const workspaceIdParam = z.object({
  workspaceId: z.string().openapi({
    description: "ID of the workspace.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
});

export const importRunParam = z.object({
  workspaceId: z.string().openapi({
    description: "ID of the workspace the import belongs to.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
  runId: z.string().openapi({
    description: "ID of the import run.",
    example: "h7i3jtaehpaixygugf24uy51",
  }),
});
