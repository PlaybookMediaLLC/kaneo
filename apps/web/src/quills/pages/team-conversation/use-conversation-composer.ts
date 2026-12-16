import { Lock, MessageSquareReply, Send } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  detectInternalContentInReply,
  extractMentionedPrincipalIds,
} from "../../core/reply-safety";
import {
  clearThreadDraft,
  readThreadDraft,
  writeThreadDraft,
} from "../../core/thread-draft";
import type { PortalProblem } from "../../core/types";
import { uploadObject } from "../../core/upload-object";
import { useSavedReplies } from "./use-saved-replies";
import { useAddConversationNote } from "../../hooks/team/use-add-conversation-note";
import { useCreateFiles } from "../../hooks/team/use-create-files";
import { useCreateUpload } from "../../hooks/team/use-create-upload";
import { useReplyConversation } from "../../hooks/team/use-reply-conversation";
import { useSendConversationTyping } from "../../hooks/team/use-send-conversation-typing";

import { useTeamRuntime } from "../../team/runtime";

import type { ComposerMode } from "../../ui/inbox/inbox-types";

import { useKeyShortcuts } from "../../ui/inbox/use-key-shortcuts";
import { useEmailComposerDraft } from "./use-email-composer-draft";

import type { ConversationComposerProps } from "./parts/conversation-composer";

type Mode = "reply" | "note";

function buildReplyJson(args: {
  content: string;
  attachmentIds: readonly string[];
  scheduledAt?: string;
  isEmailChannel?: boolean;
  emailDraft: {
    to: readonly string[];
    cc: readonly string[];
    bcc: readonly string[];
  };
}): Record<string, unknown> {
  const json: Record<string, unknown> = { content: args.content };
  if (args.attachmentIds.length) json.attachmentIds = args.attachmentIds;
  if (args.scheduledAt) json.scheduledAt = args.scheduledAt;
  if (args.isEmailChannel) {
    if (args.emailDraft.to.length) json.to = args.emailDraft.to;
    if (args.emailDraft.cc.length) json.cc = args.emailDraft.cc;
    if (args.emailDraft.bcc.length) json.bcc = args.emailDraft.bcc;
  }
  return json;
}

function useComposerModes(
  can: Record<Mode, boolean>,
  customerName: string,
): ComposerMode[] {
  const { t } = useTranslation("quills");
  return [
    ...(can.reply
      ? [
          {
            value: "reply",
            label: t("team-conversations.reply"),
            icon: MessageSquareReply,
            description: t("inbox.replyContext", { name: customerName }),
            sendLabel: t("inbox.replySend"),
            sendIcon: Send,
          },
        ]
      : []),
    ...(can.note
      ? [
          {
            value: "note",
            label: t("team-conversations.note"),
            icon: Lock,
            private: true,
            description: t("inbox.noteContext"),
            sendLabel: t("inbox.noteSend"),
            sendIcon: Lock,
          },
        ]
      : []),
  ];
}

/**
 * The composer at the bottom of the thread: a reply to the customer or an internal note, with
 * files. R and N choose the mode and focus the box while preserving the draft (#324).
 */
export function useConversationComposer(props: ConversationComposerProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const reply = useReplyConversation(team.viewer);
  const inFlight = useRef(false);
  const note = useAddConversationNote(team.viewer);
  const typing = useSendConversationTyping(team.viewer);
  const lastTyping = useRef(0);
  const input = useRef<HTMLTextAreaElement>(null);
  const can = {
    reply: team.permissions.update,
    note: Boolean(team.permissions.update || team.permissions.commentInternal),
  };
  const savedDraft = useMemo(
    () =>
      readThreadDraft(
        props.workspaceId,
        "conversation",
        props.conversationId,
        team.viewer.id,
      ),
    [props.workspaceId, props.conversationId, team.viewer.id],
  );
  const [mode, setMode] = useState<Mode>(savedDraft?.mode ?? "reply");
  const effectiveMode = can.reply ? mode : "note";
  // A later permission grant must never turn private text into a customer reply.
  if (can.note && mode !== effectiveMode) setMode(effectiveMode);
  const [text, setText] = useState(savedDraft?.text ?? "");
  const [pendingConfirm, setPendingConfirm] = useState<{
    scheduledAt?: string;
  } | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProblem, setUploadProblem] = useState<PortalProblem | null>(
    null,
  );
  // A retry after a failed send reuses the files that already uploaded.
  const uploaded = useRef(new Map<File, string>());
  const sign = useCreateUpload();
  const register = useCreateFiles();
  const param = {
    workspaceId: props.workspaceId,
    conversationId: props.conversationId,
  };

  function insert(
    value: string,
    start = input.current?.selectionStart ?? text.length,
    end = input.current?.selectionEnd ?? text.length,
    offset = value.length,
  ) {
    const box = input.current;
    const next = text.slice(0, start) + value + text.slice(end);
    setText(next);
    setPendingConfirm(null);
    requestAnimationFrame(() => {
      if (!box || box.value !== next) return;
      box.focus();
      box.setSelectionRange(start + offset, start + offset);
    });
  }
  const replies = useSavedReplies({
    input,
    enabled: team.permissions.read && can.reply && effectiveMode === "reply",
    insert,
  });
  const busy = submitting || replies.applying;
  const { reset: resetReplies } = replies;
  const { onRestoredDraftConsumed } = props;
  useEffect(() => {
    if (!props.restoredDraft) return;
    if (can.reply) setMode("reply");
    resetReplies();
    setText(props.restoredDraft.text);
    setPendingConfirm(null);
    onRestoredDraftConsumed?.();
    requestAnimationFrame(() => input.current?.focus());
  }, [props.restoredDraft, can.reply, onRestoredDraftConsumed, resetReplies]);

  useEffect(() => {
    writeThreadDraft(
      props.workspaceId,
      "conversation",
      props.conversationId,
      { text, mode: effectiveMode },
      team.viewer.id,
    );
  }, [
    props.workspaceId,
    props.conversationId,
    text,
    effectiveMode,
    team.viewer.id,
  ]);

  const { onReplyingChange } = props;
  const isReplyingState = effectiveMode === "reply" && Boolean(text.trim());
  useEffect(() => {
    onReplyingChange?.(isReplyingState);
  }, [isReplyingState, onReplyingChange]);

  const switchMode = (next: Mode, shouldFocus = false) => {
    if (!can[next]) return;
    if (next !== effectiveMode) resetReplies();
    setMode(next);
    setPendingConfirm(null);
    if (shouldFocus) input.current?.focus();
  };

  const focus = (next: Mode) =>
    can[next] ? () => switchMode(next, true) : undefined;
  useKeyShortcuts({ r: focus("reply"), n: focus("note") });

  const modes = useComposerModes(can, props.customerName);
  const people = useMemo(() => props.people ?? [], [props.people]);
  const internalWarning = useMemo(
    () =>
      effectiveMode === "reply"
        ? detectInternalContentInReply(text, people)
        : null,
    [effectiveMode, text, people],
  );
  const replyingTeammates = useMemo(
    () =>
      effectiveMode === "reply"
        ? (props.viewers ?? []).filter((viewer) => viewer.state === "replying")
        : [],
    [effectiveMode, props.viewers],
  );

  const sending = effectiveMode === "reply" ? reply : note;
  const upload = async (file: File) => {
    const saved = uploaded.current.get(file);
    if (saved) return saved;
    const target = { param: { workspaceId: props.workspaceId } };
    const contentType = file.type || "application/octet-stream";
    const signed = await sign.mutateAsync({
      ...target,
      json: {
        purpose: "file",
        filename: file.name,
        contentType,
        size: file.size,
      },
    });
    await uploadObject(file, signed);
    const { id } = await register.mutateAsync({
      ...target,
      json: { key: signed.key, name: file.name, contentType, size: file.size },
    });
    uploaded.current.set(file, id);
    return id;
  };
  const emailDraft = useEmailComposerDraft({
    workspaceId: props.workspaceId,
    conversationId: props.conversationId,
    mailboxId: props.mailboxId,
    defaultTo: props.defaultTo,
    mode: effectiveMode,
    text,
    onHydrateText: setText,
  });

  const discardDraft = () => {
    emailDraft.discard(() => {
      resetReplies();
      setText("");
      clearThreadDraft(
        props.workspaceId,
        "conversation",
        props.conversationId,
        team.viewer.id,
      );
    });
  };

  function finishSend() {
    setText((current) => (current === text ? "" : current));
    // The user may have left this thread or started a new draft during the request.
    const draft = readThreadDraft(
      props.workspaceId,
      "conversation",
      props.conversationId,
      team.viewer.id,
    );
    if (draft?.text === text)
      clearThreadDraft(
        props.workspaceId,
        "conversation",
        props.conversationId,
        team.viewer.id,
      );
    replies.clearSelection();
    setPendingConfirm(null);
    setFiles([]);
    uploaded.current.clear();
  }

  const performSend = async (scheduledAt?: string) => {
    if (inFlight.current || busy || !text.trim() || !can[effectiveMode]) return;
    inFlight.current = true;
    setUploadProblem(null);
    replies.clearNotice();
    replies.close();
    const content = text.trim();
    try {
      setSubmitting(true);
      const attachmentIds = await Promise.all(files.map(upload));
      if (effectiveMode === "reply") {
        await reply.mutateAsync({
          param,
          json: buildReplyJson({
            content,
            attachmentIds,
            scheduledAt,
            isEmailChannel: props.isEmailChannel,
            emailDraft,
          }) as Parameters<typeof reply.mutate>[0]["json"],
        });
      } else {
        const mentionPrincipalIds = extractMentionedPrincipalIds(
          content,
          people,
        );
        await note.mutateAsync({
          param,
          json: {
            content,
            ...(attachmentIds.length ? { attachmentIds } : {}),
            ...(mentionPrincipalIds.length ? { mentionPrincipalIds } : {}),
          },
        });
      }
      finishSend();
      if (effectiveMode === "reply")
        await replies.applyTo(props.conversationId);
    } catch (error) {
      const problem = error as PortalProblem;
      if (problem.kind === "notFound") uploaded.current.clear();
      setUploadProblem(problem);
    } finally {
      setSubmitting(false);
      inFlight.current = false;
    }
  };
  const send = (scheduledAt?: string) => {
    if (
      effectiveMode === "reply" &&
      internalWarning?.flagged &&
      !pendingConfirm
    ) {
      setPendingConfirm({ scheduledAt });
      return;
    }
    void performSend(scheduledAt ?? pendingConfirm?.scheduledAt);
  };

  const changeText = (value: string) => {
    setText(value);
    replies.change(value);
    setPendingConfirm(null);
    if (effectiveMode !== "reply") return;
    // One marker keeps the customer typing indicator alive for several seconds.
    if (Date.now() - lastTyping.current < 4000) return;
    lastTyping.current = Date.now();
    typing.mutate({ param });
  };
  return {
    changeText,
    t,
    team,
    text,
    effectiveMode,
    modes,
    switchMode,
    busy,
    replies,
    sending,
    input,
    can,
    send,
    internalWarning,
    pendingConfirm,
    replyingTeammates,
    performSend,
    files,
    setFiles,
    uploaded,
    insert,
    uploadProblem,
    emailDraft,
    discardDraft,
  };
}
