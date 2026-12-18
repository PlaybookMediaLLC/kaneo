import { Avatar } from "./Avatar.js";
import { Icon } from "./Icon.js";
import { feedbackStatusLabels } from "./feedback.js";
import { useAction } from "./useAction.js";
import type { FeedbackPost, WidgetViewProps } from "./types.js";
import { useT } from "./i18n/useT.js";

export function FeedbackRow({
  post,
  onOpen,
  onVote,
  offline,
}: {
  post: FeedbackPost;
  onOpen: (id: string) => void;
  onVote?: WidgetViewProps["onVoteFeedback"];
  offline?: boolean;
}) {
  const t = useT();
  const action = useAction();
  const voteState = action.forKey(post.id);
  const status = post.status ?? "open";
  const voteLabel = post.voted
    ? `${t("Voted")} · ${post.votes ?? 0}`
    : t("{count} votes", { count: post.votes ?? 0 });

  return (
    <div className="qb-feedback-item">
      <button
        type="button"
        className="qb-feedback-row"
        onClick={() => onOpen(post.id)}
      >
        <Avatar name={post.author} avatarUrl={post.avatarUrl} />
        <span className="qb-feedback-copy">
          <strong>{post.title}</strong>
          <span>{post.body}</span>
          <small>
            <span
              className="qb-status-dot"
              data-status={status}
              title={t(feedbackStatusLabels[status])}
              aria-hidden="true"
            />
            <span className="qb-sr-only">
              {t(feedbackStatusLabels[status])},{" "}
            </span>
            <span className="qb-feedback-author">{post.author}</span>
            {post.following && ` · ${t("Following")}`}
          </small>
        </span>
      </button>
      {post.votes !== undefined &&
        (onVote ? (
          <button
            type="button"
            className="qb-votes qb-votes-button"
            aria-pressed={!!post.voted}
            aria-label={voteLabel}
            disabled={offline || voteState.pending}
            onClick={() =>
              void action.run(() => onVote(post.id, !post.voted), post.id)
            }
          >
            <Icon name="up" />
            {post.votes}
          </button>
        ) : (
          <span className="qb-votes">
            <Icon name="up" />
            <span aria-hidden="true">{post.votes}</span>
            <span className="qb-sr-only">
              {t("{count} votes", { count: post.votes })}
            </span>
          </span>
        ))}
      {voteState.error && (
        <p role="alert" className="qb-form-error qb-row-error">
          {voteState.error}
        </p>
      )}
    </div>
  );
}
