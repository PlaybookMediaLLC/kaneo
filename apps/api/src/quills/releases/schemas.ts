import { nullableResponseTimestamp, responseTimestamp, z } from "../../openapi";
import {
  RELEASE_SOURCES,
  VERIFIED_RELEASE_STATUSES,
} from "../../database/quills/schema/releases";

export const count = z.number().int().nonnegative();

export const verifiedReleaseSchema = z.object({
  id: z.string().openapi({
    description: "Verified release ID",
    example: "verified_release_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
  version: z.string().openapi({
    description:
      "Release version, unique in the workspace. A second verify call with the same version returns this release.",
    example: "v2.14.0",
  }),
  title: z.string().openapi({
    description:
      "Release title, used as the changelog entry title and in requester notifications. Defaults to `Release <version>`.",
    example: "Faster board filters",
  }),
  source: z.enum(RELEASE_SOURCES).openapi({
    description:
      "What verified the release. `github_release`: a published GitHub release. `github_tag`: a pushed release tag. `github_deployment`: a successful production deployment. `manual`: a teammate recorded it.",
  }),
  externalUrl: z.string().nullable().openapi({
    description:
      "Link to the release at its source, such as the GitHub release page. Null when none was given.",
    example: "https://github.com/example/app/releases/tag/v2.14.0",
  }),
  commitSha: z.string().nullable().openapi({
    description:
      "Commit SHA the release was built from. Null when none was given.",
    example: "3f9c2a7e1b4d8f6a0c5e9b2d7a1f4c8e6b3d0a9f",
  }),
  taskIds: z.array(z.string()).openapi({
    description:
      "IDs of the tasks the release delivers, deduplicated. Feedback posts linked to these tasks are part of the release.",
    example: ["tz4a98xxat96iws9zmbrgj3a"],
  }),
  postIds: z.array(z.string()).openapi({
    description:
      "IDs of the feedback posts the release ships: posts linked to `taskIds` plus posts named directly. Deleted posts are left out.",
    example: ["post_01jd3k8m2q5r7t9v1w3x5y7z9b"],
  }),
  ticketIds: z.array(z.string()).openapi({
    description:
      "IDs of the support tickets the release resolves: tickets linked to the release's posts plus tickets named directly. Deleted tickets are left out.",
    example: ["ticket_01jd3k8m2q5r7t9v1w3x5y7z9c"],
  }),
  changelogEntryId: z.string().nullable().openapi({
    description:
      "ID of the changelog entry drafted for the release. It stays unpublished until the release is approved. Null when the entry was deleted.",
    example: "changelog_01jd3k8m2q5r7t9v1w3x5y7z9d",
  }),
  status: z.enum(VERIFIED_RELEASE_STATUSES).openapi({
    description:
      "Approval state. `draft`: recorded, nothing published or sent. `approved`: approved but not shipped; the approve operation moves a release from `draft` straight to `shipped`. `shipped`: changelog published, linked items updated and requesters notified.",
  }),
  verifiedAt: responseTimestamp.openapi({
    description: "When the release was recorded, in ISO 8601 UTC",
    example: "2026-11-18T14:32:05.000Z",
  }),
  approvedAt: nullableResponseTimestamp.openapi({
    description:
      "When a teammate approved the release, in ISO 8601 UTC. Null until approved.",
    example: "2026-11-19T09:10:00.000Z",
  }),
  shippedAt: nullableResponseTimestamp.openapi({
    description:
      "When the release was shipped, in ISO 8601 UTC. Null until shipped.",
    example: "2026-11-19T09:10:00.000Z",
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the release row was created, in ISO 8601 UTC",
    example: "2026-11-18T14:32:05.000Z",
  }),
});

export const releaseListItemSchema = verifiedReleaseSchema.extend({
  postCount: count,
  ticketCount: count,
  taskCount: count,
  notifiedCount: count,
});

export const hydratedReleaseSchema = z.object({
  release: verifiedReleaseSchema,
  changelog: z
    .object({
      id: z.string(),
      title: z.string(),
      content: z.string(),
      publishedAt: nullableResponseTimestamp,
    })
    .nullable(),
  posts: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      boardName: z.string(),
      statusId: z.string().nullable(),
    }),
  ),
  tickets: z.array(
    z.object({
      id: z.string(),
      number: z.number().int(),
      title: z.string(),
      statusId: z.string().nullable(),
    }),
  ),
  tasks: z.array(
    z.object({
      taskId: z.string(),
      title: z.string(),
      key: z.string().nullable(),
      projectId: z.string(),
      columnName: z.string().nullable(),
      columnColor: z.string().nullable(),
      done: z.boolean(),
      assigneeName: z.string().nullable(),
    }),
  ),
  hiddenTaskCount: count,
  pendingRequesterCount: count,
  notifiedCount: count,
});
