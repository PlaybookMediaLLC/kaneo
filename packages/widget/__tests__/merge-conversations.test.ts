import { expect, it } from "vite-plus/test";
import { mergeConversations } from "../src/adapter/merge-conversations.js";

const question = { id: "m1", body: "Hello", fromVisitor: true, author: "You" };
const waiting = {
  id: "c1",
  title: "Hello",
  assistantPending: true,
  messages: [question],
};

it("stops waiting when a conversation disappears from a successful poll", () => {
  const [thread] = mergeConversations([waiting], [waiting], []);
  expect(thread).toEqual({ ...waiting, assistantPending: false });
});

it("a stale poll cannot undo a send or a handoff", () => {
  const idle = { ...waiting, assistantPending: false, messages: [] };
  const handoff = {
    ...waiting,
    handedOff: true,
    assistantPending: false,
    messages: [question, { id: "m2", body: "Connected", author: "Team" }],
  };
  expect(mergeConversations([idle], [waiting], [idle])).toEqual([waiting]);
  expect(mergeConversations([], [waiting], [])).toEqual([waiting]);
  expect(mergeConversations([waiting], [handoff], [waiting])).toEqual([
    handoff,
  ]);
});

it("preserves feedback saved while a poll fetched another message", () => {
  const reply = { id: "m2", author: "Ava", body: "Hi", fromAssistant: true };
  const original = {
    ...waiting,
    assistantPending: false,
    messages: [question, reply],
  };
  const rated = {
    ...reply,
    assistantRating: 5 as const,
    assistantResolved: true,
  };
  const local = { ...original, messages: [question, rated] };
  const next = { id: "m3", author: "Team", body: "Follow-up" };
  const [merged] = mergeConversations(
    [original],
    [local],
    [{ ...original, messages: [question, reply, next] }],
  );
  expect(merged?.messages).toEqual([question, rated, next]);
});
