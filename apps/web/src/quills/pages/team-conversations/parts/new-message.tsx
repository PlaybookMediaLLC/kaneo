import { RecipientPicker } from "./recipient-picker";
import { useMessageRecipient } from "../use-message-recipient";
import type { composeLink } from "../compose-link";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useStartAgentConversation } from "../../../hooks/team/use-start-agent-conversation";
import { useTeamRuntime } from "../../../team/runtime";
import { Composer } from "../../../ui/inbox/composer";
import { DetailHeader } from "../../../ui/inbox/detail-header";
import { Input } from "../../../ui/upstream";
export interface NewMessageProps {
  workspaceId: string;
  productId?: string;
  initial?: ReturnType<typeof composeLink>;
  onClose: () => void;
  /** Runs with the new conversation after the first message is sent. */
  onStarted: (conversationId: string) => void;
}

export function NewMessage(props: NewMessageProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const [initial] = useState(props.initial);
  const recipient = useMessageRecipient(initial?.to);
  const { to, users } = recipient;
  const { body = "", subject: initialSubject = "" } = initial ?? {};
  const [text, setText] = useState(body);
  const [subject, setSubject] = useState(initialSubject);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (initial) inputRef.current?.focus();
  }, [initial]);
  const start = useStartAgentConversation(team.viewer);
  const tooLong = subject.length > 140 || text.trim().length > 10000;
  const send = () => {
    if (!to || tooLong) return;
    start.mutate(
      {
        param: { workspaceId: props.workspaceId },
        json: {
          targetPrincipalId: to.principalId,
          productId:
            props.productId === "unassigned" ? undefined : props.productId,
          content: text.trim(),
          ...(subject.trim() ? { subject: subject.trim() } : {}),
        },
      },
      { onSuccess: (data) => props.onStarted(data.conversation.id) },
    );
  };
  return (
    <section
      aria-labelledby="new-message-title"
      className="flex min-h-0 flex-1 flex-col"
    >
      <DetailHeader onBack={props.onClose}>
        <h2 id="new-message-title" className="font-semibold">
          {t("team-conversations.newMessage.title")}
        </h2>
      </DetailHeader>
      <div className="mx-auto grid w-full max-w-200 flex-1 content-start gap-2 p-4">
        <RecipientPicker autoFocus={!initial} recipient={recipient} />
        <Input
          aria-label={t("team-conversations.newMessage.subject")}
          placeholder={t("team-conversations.newMessage.subject")}
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          maxLength={140}
        />
        {tooLong && (
          <p role="alert">{t("team-conversations.newMessage.tooLong")}</p>
        )}
        {users.isError && (
          <p role="alert">{t("team-conversations.problem.failed")}</p>
        )}
        {start.error ? (
          <p role="alert" className="text-sm text-destructive">
            {t(
              start.error.kind === "conflict"
                ? "team-conversations.newMessage.refused"
                : "team-conversations.problem.failed",
            )}
          </p>
        ) : null}
      </div>
      <div className="mx-auto w-full max-w-200 px-4 pb-4">
        <Composer
          label={t("team-conversations.newMessage.compose")}
          value={text}
          onChange={setText}
          onSend={send}
          sending={start.isPending}
          inputRef={inputRef}
          sendOnEnter={!initial}
          sendDisabled={!to || tooLong}
          disabled={!team.permissions.update || (!initial && !to)}
        />
      </div>
    </section>
  );
}
