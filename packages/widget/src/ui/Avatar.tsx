import { useEffect, useState } from "react";
import { Icon } from "./Icon.js";
import { safeMediaUrl } from "./media.js";
import type { WidgetPerson } from "./types.js";
import { useT } from "./i18n/useT.js";

function avatarTone(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return String(Math.abs(hash) % 8);
}

export function Avatar({ name, avatarUrl, verified }: WidgetPerson) {
  const t = useT();
  const url = safeMediaUrl(avatarUrl);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  const showImage = Boolean(url && !failed);
  return (
    <span
      className="qb-avatar"
      title={name}
      data-tone={showImage ? undefined : avatarTone(name)}
    >
      {showImage ? (
        <img
          src={url}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <span aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
      )}
      {verified && (
        <span className="qb-verified" aria-label={t("Team member")}>
          <Icon name="check" />
        </span>
      )}
    </span>
  );
}
