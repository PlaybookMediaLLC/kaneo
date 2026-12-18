import { useEffect, useState } from "react";
import { Avatar } from "./Avatar.js";
import { Icon } from "./Icon.js";
import { RichContent } from "./RichContent.js";
import { UpdateActions } from "./UpdateActions.js";
import { UpdateSubscribeBar } from "./UpdateSubscribeBar.js";
import { safeMediaUrl } from "./media.js";
import type {
  ContactEmail,
  FeedbackPost,
  UpdateEntry,
  UpdateLinkedPost,
  WidgetViewProps,
} from "./types.js";
import { useLocale, useT } from "./i18n/useT.js";
import { updateDate } from "./message-time.js";

function VoterAvatars({
  voters,
}: {
  voters: ReadonlyArray<{ name: string; avatarUrl?: string }>;
}) {
  const seen = new Map<string, number>();
  return (
    <span className="qb-avatar-stack">
      {voters.slice(0, 3).map((person) => {
        const base = `${person.name}:${person.avatarUrl ?? ""}`;
        const count = (seen.get(base) ?? 0) + 1;
        seen.set(base, count);
        return <Avatar key={`${base}#${count}`} {...person} />;
      })}
    </span>
  );
}

function resolveLinkedPosts(
  entry: UpdateEntry,
  posts: readonly FeedbackPost[],
): UpdateLinkedPost[] {
  const byId = new Map(posts.map((post) => [post.id, post]));
  if (entry.linkedPosts?.length) {
    return entry.linkedPosts.map((linked) => {
      const full = byId.get(linked.id);
      return {
        id: linked.id,
        title: linked.title,
        stage: linked.stage ?? full?.status,
        voters: linked.voters?.length ? linked.voters : full?.voters,
      };
    });
  }
  return (entry.relatedPostIds ?? []).flatMap((id) => {
    const post = byId.get(id);
    return post
      ? [
          {
            id: post.id,
            title: post.title,
            stage: post.status,
            voters: post.voters,
          },
        ]
      : [];
  });
}

function LinkedRequestsSection({
  related,
  requesterCount,
  onOpenPost,
}: {
  related: readonly UpdateLinkedPost[];
  requesterCount?: number;
  onOpenPost: (id: string) => void;
}) {
  const t = useT();
  if (!related.length) return null;
  return (
    <section className="qb-linked-requests">
      <h2>{t("From the board")}</h2>
      {requesterCount !== undefined && requesterCount > 0 && (
        <p>
          {requesterCount === 1
            ? "1 person asked for this"
            : `${requesterCount} people asked for this`}
        </p>
      )}
      {related.map((post) => (
        <button
          className="qb-linked-request"
          type="button"
          key={post.id}
          onClick={() => onOpenPost(post.id)}
        >
          <span className="qb-linked-title">{post.title}</span>
          <span className="qb-linked-meta">
            {!!post.voters?.length && <VoterAvatars voters={post.voters} />}
            {post.stage === "shipped" && (
              <span
                className="qb-shipped-badge"
                role="img"
                aria-label={t("Shipped")}
              >
                <Icon name="check" />
              </span>
            )}
          </span>
        </button>
      ))}
    </section>
  );
}

export function UpdateDetail({
  entry,
  posts,
  onOpenPost,
  onReact,
  onShare,
  subscribed,
  onSubscribe,
  contactEmail,
  onRequestContactEmail,
  onConfirmContactEmail,
  onHeroError,
  offline = false,
}: {
  entry: UpdateEntry;
  posts: readonly FeedbackPost[];
  onOpenPost: (id: string) => void;
  onReact?: WidgetViewProps["onReactToUpdate"];
  onShare?: WidgetViewProps["onShareUpdate"];
  subscribed?: boolean;
  onSubscribe?: WidgetViewProps["onSubscribeUpdates"];
  contactEmail?: ContactEmail;
  onRequestContactEmail?: WidgetViewProps["onRequestContactEmail"];
  onConfirmContactEmail?: WidgetViewProps["onConfirmContactEmail"];
  onHeroError?: () => void;
  offline?: boolean;
}) {
  const locale = useLocale();
  const [heroFailed, setHeroFailed] = useState(false);
  useEffect(() => setHeroFailed(false), [entry.featuredImageUrl]);
  const heroUrl =
    !heroFailed && entry.featuredImageUrl
      ? safeMediaUrl(entry.featuredImageUrl)
      : undefined;
  const primaryCategory = entry.categories?.[0];
  const related = resolveLinkedPosts(entry, posts);

  return (
    <article
      className="qb-detail qb-reader qb-update-detail"
      data-has-hero={heroUrl ? "true" : undefined}
    >
      {heroUrl && (
        <div className="qb-update-hero">
          <img
            src={heroUrl}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => {
              setHeroFailed(true);
              onHeroError?.();
            }}
          />
        </div>
      )}
      <div className="qb-update-meta">
        {primaryCategory && (
          <span className="qb-update-pill qb-update-pill-subtle">
            <i
              className="qb-update-pill-dot"
              style={{ backgroundColor: primaryCategory.color }}
            />
            {primaryCategory.name}
          </span>
        )}
        <span className="qb-date">{updateDate(entry, locale)}</span>
      </div>
      <h1>{entry.title}</h1>
      <RichContent body={entry.body} blocks={entry.blocks} />
      <div className="qb-byline">
        <Avatar name={entry.author} avatarUrl={entry.avatarUrl} />
        <div>
          <strong>{entry.author}</strong>
          {entry.authorRole && <span>{entry.authorRole}</span>}
        </div>
      </div>
      <UpdateActions entry={entry} onReact={onReact} onShare={onShare} />
      <UpdateSubscribeBar
        subscribed={subscribed}
        onSubscribe={onSubscribe}
        contactEmail={contactEmail}
        onRequestContactEmail={onRequestContactEmail}
        onConfirmContactEmail={onConfirmContactEmail}
        offline={offline}
      />
      <LinkedRequestsSection
        related={related}
        requesterCount={entry.requesterCount}
        onOpenPost={onOpenPost}
      />
    </article>
  );
}
