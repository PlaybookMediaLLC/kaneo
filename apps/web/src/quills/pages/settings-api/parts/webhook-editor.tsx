import { ChevronRight } from "lucide-react";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import type { CreateWebhookRequest } from "../../../api/team/create-webhook";
import { useGetWebhook } from "../../../hooks/team/use-get-webhook";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { PortalForm } from "../../../ui/portal-form";
import {
  Checkbox,
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
  Fieldset,
  FieldsetLegend,
  Input,
  Label,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetPanel,
} from "../../../ui/upstream";
import { WebhookBoardFilter } from "./webhook-board-filter";
import type { useWebhookManagement } from "../use-webhook-management";

type EventName = CreateWebhookRequest["json"]["events"][number];
function toggleEvent(events: EventName[], type: EventName) {
  return events.includes(type)
    ? events.filter((item) => item !== type)
    : [...events, type];
}
function renderEventGroups({
  legend,
  groups,
  selected,
  onToggle,
}: {
  legend: string;
  groups: Record<string, EventName[]>;
  selected: EventName[];
  onToggle: (type: EventName) => void;
}) {
  return (
    <Fieldset className="max-w-none gap-1">
      <FieldsetLegend className="font-medium">{legend}</FieldsetLegend>
      {Object.entries(groups).map(([name, types]) => (
        <Collapsible key={name} className="border-b py-1.5">
          <CollapsibleTrigger className="flex w-full items-center gap-1.5 text-start capitalize data-panel-open:[&_svg]:rotate-90">
            <ChevronRight
              aria-hidden="true"
              className="size-3.5 shrink-0 transition-transform duration-150 motion-reduce:transition-none"
            />
            {name.replaceAll("_", " ")}
          </CollapsibleTrigger>
          <CollapsiblePanel>
            {types.map((type) => (
              <Label
                className="flex items-center gap-2 py-1 font-normal"
                key={type}
              >
                <Checkbox
                  checked={selected.includes(type)}
                  onCheckedChange={() => onToggle(type)}
                />
                {type}
              </Label>
            ))}
          </CollapsiblePanel>
        </Collapsible>
      ))}
    </Fieldset>
  );
}
export interface WebhookEditorProps {
  state: ReturnType<typeof useWebhookManagement>;
  webhookId: string;
  available: EventName[];
}
export function WebhookEditor({
  state,
  webhookId,
  available,
}: WebhookEditorProps) {
  const { t } = useTranslation("quills");
  const { viewer, workspaceId } = useTeamRuntime();
  const existing = webhookId !== "new";
  const load = useGetWebhook(
    { param: { workspaceId: existing ? workspaceId : "", webhookId } },
    viewer,
  );
  const hook = load.data?.webhook;
  const groups: Record<string, EventName[]> = {};
  for (const type of available) (groups[type.split(".")[0]!] ??= []).push(type);
  const schema = z.object({
    url: z.string().trim().url().max(2048),
    events: z.array(z.enum(available)).min(1).max(50),
    boardIds: z.array(z.string()).max(50),
  });
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open && !state.busy) state.edit(null);
      }}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{existing ? t("hooks.edit") : t("hooks.add")}</SheetTitle>
          <SheetDescription>{t("hooks.limits")}</SheetDescription>
        </SheetHeader>
        <SheetPanel className="overflow-y-auto text-sm">
          <TeamStateView
            loading={existing && load.isPending}
            problem={load.error}
            onRetry={() => void load.refetch()}
          >
            <PortalForm<z.infer<typeof schema>>
              schema={schema}
              defaultValues={{
                url: hook?.url ?? "",
                events: available.filter((type) => hook?.events.includes(type)),
                boardIds: hook?.boardIds ?? [],
              }}
              submitKey="hooks.save"
              onSubmit={state.save}
            >
              {(form) => {
                const selected = form.watch("events");
                const errors = form.formState.errors;
                return (
                  <>
                    <Label className="grid gap-1">
                      {t("hooks.url")}
                      <Input
                        required
                        type="url"
                        maxLength={2048}
                        aria-invalid={!!errors.url}
                        {...form.register("url")}
                      />
                    </Label>
                    {errors.url && <p role="alert">{t("hooks.refused")}</p>}
                    <WebhookBoardFilter
                      ids={form.watch("boardIds")}
                      onChange={(ids) =>
                        form.setValue("boardIds", ids, { shouldDirty: true })
                      }
                    />
                    {renderEventGroups({
                      legend: t("hooks.events"),
                      groups,
                      selected,
                      onToggle: (type) =>
                        form.setValue("events", toggleEvent(selected, type), {
                          shouldDirty: true,
                        }),
                    })}
                    {(errors.events || errors.boardIds) && (
                      <p role="alert">{t("hooks.limits")}</p>
                    )}
                  </>
                );
              }}
            </PortalForm>
          </TeamStateView>
        </SheetPanel>
      </SheetContent>
    </Sheet>
  );
}
