import { ensureTypeId } from "@kaneo/ids";
import type { Database, QuillsActor } from "../../../database/quills/client";
import { seedVoiceAndSocialChannels } from "./track-c-channels";
import { seedOperatorData } from "./track-c-operator";
import { seedQaMonitors } from "./track-c-qa";

/**
 * Seeds Track C operational & omni-channel surfaces: Voice AI config & call sessions,
 * social/messaging channels & threads, live QA scorecards & evaluations, and Operator
 * threads, messages, and PR-style diff proposals.
 */
export async function seedShowcaseTrackC(
  db: Database,
  actor: QuillsActor,
  customers: string[],
): Promise<Record<string, number>> {
  const customerIds = customers.map((id) => ensureTypeId(id, "principal"));
  const channelCounts = await seedVoiceAndSocialChannels(
    db,
    actor,
    customerIds,
  );
  const { seededEvalRefs, ...qaCounts } = await seedQaMonitors(db, actor);
  const operatorCounts = await seedOperatorData(db, actor, seededEvalRefs);
  return {
    ...channelCounts,
    ...qaCounts,
    ...operatorCounts,
  };
}
