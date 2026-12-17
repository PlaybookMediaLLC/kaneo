import { expect, it } from "vite-plus/test";
import { eventText } from "./event-text";
import { updateConversationMessageFixture } from "../../api/team/update-conversation-message.fixture";
it("keeps event text for unknown actors and identifies self and teammates", () => {
  const message = updateConversationMessageFixture.ok({
    systemKind: "chat_ended",
    systemActorPrincipalId: "a",
    content: "Resolved",
  });
  const people = new Map([["a", { name: "Lee" }]]);
  const translate = (key: string, opts?: { name: string }) => opts?.name ?? key;
  expect(eventText(message, "a", people, translate)).toMatch(/resolvedByYou/);
  expect(eventText(message, "b", people, translate)).toBe("Lee");
  expect(eventText(message, "b", new Map(), translate)).toBe("Resolved");
});

it("localizes an acknowledgement without a human actor", () => {
  const message = updateConversationMessageFixture.ok({
    systemKind: "auto_ack_sent",
    systemActorPrincipalId: null,
    content: "Acknowledged",
  });
  expect(eventText(message, undefined, new Map(), (key) => key)).toBe(
    "team-conversations.events.ackSent",
  );
});
