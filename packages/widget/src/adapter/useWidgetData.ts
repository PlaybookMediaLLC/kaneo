import { mergeConversations } from "./merge-conversations.js";
import { useEffect, useRef, useState } from "react";
import { ApiError, type Api } from "./api.js";
import {
  emptySnapshot,
  loadArticle,
  findSimilar,
  loadPost,
  loadSnapshot,
  loadUpdate,
  loadBoards,
  resolveBoard,
  type WidgetBoard,
  syncConversations,
  unavailable,
  type Snapshot,
  type Surfaces,
} from "./load.js";
import {
  mergeMessages,
  toComment,
  toConversation,
  toMessage,
  toPost,
  toReactions,
  VOTE_EMOJI,
  type ApiMessage,
} from "./map.js";
import { matchesBoardRef, scopeBoards, submitTarget } from "./board-scope.js";
import { postMetadata } from "./post-context.js";
import { uploadImage } from "./uploads.js";
import { writes, type Sent } from "./writes.js";
import type { EventMap } from "../core/protocol.js";
import type {
  FeedbackPost,
  SubmissionOptions,
  WidgetTab,
  WidgetViewProps,
} from "../ui/types.js";

export interface HostEvents {
  event<
    K extends
      | "post:created"
      | "vote"
      | "comment:created"
      | "conversation:started"
      | "message:sent"
      | "agent:handoff",
  >(
    name: K,
    payload: EventMap[K],
  ): void;
  unread(count: number): void;
  /** A new update that the launcher has not shown this visitor: show its card/title, or open it (#108). */
  announce(
    entry: {
      id: string;
      title: string;
      excerpt?: string | null;
      featuredImageUrl?: string | null;
      category?: { name: string; color: string } | null;
    },
    open: boolean,
    style?: "card" | "whisper" | "none",
  ): void;
  /** The API answered 401: this session ended. */
  expired(session: number | null): void;
}

interface Options {
  api: Api;
  /** Changes with each new widget session; null before one exists. */
  session: number | null;
  /** The panel has opened. Before that only the unread count is polled, for the launcher. */
  active: boolean;
  surfaces: Surfaces;
  locale?: string;
  board?: string;
  /** Optional list of board IDs or slugs to scope feedback, roadmap, similar, AI draft, and activity. */
  allowedBoards?: readonly string[];
  hostBoards?: readonly string[];
  /** Optional list of changelog category names or IDs to scope updates and read/announced watermarks. */
  changelogCategories?: readonly string[];
  /** Reports resolved board scope to WidgetHost (`undefined` unscoped, `null` loading, `string[]` resolved). */
  onScopedBoardIds?: (ids: string[] | null | undefined) => void;
  /** A board for the next post, from a new-post deep link; an unseen board falls back to `board`. */
  composeBoard?: string;
  host: HostEvents;
  pollIntervalMs: number;
  /** The host app's metadata and the page URL from the SDK, sent with a new post. */
  context?: Record<string, string>;
  /** The instance has an AI provider: the feedback composer can suggest a title and a board. */
  ai?: boolean;
}

/** Replaces the item with the same ID, or adds it at `where`. */
const upsert = <T extends { id: string }>(
  list: readonly T[],
  item: T,
  where: "start" | "end",
) =>
  list.some((entry) => entry.id === item.id)
    ? list.map((entry) => (entry.id === item.id ? item : entry))
    : where === "start"
      ? [item, ...list]
      : [...list, item];

/**
 * The widget's data and actions over the real routes, in the shape of WidgetViewProps. Each
 * action resolves only after the API saved it and the snapshot shows the result.
 */
export function useWidgetData({
  api,
  session,
  active,
  surfaces,
  locale,
  board,
  allowedBoards,
  hostBoards,
  changelogCategories,
  onScopedBoardIds,
  composeBoard,
  host,
  pollIntervalMs,
  context = {},
  ai = false,
}: Options): Partial<WidgetViewProps> {
  const [state, setState] = useState({
    session,
    data: emptySnapshot,
    loadState: "loading" as "loading" | "ready" | "error",
  });
  const [connection, setConnection] = useState<"online" | "reconnecting">(
    "online",
  );
  const send = writes(api);
  const abort = useRef(new AbortController());
  const boardId = useRef<string | undefined>(undefined);
  const scopedBoardIdsRef = useRef<string[] | undefined>(
    allowedBoards?.length ? [] : undefined,
  );
  const [boards, setBoards] = useState<WidgetBoard[]>([]);
  const current = state.session === session;
  const shown = current ? state.data : emptySnapshot;
  const data = useRef(state.data);
  data.current = shown;
  const events = useRef(host);
  events.current = host;
  const page = useRef(context);
  page.current = context;
  const reportScoped = useRef(onScopedBoardIds);
  reportScoped.current = onScopedBoardIds;
  /** A retry sends the files that an earlier attempt uploaded, so its idempotency key still fits. */
  const uploaded = useRef(new WeakMap<File, string>());
  const unread = useRef(-1);
  /** Unread changelog updates; the launcher badge shows them with the unread replies. */
  const updatesUnread = useRef(0);
  const badge = () =>
    events.current.unread(Math.max(0, unread.current) + updatesUnread.current);
  /** The threads are loaded; until then a poll only reports the unread count. */
  const loaded = useRef(false);
  /** The unread count changed since the threads were last read. */
  const stale = useRef(false);

  const patch = (signal: AbortSignal, change: (data: Snapshot) => Snapshot) => {
    if (!signal.aborted)
      setState((value) => ({ ...value, data: change(value.data) }));
  };
  const updatePost = (
    signal: AbortSignal,
    id: string,
    change: (post: FeedbackPost) => FeedbackPost,
  ) =>
    patch(signal, (value) => ({
      ...value,
      feedback: value.feedback.map((post) =>
        post.id === id ? change(post) : post,
      ),
    }));
  /** Runs one call for the current session; a 401 ends the session. */
  const run = async <T>(work: (signal: AbortSignal) => Promise<T>) => {
    const signal = abort.current.signal;
    try {
      return await work(signal);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && !signal.aborted)
        events.current.expired(session);
      throw error;
    }
  };
  /** Uploads each attached file once; a retry reuses the IDs, so its idempotency key still fits. */
  const uploadFiles = async (
    options: SubmissionOptions,
    signal: AbortSignal,
  ) => {
    const ids: string[] = [];
    for (const file of options.attachments ?? []) {
      let id = uploaded.current.get(file);
      if (!id) {
        id = await uploadImage(api, file, signal);
        uploaded.current.set(file, id);
      }
      ids.push(id);
    }
    return ids;
  };
  const reportUnread = async (signal: AbortSignal) => {
    const { unreadCount } = await send.unread(signal);
    if (!signal.aborted && unreadCount !== unread.current) {
      unread.current = unreadCount;
      badge();
    }
    return unreadCount;
  };
  // ponytail: read once per session and after a mark, not polled; updates ship rarely.
  const reportUpdatesUnread = async (signal: AbortSignal) => {
    const { count, announce, autoOpen, announcementStyle } =
      await send.updatesUnread(signal, changelogCategories);
    if (signal.aborted) return;
    updatesUnread.current = count;
    badge();
    // Once per visitor: the server's announced mark moves before the launcher shows the card/title.
    if (announce) {
      await send.announced(signal, changelogCategories);
      if (!signal.aborted)
        events.current.announce(announce, autoOpen, announcementStyle);
    }
  };
  /**
   * Starts reading the boards that the visitor sees and reports the board scope. `wait` is set
   * when the scope or the init board must resolve before the load goes on, else `fields` is.
   * `available` turns false when the feedback module is off; read it only after the waits.
   */
  const syncBoards = (signal: AbortSignal) => {
    const result: {
      available: boolean;
      wait?: Promise<void>;
      fields?: Promise<void>;
    } = { available: surfaces.feedback };
    if (!surfaces.feedback) {
      if (allowedBoards?.length) {
        scopedBoardIdsRef.current = [];
        reportScoped.current?.([]);
      }
      return result;
    }
    const boardsPromise = loadBoards(api, signal).then(
      (items) => {
        const scoped = scopeBoards(
          scopeBoards(items, allowedBoards),
          hostBoards,
        );
        if (!signal.aborted) {
          setBoards(scoped);
          const ids = allowedBoards?.length
            ? scoped.map((b) => b.id)
            : undefined;
          scopedBoardIdsRef.current = ids;
          reportScoped.current?.(ids);
        }
        return scoped;
      },
      (error) => {
        if (!unavailable(error)) throw error;
        result.available = false;
        if (!signal.aborted) {
          setBoards([]);
          if (allowedBoards?.length) {
            scopedBoardIdsRef.current = [];
            reportScoped.current?.([]);
          }
        }
        return null;
      },
    );
    if (allowedBoards?.length || (board && boardId.current === undefined)) {
      result.wait = boardsPromise.then((scoped) => {
        if (board) {
          boardId.current =
            scoped?.find((item) => matchesBoardRef(item, board))?.id ?? "";
        }
      });
    } else {
      result.fields = boardsPromise.then(() => undefined);
    }
    return result;
  };
  const load = (signal: AbortSignal) =>
    run(async () => {
      const scope = syncBoards(signal);
      if (scope.wait) await scope.wait;
      // Read the count first: a reply that lands during the load makes the next poll read again.
      if (surfaces.messenger)
        await reportUnread(signal).catch((error) => {
          if (!unavailable(error)) throw error;
        });
      const [next] = await Promise.all([
        loadSnapshot(
          api,
          {
            surfaces: scope.available
              ? surfaces
              : { ...surfaces, feedback: false },
            locale,
            boardId: boardId.current || undefined,
            boardIds: scopedBoardIdsRef.current,
            categories: changelogCategories,
          },
          signal,
        ),
        scope.fields,
      ]);
      if (!signal.aborted) {
        setState({ session, data: next, loadState: "ready" });
        loaded.current = true;
        stale.current = false;
      }
    }).catch((error) => {
      if (!signal.aborted) {
        setState((value) => ({ ...value, loadState: "error" }));
        throw error;
      }
    });
  const sent = async (signal: AbortSignal, result: Sent) => {
    const merge = (incoming: ApiMessage[]) =>
      patch(signal, (value) => {
        const known = value.conversations.find(
          (item) => item.id === result.conversation.id,
        );
        return {
          ...value,
          conversations: upsert(
            value.conversations,
            {
              ...toConversation(result.conversation, []),
              messages: mergeMessages(
                known?.messages ?? [],
                incoming.map(toMessage),
              ),
            },
            "end",
          ),
        };
      });
    merge([result.message]);
    // An automatic answer (the away reply) is written with the message: read what follows it.
    const page = await api
      .request<{ items: ApiMessage[] }>(
        "GET",
        `/widget/conversations/${encodeURIComponent(result.conversation.id)}/messages?${new URLSearchParams({ after: result.message.id, limit: "100" })}`,
        undefined,
        signal,
      )
      .catch(() => null);
    if (page?.items.length && !signal.aborted) merge(page.items);
  };
  /** Pending turns can end without a new unread message, for instance on provider failure. */
  const poll = async (signal: AbortSignal) => {
    const before = unread.current;
    if ((await reportUnread(signal)) !== before) stale.current = true;
    const current = data.current.conversations;
    if (
      loaded.current &&
      (stale.current || current.some((thread) => thread.assistantPending))
    ) {
      const threads = await syncConversations(api, current, signal);
      patch(signal, (value) => ({
        ...value,
        conversations: mergeConversations(
          current,
          value.conversations,
          threads,
        ),
      }));
      stale.current = false;
    }
    if (!signal.aborted) setConnection("online");
  };

  useEffect(() => {
    if (session === null) return;
    const controller = new AbortController();
    abort.current = controller;
    unread.current = -1;
    updatesUnread.current = 0;
    loaded.current = false;
    stale.current = false;
    boardId.current = undefined;
    setBoards([]);
    scopedBoardIdsRef.current = allowedBoards?.length ? [] : undefined;
    reportScoped.current?.(allowedBoards?.length ? null : undefined);
    if (active) {
      setState({ session, data: emptySnapshot, loadState: "loading" });
      void load(controller.signal).catch(() => {});
    }
    if (surfaces.changelog)
      void reportUpdatesUnread(controller.signal).catch(() => {});
    if (!surfaces.messenger) return () => controller.abort();
    if (!active) void reportUnread(controller.signal).catch(() => {});
    // No push channel for widget visitors: poll the unread count, then read only what changed.
    const timer = setInterval(() => {
      if (
        document.visibilityState === "hidden" ||
        (loaded.current && !data.current.available.messenger)
      )
        return;
      void poll(controller.signal).catch((error) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 401)
          events.current.expired(session);
        else if (error instanceof ApiError && error.status === 0)
          setConnection("reconnecting");
      });
    }, pollIntervalMs);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
    // A new session or the first open restarts this; the other inputs are fixed per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, active]);

  // Actions only for surfaces that loaded: a denied surface stays hidden instead of failing.
  const { available, ...snapshot } = shown;
  // The target board's public fields show in the composer.
  const { target, feedbackFields, canSubmitInScope } = submitTarget(
    boards,
    boardId.current,
    allowedBoards,
  );
  const inScopedBoards = (id?: string) =>
    id && (!allowedBoards?.length || boards.some((b) => b.id === id))
      ? id
      : undefined;
  return {
    ...snapshot,
    loadState: current ? state.loadState : "loading",
    connection,
    onRetryLoad: () => load(abort.current.signal),
    // Lists leave out discussions and article bodies, and a deep link can point past the
    // first page: read the item when it opens.
    onOpenItem: (tab: WidgetTab, id: string) => {
      if (tab === "feedback" && available.feedback)
        void run(async (signal) => {
          const post = await loadPost(
            api,
            id,
            signal,
            scopedBoardIdsRef.current,
          );
          if (post)
            patch(signal, (value) => ({
              ...value,
              feedback: upsert(value.feedback, post, "start"),
            }));
        }).catch(() => {});
      if (
        tab === "updates" &&
        available.changelog &&
        !data.current.updates.some((item) => item.id === id)
      )
        void run(async (signal) => {
          const entry = await loadUpdate(
            api,
            id,
            signal,
            locale,
            changelogCategories,
          );
          if (entry)
            patch(signal, (value) => ({
              ...value,
              updates: upsert(value.updates, entry, "end"),
            }));
        }).catch(() => {});
      if (tab === "help" && available.help)
        void run(async (signal) => {
          const article = await loadArticle(api, id, locale, signal);
          patch(signal, (value) => ({
            ...value,
            articles: upsert(value.articles, article, "start"),
          }));
        }).catch(() => {});
    },
    ...(available.feedback && {
      feedbackFields,
      ...(canSubmitInScope && {
        onSubmitFeedback: (body: string, options: SubmissionOptions) =>
          run(async (signal) => {
            const attachmentIds = await uploadFiles(options, signal);
            const rawChosen = composeBoard
              ? await resolveBoard(api, composeBoard, signal).catch(
                  () => undefined,
                )
              : undefined;
            const chosen = inScopedBoards(rawChosen);
            const picked = inScopedBoards(options.boardId);
            const created = await send.createPost(
              // A post needs a title: a screenshot alone gets a plain one.
              body || (attachmentIds.length ? "Screenshot" : body),
              options.idempotencyKey,
              // A board picked in the composer, else the one the host page opened, else the default.
              picked ?? chosen ?? target?.id,
              signal,
              {
                attachmentIds,
                metadata: postMetadata(page.current, navigator.userAgent),
                title: options.title,
                customFields: options.customFields,
              },
            );
            const post = toPost(created);
            if (post)
              patch(signal, (value) => ({
                ...value,
                feedback: upsert(value.feedback, post, "start"),
              }));
            events.current.event("post:created", {
              id: created.id,
              title: created.title,
              board: created.board,
              statusId: created.status?.id ?? null,
            });
          }),
        ...(ai && {
          onDraftFeedback: (body: string) =>
            run(async (signal) => {
              const scopeIds = scopedBoardIdsRef.current;
              const draft = await send.draftPost(body, signal, scopeIds);
              const { items } =
                draft.title.trim().length >= 3
                  ? await send.similarPosts(draft.title, signal, scopeIds)
                  : { items: [] };
              return {
                title: draft.title,
                ...(draft.boardId && {
                  board: {
                    id: draft.boardId,
                    name: draft.boardName ?? "",
                    fields:
                      boards.find((item) => item.id === draft.boardId)
                        ?.fields ?? [],
                  },
                }),
                similar: items.map((item) => ({
                  id: item.id,
                  title: item.title,
                  votes: item.voteCount,
                  voted: data.current.feedback.some(
                    (post) => post.id === item.id && post.voted,
                  ),
                })),
              };
            }),
        }),
      }),
      onVoteFeedback: (postId: string, voted: boolean) =>
        run(async (signal) => {
          const result = await send.vote(postId, voted, signal);
          updatePost(signal, postId, (post) => ({
            ...post,
            voted: result.voted,
            votes: result.voteCount,
          }));
          events.current.event("vote", {
            postId,
            voted: result.voted,
            voteCount: result.voteCount,
          });
        }),
      onFindSimilar: (text: string, signal: AbortSignal) =>
        findSimilar(api, text, signal, scopedBoardIdsRef.current),
      onFollowFeedback: (postId: string, following: boolean) =>
        run(async (signal) => {
          const result = await send.follow(postId, following, signal);
          updatePost(signal, postId, (post) => ({
            ...post,
            following: result.following,
          }));
        }),
      onCommentFeedback: (
        postId: string,
        body: string,
        options: SubmissionOptions & { parentId?: string },
      ) =>
        run(async (signal) => {
          const created = await send.comment(
            postId,
            body,
            options.idempotencyKey,
            options.parentId,
            signal,
          );
          updatePost(signal, postId, (post) => ({
            ...post,
            comments: upsert(post.comments ?? [], toComment(created), "end"),
          }));
          events.current.event("comment:created", {
            postId,
            commentId: created.id,
            parentId: created.parentId,
          });
        }),
      onVoteComment: (postId: string, commentId: string, voted: boolean) =>
        run(async (signal) => {
          const { reactions } = await send.voteComment(
            commentId,
            voted,
            signal,
          );
          const vote = reactions.find((item) => item.emoji === VOTE_EMOJI);
          updatePost(signal, postId, (post) => ({
            ...post,
            comments: post.comments?.map((comment) =>
              comment.id === commentId
                ? {
                    ...comment,
                    votes: vote?.count ?? 0,
                    voted: vote?.reacted ?? false,
                  }
                : comment,
            ),
          }));
        }),
    }),
    ...(available.changelog && {
      onReactToUpdate: (entryId: string, emoji: string) =>
        run(async (signal) => {
          const reacted = !data.current.updates
            .find((item) => item.id === entryId)
            ?.reactions?.find((reaction) => reaction.emoji === emoji)?.reacted;
          const result = await send.reactToUpdate(
            entryId,
            emoji,
            reacted,
            signal,
          );
          patch(signal, (value) => ({
            ...value,
            updates: value.updates.map((item) =>
              item.id === entryId
                ? { ...item, reactions: toReactions(result.reactions) }
                : item,
            ),
          }));
        }),
      // The read mark covers every update in scope, so one read clears them all.
      onReadUpdate: () =>
        run(async (signal) => {
          await send.readUpdates(signal, changelogCategories);
          patch(signal, (value) => ({
            ...value,
            updates: value.updates.map((item) => ({ ...item, unread: false })),
          }));
          await reportUpdatesUnread(signal);
        }),
    }),
    ...(available.help && {
      onArticleFeedback: (articleId: string, helpful: boolean) =>
        run(async (signal) => {
          const result = await send.articleFeedback(articleId, helpful, signal);
          patch(signal, (value) => ({
            ...value,
            articles: value.articles.map((article) =>
              article.id === articleId
                ? { ...article, helpful: result.helpful }
                : article,
            ),
          }));
        }),
    }),
    ...(available.messenger && {
      // ponytail: SubmissionOptions.articleId is dropped; the API has no article context field.
      onSendMessage: (body: string, options: SubmissionOptions) =>
        run(async (signal) => {
          const result = await send.startConversation(
            body,
            options.idempotencyKey,
            signal,
            postMetadata(page.current, navigator.userAgent),
            await uploadFiles(options, signal),
          );
          const merged = sent(signal, result);
          if (!signal.aborted && !result.replayed) {
            events.current.event("conversation:started", {
              conversationId: result.conversation.id,
              messageId: result.message.id,
            });
            events.current.event("message:sent", {
              conversationId: result.conversation.id,
              messageId: result.message.id,
            });
          }
          await merged;
          return { openConversationId: result.conversation.id };
        }),
      onReplyMessage: (
        conversationId: string,
        body: string,
        options: SubmissionOptions,
      ) =>
        run(async (signal) => {
          const result = await send.reply(
            conversationId,
            body,
            options.idempotencyKey,
            signal,
            postMetadata(page.current, navigator.userAgent),
            await uploadFiles(options, signal),
          );
          const merged = sent(signal, result);
          if (!signal.aborted && !result.replayed) {
            events.current.event("message:sent", {
              conversationId,
              messageId: result.message.id,
            });
          }
          return merged;
        }),
      onOpenFile: (conversationId: string, fileId: string) =>
        run((signal) => send.fileUrl(conversationId, fileId, signal)),
      ...(available.feedback &&
        canSubmitInScope && {
          onConfirmFeedbackCard: (
            conversationId: string,
            messageId: string,
            card: { title: string; body: string },
          ) =>
            run(async (signal) => {
              // The message ID keys the post, so a retry after a failed confirm posts it once.
              const created = await send.createPost(
                card.body || card.title,
                `card:${messageId}`,
                target?.id,
                signal,
                {
                  title: card.title,
                  metadata: postMetadata(page.current, navigator.userAgent),
                },
              );
              const result = await send.confirmFeedbackCard(
                conversationId,
                messageId,
                created.id,
                signal,
              );
              const post = toPost(created);
              patch(signal, (value) => ({
                ...value,
                conversations: value.conversations.map((item) =>
                  item.id === conversationId
                    ? {
                        ...item,
                        messages: mergeMessages(item.messages, [
                          toMessage(result.message),
                        ]),
                      }
                    : item,
                ),
                ...(post && {
                  feedback: upsert(value.feedback, post, "start"),
                }),
              }));
              events.current.event("post:created", {
                id: created.id,
                title: created.title,
                board: created.board,
                statusId: created.status?.id ?? null,
              });
            }),
        }),
      onAnswerFeedback: (
        conversationId: string,
        messageId: string,
        vote: import("../ui/types.js").AnswerVote,
      ) =>
        run(async (signal) => {
          await send.answerFeedback(conversationId, messageId, vote, signal);
          patch(signal, (value) => ({
            ...value,
            conversations: value.conversations.map((thread) =>
              thread.id === conversationId
                ? {
                    ...thread,
                    messages: thread.messages.map((message) =>
                      message.id === messageId
                        ? {
                            ...message,
                            ...("rating" in vote
                              ? { assistantRating: vote.rating }
                              : { assistantResolved: true }),
                          }
                        : message,
                    ),
                  }
                : thread,
            ),
          }));
        }),
      onHandoffConversation: (conversationId: string) =>
        run(async (signal) => {
          const result = await send.handoffConversation(conversationId, signal);
          patch(signal, (value) => ({
            ...value,
            conversations: value.conversations.map((item) =>
              item.id === conversationId
                ? {
                    ...item,
                    handedOff: true,
                    assistantPending: false,
                    messages: mergeMessages(item.messages, [
                      toMessage(result.message),
                    ]),
                  }
                : item,
            ),
          }));
          events.current.event("agent:handoff", {
            conversationId,
            messageId: result.message.id,
          });
        }),
      onReadConversation: (conversationId: string, throughMessageId: string) =>
        run(async (signal) => {
          const result = await send.markRead(
            conversationId,
            throughMessageId,
            signal,
          );
          patch(signal, (value) => ({
            ...value,
            conversations: value.conversations.map((item) =>
              item.id === conversationId
                ? { ...item, unreadCount: result.unreadCount }
                : item,
            ),
          }));
          await reportUnread(signal);
        }),
    }),
  };
}
