// Shows: the REST API opens a support ticket with an API key.
// Code: apps/docs/openapi.json
import { Terminal } from "lucide-react";
import { vignette } from "@/lib/vignettes";

export function ApiRequest() {
  return (
    <div className="mx-auto max-w-lg overflow-hidden rounded-xl bg-graphite-900 shadow-raised ring-1 ring-foreground/10 dark:bg-black/50">
      <p className="flex items-center gap-2 border-b border-paper-50/10 px-4 py-2.5 font-mono text-[12px] text-paper-50/60">
        <Terminal className="size-3.5" aria-hidden="true" />
        POST /quills/{"{workspaceId}"}/tickets
      </p>
      <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-relaxed text-paper-50/90">
        <code>{vignette.api.join("\n")}</code>
      </pre>
    </div>
  );
}
