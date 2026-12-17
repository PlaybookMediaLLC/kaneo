import { useState } from "react";
import type { Conversation, AnswerVote } from "./types.js";
import { useT } from "./i18n/useT.js";

interface AnswerFeedbackProps {
  message: Conversation["messages"][number];
  offline: boolean;
  onFeedback: (messageId: string, vote: AnswerVote) => Promise<unknown>;
}

export function AnswerFeedback({
  message,
  offline,
  onFeedback,
}: AnswerFeedbackProps) {
  const t = useT();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const submit = async (vote: AnswerVote) => {
    setFailed(false);
    setSaving(true);
    try {
      await onFeedback(message.id, vote);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };
  if (message.assistantResolved)
    return <small role="status">{t("Thanks for your feedback.")}</small>;
  return (
    <div
      className="qb-answer-feedback"
      role="group"
      aria-label={t("Was this helpful?")}
      aria-busy={saving}
    >
      <button
        type="button"
        aria-label={t("Yes")}
        aria-pressed={message.assistantRating === 5}
        disabled={saving || offline}
        onClick={() => void submit({ rating: 5 })}
      >
        👍
      </button>
      <button
        type="button"
        aria-label={t("No")}
        aria-pressed={message.assistantRating === 1}
        disabled={saving || offline}
        onClick={() => void submit({ rating: 1 })}
      >
        👎
      </button>
      <button
        type="button"
        disabled={saving || offline}
        onClick={() => void submit({ resolved: true })}
      >
        {t("That helped")}
      </button>
      {failed && (
        <p className="qb-form-error" role="alert">
          {t("That action failed. Please try again.")}
        </p>
      )}
    </div>
  );
}
