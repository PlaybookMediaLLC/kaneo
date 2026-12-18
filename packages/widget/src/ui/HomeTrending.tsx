import { Avatar } from "./Avatar.js";
import { Icon } from "./Icon.js";
import { feedbackStatusLabels } from "./feedback.js";
import { useAction } from "./useAction.js";
import type { FeedbackPost, WidgetViewProps } from "./types.js";
import { useT } from "./i18n/useT.js";

export function HomeTrending({
  posts,
  onOpen,
  onSeeAll,
  onVote,
  offline,
}: {
  posts: readonly FeedbackPost[];
  onOpen: (id: string) => void;
  onSeeAll: () => void;
  onVote?: WidgetViewProps["onVoteFeedback"];
  offline?: boolean;
}) {
  const t = useT();
  const action = useAction();
  const top = [...posts]
    .sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0))
    .slice(0, 3);
  if (!top.length) return null;

  return (
    <section className="qb-trending">
      <div className="qb-section-label">
        <span>
          <Icon name="flame" />
          {t("Trending")}
        </span>
        <button type="button" onClick={onSeeAll}>
          {t("See all")} <Icon name="chevron" />
        </button>
      </div>
      <div className="qb-trending-list">
        {top.map((post) => {
          const status = post.status ?? "open";
          const pending = action.forKey(post.id).pending;
          return (
            <div className="qb-trending-row" key={post.id}>
              <button
                type="button"
                className="qb-trending-main"
                onClick={() => onOpen(post.id)}
              >
                <Avatar name={post.author} avatarUrl={post.avatarUrl} />
                <span className="qb-trending-copy">
                  <strong>{post.title}</strong>
                  <small>
                    <span
                      className="qb-status-dot"
                      data-status={status}
                      aria-hidden="true"
                    />
                    {t(feedbackStatusLabels[status])}
                  </small>
                </span>
              </button>
              {post.votes !== undefined &&
                (onVote ? (
                  <button
                    type="button"
                    className="qb-votes qb-votes-button"
                    aria-pressed={!!post.voted}
                    aria-label={
                      post.voted
                        ? `${t("Voted")} · ${post.votes}`
                        : t("{count} votes", { count: post.votes })
                    }
                    disabled={offline || pending}
                    onClick={() =>
                      void action.run(
                        () => onVote(post.id, !post.voted),
                        post.id,
                      )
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
            </div>
          );
        })}
      </div>
      {action.error && (
        <p role="alert" className="qb-form-error">
          {action.error}
        </p>
      )}
    </section>
  );
}
