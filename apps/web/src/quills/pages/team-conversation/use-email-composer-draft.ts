import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDeleteConversationDraft } from "../../hooks/team/use-delete-conversation-draft";
import { useGetConversationDraft } from "../../hooks/team/use-get-conversation-draft";
import { useSaveConversationDraft } from "../../hooks/team/use-save-conversation-draft";
import { useTeamRuntime } from "../../team/runtime";
import { toast } from "../../ui/upstream";

export interface UseEmailComposerDraftArgs {
  isEmailChannel?: boolean;
  workspaceId: string;
  conversationId: string;
  mailboxId?: string | null;
  defaultTo?: readonly string[];
  defaultCc?: readonly string[];
  mode: "reply" | "note";
  text: string;
  onHydrateText: (body: string) => void;
}

function draftKey(
  to: readonly string[],
  cc: readonly string[],
  bcc: readonly string[],
  text: string,
): string {
  return JSON.stringify([to, cc, bcc, text]);
}

function useAutosaveReplyDraft(opts: {
  enabled: boolean;
  workspaceId: string;
  conversationId: string;
  to: readonly string[];
  cc: readonly string[];
  bcc: readonly string[];
  text: string;
  lastSavedRef: React.MutableRefObject<string | null>;
  saveMutate: ReturnType<typeof useSaveConversationDraft>["mutate"];
}) {
  const {
    enabled,
    workspaceId,
    conversationId,
    to,
    cc,
    bcc,
    text,
    lastSavedRef,
    saveMutate,
  } = opts;
  useEffect(() => {
    // Hard safety barrier: NEVER sync internal notes to provider drafts!
    if (!enabled || !text.trim()) return;
    const key = draftKey(to, cc, bcc, text);
    if (lastSavedRef.current === key) return;
    const timer = setTimeout(() => {
      lastSavedRef.current = key;
      saveMutate({
        param: { workspaceId, conversationId },
        json: {
          mode: "reply",
          to: [...to],
          cc: [...cc],
          bcc: [...bcc],
          body: text,
          attachmentFileIds: [],
        },
      });
    }, 1500);
    return () => clearTimeout(timer);
  }, [
    enabled,
    workspaceId,
    conversationId,
    to,
    cc,
    bcc,
    text,
    lastSavedRef,
    saveMutate,
  ]);
}

function applyHydratedDraft(opts: {
  draft: { to: string[]; cc: string[]; bcc: string[]; body: string };
  defaultTo: readonly string[];
  text: string;
  onHydrateText: (body: string) => void;
  setTo: (v: string[]) => void;
  setCc: (v: string[]) => void;
  setBcc: (v: string[]) => void;
}): string {
  const { draft, defaultTo, text, onHydrateText, setTo, setCc, setBcc } = opts;
  const nextTo = draft.to.length ? draft.to : [...defaultTo];
  const nextText = !text && draft.body ? draft.body : text;
  if (draft.to.length) setTo(draft.to);
  if (draft.cc.length) setCc(draft.cc);
  if (draft.bcc.length) setBcc(draft.bcc);
  if (draft.body && !text) onHydrateText(draft.body);
  return draftKey(nextTo, draft.cc, draft.bcc, nextText);
}

function useHydrateDraft(opts: {
  canHydrate: boolean;
  draft:
    | { to: string[]; cc: string[]; bcc: string[]; body: string }
    | null
    | undefined;
  defaultTo: readonly string[];
  text: string;
  lastSavedRef: React.MutableRefObject<string | null>;
  onHydrateText: (body: string) => void;
  setTo: (v: string[]) => void;
  setCc: (v: string[]) => void;
  setBcc: (v: string[]) => void;
}) {
  const hydrated = useRef(false);
  const { canHydrate, draft, defaultTo, text, lastSavedRef } = opts;
  const { onHydrateText, setTo, setCc, setBcc } = opts;
  useEffect(() => {
    if (!canHydrate || hydrated.current || !draft) return;
    hydrated.current = true;
    lastSavedRef.current = applyHydratedDraft({
      draft,
      defaultTo,
      text,
      onHydrateText,
      setTo,
      setCc,
      setBcc,
    });
  }, [
    canHydrate,
    draft,
    defaultTo,
    text,
    lastSavedRef,
    onHydrateText,
    setTo,
    setCc,
    setBcc,
  ]);
}

function buildDiscardHandler(opts: {
  hasMailbox: boolean;
  param: { workspaceId: string; conversationId: string };
  defaultTo: readonly string[];
  defaultCc: readonly string[];
  delMutate: ReturnType<typeof useDeleteConversationDraft>["mutate"];
  setTo: (v: string[]) => void;
  setCc: (v: string[]) => void;
  setBcc: (v: string[]) => void;
  lastSavedRef: React.MutableRefObject<string | null>;
  errorText: string;
}) {
  return (onCleared: () => void) => {
    const finish = () => {
      opts.setTo([...opts.defaultTo]);
      opts.setCc([...opts.defaultCc]);
      opts.setBcc([]);
      opts.lastSavedRef.current = null;
      onCleared();
    };
    if (!opts.hasMailbox) return finish();
    opts.delMutate(
      { param: opts.param },
      { onSuccess: finish, onError: () => toast.error(opts.errorText) },
    );
  };
}

function useRecipientLists(
  defaultTo: readonly string[],
  defaultCc: readonly string[],
) {
  const [to, setTo] = useState<string[]>(() => [...defaultTo]);
  const [cc, setCc] = useState<string[]>(() => [...defaultCc]);
  const [bcc, setBcc] = useState<string[]>([]);
  const seededCc = useRef(defaultCc.length > 0);
  useEffect(() => {
    if (!seededCc.current && defaultCc.length > 0) {
      seededCc.current = true;
      setCc((prev) => (prev.length === 0 ? [...defaultCc] : prev));
    }
  }, [defaultCc]);
  return { to, setTo, cc, setCc, bcc, setBcc };
}

/**
 * Manages To/CC/BCC recipients and provider-synced reply drafts (#301).
 * Strictly disabled in "note" mode so internal notes NEVER sync to provider drafts.
 */
export function useEmailComposerDraft(args: UseEmailComposerDraftArgs) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const hasMailbox = Boolean(args.mailboxId);
  const defaultTo = args.defaultTo ?? [];
  const defaultCc = args.defaultCc ?? [];
  const rec = useRecipientLists(defaultTo, defaultCc);
  const lastSavedRef = useRef<string | null>(null);
  const param = {
    workspaceId: args.workspaceId,
    conversationId: args.conversationId,
  };
  const remote = useGetConversationDraft(
    {
      param: {
        workspaceId: hasMailbox ? args.workspaceId : "",
        conversationId: args.conversationId,
      },
    },
    team.viewer,
  );
  const save = useSaveConversationDraft(team.viewer);
  const del = useDeleteConversationDraft(team.viewer);
  const isReply = hasMailbox && args.mode === "reply";
  useHydrateDraft({
    canHydrate: isReply,
    draft: remote.data?.draft,
    defaultTo,
    text: args.text,
    lastSavedRef,
    onHydrateText: args.onHydrateText,
    ...rec,
  });
  useAutosaveReplyDraft({
    enabled: isReply && !del.isPending,
    ...param,
    text: args.text,
    lastSavedRef,
    saveMutate: save.mutate,
    ...rec,
  });
  const discard = buildDiscardHandler({
    hasMailbox,
    param,
    defaultTo,
    defaultCc,
    delMutate: del.mutate,
    lastSavedRef,
    errorText: t("team-conversations.problem.failed"),
    ...rec,
  });
  const recipients = args.isEmailChannel
    ? {
        to: rec.to.length ? rec.to : undefined,
        cc: rec.cc.length ? rec.cc : undefined,
        bcc: rec.bcc.length ? rec.bcc : undefined,
      }
    : undefined;
  return { ...rec, recipients, discard, discarding: del.isPending, hasMailbox };
}
