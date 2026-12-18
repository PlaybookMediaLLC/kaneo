import { useTranslation } from "react-i18next";
import { Controller } from "react-hook-form";
import type { PortalProblem } from "../../core/types";
import { FormSelect } from "../../ui/form-select";
import { PortalForm } from "../../ui/portal-form";
import { Checkbox, Field, FieldLabel, Input, Label } from "../../ui/upstream";
import {
  priorities,
  priorityKeys,
  type SavedView,
  type Teammate,
} from "./conversation-list";
import { currentFilters, filterSchema, updatedFilters } from "./saved-filters";

export function SavedFilterForm({
  view,
  people,
  save,
}: {
  view: SavedView;
  people: readonly Teammate[];
  save: (
    body: ReturnType<typeof updatedFilters>,
  ) => Promise<PortalProblem | void>;
}) {
  const { t } = useTranslation("quills");
  const flags = [
    ["waiting", t("team-conversations.saved.waiting")],
    ["unread", t("team-conversations.saved.unread")],
    ["archived", t("team-conversations.saved.archived")],
  ] as const;
  const initial = currentFilters(view);
  const { statuses, levels, sorts, who } = useFilterOptions(
    people,
    initial.assignee,
  );
  return (
    <PortalForm
      schema={filterSchema}
      defaultValues={initial}
      submitKey="team-conversations.saveView.submit"
      onSubmit={(values) => save(updatedFilters(view, values))}
    >
      {(form) => (
        <>
          <div className="grid grid-cols-2 gap-3">
            <FormSelect
              control={form.control}
              name="status"
              label={t("team-conversations.saved.status")}
              options={statuses}
            />
            <FormSelect
              control={form.control}
              name="priority"
              label={t("team-conversations.saved.priority")}
              options={levels}
            />
            <FormSelect
              control={form.control}
              name="assignee"
              label={t("team-conversations.saved.assignee")}
              options={who}
            />
            <FormSelect
              control={form.control}
              name="sort"
              label={t("team-conversations.saved.sort")}
              options={sorts}
            />
          </div>
          <Field>
            <FieldLabel htmlFor="view-source">
              {t("team-conversations.saved.source")}
            </FieldLabel>
            <Input
              id="view-source"
              maxLength={32}
              {...form.register("source")}
            />
          </Field>
          {flags.map(([name, label]) => (
            <Controller
              key={name}
              control={form.control}
              name={name}
              render={({ field }) => (
                <Label>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                  {label}
                </Label>
              )}
            />
          ))}
        </>
      )}
    </PortalForm>
  );
}

function useFilterOptions(people: readonly Teammate[], assignee: string) {
  const { t } = useTranslation("quills");
  const any = {
    value: "any",
    label: t("team-conversations.saved.any"),
  } as const;
  const who = [
    any,
    { value: "me", label: t("team-conversations.views.mine") },
    { value: "unassigned", label: t("team-conversations.unassigned") },
    ...people.map((p) => ({
      value: p.id,
      label: p.name ?? t("team-conversations.unknown"),
    })),
  ];
  if (!who.some((p) => p.value === assignee))
    who.push({
      value: assignee,
      label: t("team-conversations.saved.current"),
    });
  const statuses = [
    any,
    { value: "open", label: t("team-conversations.views.open") },
    {
      value: "snoozed",
      label: t("team-conversations.saved.snoozed"),
    },
    {
      value: "closed",
      label: t("team-conversations.status.closed"),
    },
  ] as const;
  const levels = [
    any,
    ...priorities.map((value) => ({
      value,
      label: t(priorityKeys[value]),
    })),
  ] as const;
  const sorts = sortsByLabel.map(([value, key]) => ({ value, label: t(key) }));
  return { statuses, levels, sorts, who };
}

const sortsByLabel = [
  ["recent", "team-conversations.saved.recent"],
  ["oldest", "team-conversations.saved.oldest"],
  ["created", "team-conversations.saved.created"],
  ["waiting", "team-conversations.saved.longest"],
  ["priority", "team-conversations.saved.priority"],
] as const;
