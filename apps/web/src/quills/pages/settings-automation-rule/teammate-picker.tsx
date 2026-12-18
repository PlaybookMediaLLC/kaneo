import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useListPrincipals } from "../../hooks/team/use-list-principals";
import { useTeamRuntime } from "../../team/runtime";
import { CommandPalette } from "../../ui/inbox/command-palette";
import { Button, useDebouncedValue } from "../../ui/upstream";
import type { NamedOption } from "../settings-conversations-macros/macro-action-row";

export interface TeammatePickerProps {
  value: string;
  items: readonly NamedOption[];
  onChange: (principalId: string) => void;
}

/** Use server search when an assignment could be outside the first roster page. */
export function TeammatePicker({
  value,
  items,
  onChange,
}: TeammatePickerProps) {
  const { t } = useTranslation("quills");
  const { workspaceId, viewer } = useTeamRuntime();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<NamedOption>();
  const search = useDebouncedValue(query.trim(), 250);
  const list = useListPrincipals(
    {
      param: { workspaceId: open && search ? workspaceId : "" },
      query: { search, limit: "100" },
    },
    viewer,
  );
  const matches = search
    ? (list.data?.items ?? []).map((p) => ({ id: p.id, label: p.name ?? p.id }))
    : items;
  const current = [picked, ...items].find((item) => item?.id === value);
  const waiting = search !== query.trim() || Boolean(search && list.isPending);
  const label = t("support-ops.macros.actionFields.teammate");
  return (
    <div className="grid gap-1.5">
      <span className="text-xs font-medium">{label}</span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label={label}
        onClick={() => setOpen(true)}
      >
        {current?.label ??
          (value
            ? t("automation.teammate")
            : t("support-ops.common.selectPlaceholder"))}
      </Button>
      {open && (
        <CommandPalette
          open
          onOpenChange={setOpen}
          label={label}
          placeholder={t("automation.searchTeam")}
          query={query}
          onQueryChange={(text) => setQuery(text.slice(0, 200))}
          items={waiting || list.error ? [] : matches}
          getKey={(item) => item.id}
          renderItem={(item) => item.label}
          loading={waiting}
          problem={list.error}
          onRetry={() => void list.refetch()}
          onSelect={(item) => {
            setPicked(item);
            onChange(item.id);
            setOpen(false);
            setQuery("");
          }}
        />
      )}
    </div>
  );
}
