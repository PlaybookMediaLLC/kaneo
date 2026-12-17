import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CommandPalette } from "../../ui/inbox/command-palette";
import { SnoozePicker } from "../../ui/inbox/snooze-picker";
import { ConfirmDialog, useDebouncedValue } from "../../ui/upstream";
import { useBulkOptions, type BulkOptionsProps } from "./bulk-options";

export function BulkDialog(
  props: BulkOptionsProps & { count: number; dismiss: () => void },
) {
  const { t } = useTranslation("quills");
  const [query, setQuery] = useState("");
  const { options, source } = useBulkOptions(
    props,
    useDebouncedValue(query, 200),
  );
  const close = (open: boolean) => {
    if (!open) props.dismiss();
  };
  if (props.menu === "snooze")
    return (
      <SnoozePicker
        disabled={false}
        onClose={props.dismiss}
        onSelect={(until) => props.run({ type: "snooze", until })}
      />
    );
  if (props.menu === "delete")
    return (
      <ConfirmDialog
        destructive
        open
        onOpenChange={close}
        title={t("team-conversations.bulk.delete")}
        description={t("team-conversations.bulk.confirm", {
          count: props.count,
        })}
        confirmLabel={t("team-conversations.bulk.delete")}
        onConfirm={() => props.run({ type: "delete" })}
      />
    );
  return (
    <CommandPalette
      open
      label={t("team-conversations.bulk.actions")}
      onOpenChange={close}
      placeholder={t("team-conversations.bulk.find")}
      query={query}
      onQueryChange={setQuery}
      chip={t("team-conversations.bulk.selected", { count: props.count })}
      items={options.filter((option) =>
        option.label.toLowerCase().includes(query.trim().toLowerCase()),
      )}
      getKey={(item) => item.id}
      renderItem={(item) => item.label}
      onSelect={(item) => item.run()}
      loading={source?.isLoading}
      problem={source?.error}
      onRetry={() => void source?.refetch()}
      emptyLabel={t("inbox.noResults")}
    />
  );
}
