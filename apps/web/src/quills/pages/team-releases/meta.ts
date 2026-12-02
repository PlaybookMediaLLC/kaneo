import type { PageMeta } from "../../core/types";
export const meta = {
  id: "team-releases",
  feature: "team-releases",
  route: "/feedback/$workspaceId/releases",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "listQuillsVerifiedReleases",
    "getQuillsVerifiedRelease",
    "createQuillsVerifiedRelease",
    "approveQuillsVerifiedRelease",
  ],
  states: ["loading", "failed", "ready", "done"],
} satisfies PageMeta;
