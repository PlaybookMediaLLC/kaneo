import { useEffect, useState } from "react";
import { Avatar } from "./Avatar.js";
import { Icon } from "./Icon.js";
import { safeMediaUrl } from "./media.js";
import type { UpdateEntry } from "./types.js";
import { useLocale, useT } from "./i18n/useT.js";
import { updateShortDate } from "./message-time.js";

function UpdateBadge({ text, color }: { text: string | null; color?: string }) {
  if (!text) return null;
  return (
    <span className="qb-update-pill">
      <i
        className="qb-update-pill-dot"
        style={color ? { backgroundColor: color } : undefined}
      />
      {text}
    </span>
  );
}

export function UpdateCard({
  entry,
  onOpen,
}: {
  entry: UpdateEntry;
  onOpen?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [coverFailed, setCoverFailed] = useState(false);
  useEffect(() => setCoverFailed(false), [entry.featuredImageUrl]);
  const coverUrl = coverFailed
    ? undefined
    : safeMediaUrl(entry.featuredImageUrl);
  const primaryCategory = entry.categories?.[0];
  const badgeText = primaryCategory?.name ?? (entry.unread ? t("New") : null);
  const coverAttr = coverUrl ? "true" : undefined;

  const footer = (
    <span className="qb-update-foot">
      <span className="qb-author">
        <Avatar name={entry.author} avatarUrl={entry.avatarUrl} />
        <span>
          {entry.author}
          <small>{entry.authorRole ?? t("Team")}</small>
        </span>
      </span>
      {onOpen && <Icon name="chevron" />}
    </span>
  );

  const content = (
    <>
      <span className="qb-update-visual" data-cover={coverAttr}>
        {coverUrl && (
          <img
            className="qb-update-cover-img"
            src={coverUrl}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setCoverFailed(true)}
          />
        )}
        <span className="qb-update-scrim">
          <UpdateBadge text={badgeText} color={primaryCategory?.color} />
          <span className="qb-date">{updateShortDate(entry, locale)}</span>
          <span className="qb-update-title">{entry.title}</span>
          <span className="qb-update-excerpt">{entry.body}</span>
          {coverUrl && footer}
        </span>
      </span>
      {!coverUrl && footer}
    </>
  );

  return onOpen ? (
    <button
      type="button"
      className="qb-update-card"
      data-has-cover={coverAttr}
      onClick={onOpen}
    >
      {content}
    </button>
  ) : (
    <article
      className="qb-update-card qb-update-full"
      data-has-cover={coverAttr}
    >
      {content}
    </article>
  );
}
