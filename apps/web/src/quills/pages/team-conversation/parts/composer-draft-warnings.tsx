import { AlertCircle } from "lucide-react";
import type { DraftWarning } from "../use-composer-draft-warnings";

export interface ComposerDraftWarningsProps {
  warnings: readonly DraftWarning[];
}

export function ComposerDraftWarnings({
  warnings,
}: ComposerDraftWarningsProps) {
  if (warnings.length === 0) return null;
  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-2.5 py-1.5 text-xs text-warning-foreground"
    >
      <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      <div className="space-y-0.5">
        {warnings.map((w) => (
          <p key={w.kind}>{w.message}</p>
        ))}
      </div>
    </div>
  );
}
