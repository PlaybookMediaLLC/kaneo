import { Code2 } from "lucide-react";

// Capabilities that exist as REST endpoints but have no screen in the app yet.
export function ApiList({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="mt-8 border-t pt-6">
      <p className="text-sm font-medium">
        Through the{" "}
        <a
          href="/api-reference"
          className="text-primary underline underline-offset-4"
        >
          REST API
        </a>
      </p>
      <ul className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li
            key={item}
            className="flex items-start gap-2.5 text-sm text-muted-foreground"
          >
            <Code2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
