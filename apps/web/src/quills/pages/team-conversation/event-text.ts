import type { ThreadMessage } from "./use-message-actions";
// Resolve and reopen notices name the teammate who acted: "You resolved this conversation".
const actorKeys: Record<string, { you: string; named: string }> = {
  chat_ended: {
    you: "team-conversations.events.resolvedByYou",
    named: "team-conversations.events.resolvedBy",
  },
  chat_reopened: {
    you: "team-conversations.events.reopenedByYou",
    named: "team-conversations.events.reopenedBy",
  },
};

export function eventText(
  message: ThreadMessage,
  me: string | undefined,
  peopleById: ReadonlyMap<string, { name: string | null }>,
  t: (key: string, opts?: { name: string }) => string,
) {
  if (message.systemKind === "auto_ack_sent")
    return t("team-conversations.events.ackSent");
  const keys = actorKeys[message.systemKind ?? ""];
  const actor = message.systemActorPrincipalId;
  if (!keys || !actor) return message.content;
  if (actor === me) return t(keys.you);
  const name = peopleById.get(actor)?.name;
  return name ? t(keys.named, { name }) : message.content;
}
