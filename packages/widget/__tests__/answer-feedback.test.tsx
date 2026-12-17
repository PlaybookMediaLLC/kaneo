import { afterEach, expect, it, vi } from "vite-plus/test";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { ConversationView } from "../src/ui/ConversationView.js";
import { emptyDraft } from "../src/ui/useDrafts.js";
import { toConversation, toMessage } from "../src/adapter/map.js";
import { MessagesView } from "../src/ui/MessagesView.js";

afterEach(cleanup);
const answer = toMessage({
  id: "answer",
  fromVisitor: false,
  fromAssistant: true,
  author: { name: "Ava", avatarUrl: null },
  content: "Try the export menu.",
  createdAt: "2026-11-01T10:00:00.000Z",
  citations: [
    {
      title: "Export guide",
      sourceType: "article",
      url: "https://docs.example.com/export",
    },
    { title: "Unsafe", sourceType: "web", url: "javascript:alert(1)" },
  ],
});
const thread = {
  id: "one",
  title: "Where is export?",
  messages: [{ ...answer, id: "prior", citations: [] }, answer],
};
const props = {
  conversation: thread,
  offline: false,
  draft: emptyDraft,
  onChange: () => {},
  reading: false,
  readError: "",
  scrollContainer: { current: null },
};

it("identifies the delegate in the message list and links only safe citations", () => {
  const view = render(
    <MessagesView
      conversations={[thread]}
      onOpen={() => {}}
      onCompose={() => {}}
    />,
  );
  expect(screen.getByRole("button", { name: /Ava/ }).textContent).toContain(
    "AI",
  );
  view.rerender(<ConversationView {...props} />);
  expect(
    screen.getByRole("link", { name: "Export guide" }).getAttribute("href"),
  ).toBe("https://docs.example.com/export");
  expect(screen.queryByRole("link", { name: "Unsafe" })).toBeNull();
});

it("rates only the last answer, supports changing a rating and confirms resolution separately", async () => {
  const send = vi
    .fn()
    .mockRejectedValueOnce(new Error("retry"))
    .mockResolvedValue(undefined);
  const view = render(<ConversationView {...props} onFeedback={send} />);
  const notice = toMessage({
    id: "notice",
    fromVisitor: false,
    author: null,
    senderType: "system",
    content: "Status changed",
    createdAt: answer.sentAt,
  });
  view.rerender(
    <ConversationView
      {...props}
      onFeedback={send}
      conversation={{ ...thread, messages: [answer, notice] }}
    />,
  );
  const vote = screen.getByRole("button", { name: "No" });
  fireEvent.click(vote);
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(send).toHaveBeenCalledWith("answer", { rating: 1 });
  fireEvent.click(screen.getByRole("button", { name: "Yes" }));
  await waitFor(() =>
    expect(send).toHaveBeenCalledWith("answer", { rating: 5 }),
  );
  view.rerender(
    <ConversationView
      {...props}
      conversation={{
        ...thread,
        messages: [{ ...answer, assistantRating: 5 }],
      }}
      onFeedback={send}
    />,
  );
  expect(
    screen.getByRole("button", { name: "Yes" }).getAttribute("aria-pressed"),
  ).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "That helped" }));
  await waitFor(() =>
    expect(send).toHaveBeenCalledWith("answer", { resolved: true }),
  );
  view.rerender(
    <ConversationView
      {...props}
      conversation={{
        ...thread,
        messages: [
          answer,
          { ...answer, id: "follow", fromAssistant: false, fromVisitor: true },
        ],
      }}
      onFeedback={send}
    />,
  );
  expect(screen.queryByRole("button", { name: "That helped" })).toBeNull();
});

it("keeps human help accessible, blocks duplicate or offline requests and shows the handoff", async () => {
  const send = vi.fn().mockResolvedValue(undefined);
  const view = render(<ConversationView {...props} offline onHandoff={send} />);
  fireEvent.click(screen.getByRole("button", { name: "Talk to a person" }));
  expect(send).not.toHaveBeenCalled();
  view.rerender(<ConversationView {...props} onHandoff={send} />);
  fireEvent.click(screen.getByRole("button", { name: "Talk to a person" }));
  fireEvent.click(screen.getByRole("button", { name: /Connecting you/ }));
  await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  view.rerender(
    <ConversationView
      {...props}
      onHandoff={send}
      onFeedback={send}
      conversation={{
        ...thread,
        messages: [{ ...answer, assistantHandoff: true }],
      }}
    />,
  );
  expect(
    screen
      .getByRole("button", { name: "Handed off to the team" })
      .hasAttribute("disabled"),
  ).toBe(true);
  expect(screen.queryByRole("button", { name: "That helped" })).toBeNull();
});

it("shows three dots only while an AI response to the last visitor message is pending", () => {
  const pending = toConversation(
    {
      id: "c",
      subject: "Export",
      preview: null,
      unreadCount: 0,
      assistantPending: true,
    },
    [
      {
        id: "q",
        content: "Export?",
        fromVisitor: true,
        author: null,
        createdAt: "2026-11-01T09:59:00Z",
      },
    ],
  );
  const status = () => screen.queryByText("AI is preparing a reply");
  const view = render(<ConversationView {...props} conversation={pending} />);
  expect(status()).toBeTruthy();
  expect(
    screen.getByRole("log").querySelectorAll(".qb-typing-dots i"),
  ).toHaveLength(3);
  view.rerender(<ConversationView {...props} conversation={pending} offline />);
  expect(status()).toBeNull();
  for (const conversation of [
    { ...pending, assistantPending: false },
    { ...pending, handedOff: true },
    { ...pending, messages: [...pending.messages, answer] },
    {
      ...pending,
      messages: [...pending.messages, { ...answer, fromAssistant: false }],
    },
  ]) {
    view.rerender(<ConversationView {...props} conversation={conversation} />);
    expect(status()).toBeNull();
  }
});
