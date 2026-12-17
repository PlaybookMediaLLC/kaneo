import { expect, it } from "vite-plus/test";
import { replyConversationFixture } from "../../api/team/reply-conversation.fixture";
import { emailState } from "./email-state";

it("recognizes historic inbound email and excludes internal, unsent and outbound messages", () => {
  const incoming = {
    ...replyConversationFixture.ok().message,
    senderType: "visitor" as const,
    sendStatus: "sent" as const,
    isInternal: false,
    emailTo: ["support@example.test"],
  };
  expect(emailState(incoming).inbound).toBe(true);
  expect(emailState({ ...incoming, isInternal: true }).inbound).toBe(false);
  expect(emailState({ ...incoming, sendStatus: "scheduled" }).inbound).toBe(
    false,
  );
  expect(
    emailState({ ...incoming, senderType: "agent", hasRawEml: true }).inbound,
  ).toBe(false);
});
