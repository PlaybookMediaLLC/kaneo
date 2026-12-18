export interface AssistantSourcesProps {
  sources: readonly { title: string; url: string }[];
}

export function AssistantSources({ sources }: AssistantSourcesProps) {
  return (
    <ul className="mt-1 space-y-1 break-words">
      {sources.map(({ title, url }) => (
        <li key={`${title}-${url}`}>
          {/^https?:\/\//i.test(url) ? (
            <a
              className="underline underline-offset-2"
              href={url}
              rel="noopener noreferrer"
              target="_blank"
            >
              {title || url}
            </a>
          ) : (
            title
          )}
        </li>
      ))}
    </ul>
  );
}
