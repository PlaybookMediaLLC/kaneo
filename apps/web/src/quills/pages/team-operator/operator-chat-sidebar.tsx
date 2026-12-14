import { MessageSquarePlus, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { OperatorThreadItem } from "../../api/team/operator";
import { Badge, Button, cn } from "../../ui/upstream";
import { formatTimestamp } from "./operator-types";

const STARTER_KEYS = [
  "operator.chat.starters.spikes",
  "operator.chat.starters.qa",
  "operator.chat.starters.knowledge",
] as const;

export interface OperatorChatSidebarProps {
  threads: readonly OperatorThreadItem[];
  selectedThreadId: string | null;
  sending: boolean;
  onSelectThread: (threadId: string) => void;
  onNewThread: () => void;
  onPickStarter: (prompt: string) => void;
}

export function OperatorChatSidebar({
  threads,
  selectedThreadId,
  sending,
  onSelectThread,
  onNewThread,
  onPickStarter,
}: OperatorChatSidebarProps) {
  const { t } = useTranslation("quills");

  return (
    <aside className="flex flex-col gap-4 rounded-xl border border-border bg-card p-3">
      <Button
        type="button"
        size="sm"
        className="w-full justify-start"
        disabled={sending}
        onClick={onNewThread}
      >
        <MessageSquarePlus className="size-4" aria-hidden="true" />
        {t("operator.chat.newThread")}
      </Button>

      <div className="space-y-1.5">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {t("operator.chat.starterTitle")}
        </p>
        <div className="flex flex-col gap-1">
          {STARTER_KEYS.map((key) => {
            const prompt = t(key);
            return (
              <button
                key={key}
                type="button"
                disabled={sending}
                onClick={() => onPickStarter(prompt)}
                className="flex items-start gap-1.5 rounded-md border border-border bg-muted/20 px-2.5 py-2 text-left text-xs text-foreground transition-colors hover:bg-accent disabled:opacity-50"
              >
                <Sparkles
                  className="mt-0.5 size-3 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>{prompt}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-1.5">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {t("operator.chat.threadsTitle")}
        </p>
        {threads.length === 0 ? (
          <p className="px-1 text-xs text-muted-foreground">
            {t("operator.chat.threadsEmpty")}
          </p>
        ) : (
          <ul className="max-h-72 space-y-1 overflow-y-auto pr-0.5">
            {threads.map((thread) => {
              const active = thread.id === selectedThreadId;
              return (
                <li key={thread.id}>
                  <button
                    type="button"
                    aria-current={active ? "true" : undefined}
                    onClick={() => onSelectThread(thread.id)}
                    className={cn(
                      "flex w-full flex-col gap-1 rounded-md px-2.5 py-2 text-left text-xs transition-colors",
                      active
                        ? "bg-accent font-medium text-accent-foreground"
                        : "text-foreground hover:bg-muted/60",
                    )}
                  >
                    <span className="line-clamp-1">{thread.title}</span>
                    <span className="flex items-center justify-between gap-1.5 text-[11px] text-muted-foreground">
                      <Badge
                        variant="outline"
                        className="px-1.5 py-0 text-[10px]"
                      >
                        {t(`operator.chat.sources.${thread.source}`)}
                      </Badge>
                      <span>{formatTimestamp(thread.lastMessageAt)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
