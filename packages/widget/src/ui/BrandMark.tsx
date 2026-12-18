import { useEffect, useState } from "react";
import { Icon } from "./Icon.js";
import { safeMediaUrl } from "./media.js";

export function BrandMark({ logoUrl }: { logoUrl?: string }) {
  const url = safeMediaUrl(logoUrl);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  return (
    <span className="qb-brand-mark">
      {url && !failed ? (
        <img
          src={url}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <Icon name="messages" />
      )}
    </span>
  );
}
