import { and, inArray, isNull } from "drizzle-orm";
import { principal } from "../../database/quills/schema/auth";
import { conversationTags } from "../../database/quills/schema/conversation";
import { conversationAttributeDefinitions as definitions } from "../../database/quills/schema/conversation-attributes";
import { teams } from "../../database/quills/schema/teams";
import type { Database } from "../framework/define-route";
import type { Actions } from "./conversation-action-schema";
import { normalize } from "./conversation-attributes";
import { conflict, notFound } from "./conversation-model";

/** An existing macro tolerates retired targets. A new selection must resolve in full. */
export async function loadActionTargets(
  db: Database,
  members: readonly string[],
  actions: Actions,
  mode: "followUp" | "macro" | "validateMacro",
) {
  const agents = actions
    .filter((a) => a.type === "assign_agent")
    .map((a) => a.principalId);
  const groups = actions
    .filter((a) => a.type === "assign_team")
    .map((a) => a.teamId);
  const tags = actions.filter((a) => a.type === "add_tag").map((a) => a.tagId);
  const attributes = actions.filter((a) => a.type === "set_attribute");
  const liveTeams = groups.length
    ? await db
        .select({ id: teams.id, name: teams.name })
        .from(teams)
        .where(and(inArray(teams.id, groups), isNull(teams.deletedAt)))
    : [];
  const liveTags = tags.length
    ? await db
        .select({ id: conversationTags.id, name: conversationTags.name })
        .from(conversationTags)
        .where(
          and(
            inArray(conversationTags.id, tags),
            isNull(conversationTags.deletedAt),
          ),
        )
    : [];
  const targets = {
    agents: await agentTargets(db, members, agents),
    teams: new Map(liveTeams.map((t) => [t.id, t.name])),
    tags: new Map(liveTags.map((t) => [t.id, t.name])),
    attributes: new Map<Actions[number], unknown>(),
  };
  if (mode === "macro") return targets;
  if (agents.some((id) => !targets.agents.has(id))) throw notFound("Teammate");
  if (groups.some((id) => !targets.teams.has(id))) throw notFound("Team");
  if (tags.some((id) => !targets.tags.has(id))) throw notFound("Tag");
  if (mode === "followUp" && attributes.length)
    await validateAttributes(db, attributes, targets.attributes);
  return targets;
}

async function agentTargets(
  db: Database,
  members: readonly string[],
  agents: (typeof principal.$inferSelect.id)[],
) {
  const roster = new Set(members);
  const people = agents.length
    ? await db
        .select({
          id: principal.id,
          name: principal.displayName,
          userId: principal.kaneoUserId,
        })
        .from(principal)
        .where(inArray(principal.id, agents))
    : [];
  return new Map(
    people
      .filter((p) => p.userId && roster.has(p.userId))
      .map((p) => [p.id, p.name ?? "a teammate"]),
  );
}

async function validateAttributes(
  db: Database,
  attributes: Extract<Actions[number], { type: "set_attribute" }>[],
  values: Map<Actions[number], unknown>,
) {
  const fields = await db
    .select({
      key: definitions.key,
      fieldType: definitions.fieldType,
      options: definitions.options,
      archivedAt: definitions.archivedAt,
    })
    .from(definitions)
    .where(
      inArray(
        definitions.key,
        attributes.map((a) => a.key),
      ),
    );
  const byKey = new Map(fields.map((f) => [f.key, f]));
  for (const action of attributes) {
    const field = byKey.get(action.key);
    if (!field) throw notFound("Attribute");
    if (field.archivedAt) throw conflict("Attribute is archived");
    values.set(action, normalize(field, action.value));
  }
}
