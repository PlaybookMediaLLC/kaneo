"use client";

import { Check, Link2, Mail } from "lucide-react";
import { type ReactNode, useState } from "react";

const button =
  "grid size-9 cursor-pointer place-items-center rounded-full text-muted-foreground ring-1 ring-foreground/10 transition-colors hover:text-foreground hover:ring-foreground/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-4"
      fill="currentColor"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

// Share links under an article's headline, as on Apple Newsroom. Each opens the service's own
// share page with this page's address; nothing is sent until the reader chooses one.
export function ShareRow({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  return (
    <ul className="flex items-center gap-2" aria-label="Share">
      <li>
        <a
          className={button}
          href={`https://x.com/intent/post?url=${u}&text=${t}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on X"
        >
          <Glyph>
            <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78L17.75 3Zm-1.08 16.2h1.7L7.4 4.7H5.57l11.1 14.5Z" />
          </Glyph>
        </a>
      </li>
      <li>
        <a
          className={button}
          href={`https://www.linkedin.com/sharing/share-offsite/?url=${u}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on LinkedIn"
        >
          <Glyph>
            <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4V21H3V9.75Zm6.5 0h3.83v1.54h.06c.53-1 1.84-2.05 3.79-2.05 4.05 0 4.8 2.67 4.8 6.13V21h-4v-4.98c0-1.19-.02-2.72-1.66-2.72-1.66 0-1.92 1.3-1.92 2.63V21h-4V9.75Z" />
          </Glyph>
        </a>
      </li>
      <li>
        <a
          className={button}
          href={`mailto:?subject=${t}&body=${u}`}
          aria-label="Share by email"
        >
          <Mail className="size-4" aria-hidden="true" />
        </a>
      </li>
      <li>
        <button
          type="button"
          className={button}
          aria-label={copied ? "Link copied" : "Copy link"}
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? (
            <Check className="size-4" aria-hidden="true" />
          ) : (
            <Link2 className="size-4" aria-hidden="true" />
          )}
        </button>
      </li>
    </ul>
  );
}
