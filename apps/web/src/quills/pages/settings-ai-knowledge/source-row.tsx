import { FileText, Globe, MessagesSquare } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, Switch } from "../../ui/upstream";
import type { Source, Snippet } from "./source.type";
import type { useSourceActions } from "./use-source-actions";

const icons = { web: Globe, file: FileText, snippet: MessagesSquare };
const status = {
  ready: "ai-knowledge.ready",
  pending: "ai-knowledge.pending",
  failed: "ai-knowledge.failed",
};
const audience = {
  team: "ai-knowledge.team",
  internal: "ai-knowledge.internal",
  public: "ai-knowledge.public",
};

export function SourceRow({
  source,
  actions,
  edit,
  remove,
}: {
  source: Source;
  actions: ReturnType<typeof useSourceActions>;
  edit: (item: Snippet) => void;
  remove: () => void;
}) {
  const { t, i18n } = useTranslation("quills");
  const Icon = icons[source.kind];
  const date = (value: string) => new Date(value).toLocaleString(i18n.language);
  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
      <Icon
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <div className="min-w-36 flex-1 break-words">
        <p className="font-medium">{source.data.title}</p>
        <div className="text-xs text-muted-foreground">
          {source.kind === "web" && (
            <>
              <p className="break-all">{source.data.url}</p>
              <span>{t(status[source.data.status])}</span>
              {source.data.status === "ready" && (
                <span> · {date(source.data.fetchedAt)}</span>
              )}
            </>
          )}
          {source.kind === "file" && (
            <p>
              {t("ai-knowledge.stored", { count: source.data.characters })} ·{" "}
              {date(source.data.createdAt)}
            </p>
          )}
          {source.kind === "snippet" && (
            <p>
              {t(audience[source.data.audience])} ·{" "}
              {date(source.data.updatedAt)}
            </p>
          )}
        </div>
      </div>
      {source.kind !== "file" && (
        <Switch
          checked={source.data.enabled}
          disabled={actions.pending}
          aria-label={source.data.title}
          onCheckedChange={(value) => actions.toggle(source, value)}
        />
      )}
      {source.kind === "web" && (
        <Button
          disabled={actions.pending || source.data.status === "pending"}
          variant="ghost"
          size="sm"
          onClick={() => actions.refresh(source.data.id)}
        >
          {t("ai-knowledge.refresh")}
        </Button>
      )}
      {source.kind === "snippet" && (
        <Button
          disabled={actions.pending}
          variant="ghost"
          size="sm"
          onClick={() => edit(source.data)}
        >
          {t("ai-knowledge.edit")}
        </Button>
      )}
      <Button
        variant="ghost"
        size="sm"
        disabled={actions.pending}
        onClick={remove}
      >
        {t("ai-knowledge.remove")}
      </Button>
    </div>
  );
}
