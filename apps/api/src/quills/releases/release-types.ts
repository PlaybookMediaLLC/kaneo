// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import type { TypeId } from "@kaneo/ids";
import type {
  ReleaseSource,
  verifiedReleases,
} from "../../database/quills/schema/releases";

export type VerifiedReleaseRow = typeof verifiedReleases.$inferSelect;

export interface TaskShippedRef {
  taskId: string;
  ref: string;
}

export interface VerifyReleaseInput {
  version: string;
  title?: string;
  content?: string | null;
  source: ReleaseSource;
  externalUrl?: string | null;
  commitSha?: string | null;
  taskIds?: readonly string[];
  taskRefs?: readonly TaskShippedRef[];
  extraPostIds?: readonly TypeId<"post">[];
  extraTicketIds?: readonly TypeId<"ticket">[];
  authorPrincipalId?: TypeId<"principal"> | null;
  excludePreviouslyVerified?: boolean;
  skipEmptyDraft?: boolean;
}
