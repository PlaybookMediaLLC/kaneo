import { WebhookBoardFilter } from "./webhook-board-filter";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { CreateWebhookRequest } from "../../../api/team/create-webhook";
import { useGetWebhook } from "../../../hooks/team/use-get-webhook";
import { useListBoards } from "../../../hooks/team/use-list-boards";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import {
  Button,
  Input,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetPanel,
  SheetFooter,
} from "../../../ui/upstream";
import type { useWebhookManagement } from "./use-webhook-management";

type State = ReturnType<typeof useWebhookManagement>;
type EventName = CreateWebhookRequest["json"]["events"][number];
function useEditor(state: State, available: EventName[]) {
  const { t } = useTranslation("quills");
  const [problem, setProblem] = useState("");
  const groups: Record<string, EventName[]> = {};
  for (const type of available) (groups[type.split(".")[0]!] ??= []).push(type);
  async function submit(form: FormData) {
    const selected = new Set(form.getAll("event"));
    const events = available.filter((type) => selected.has(type));
    const boardIds = form.getAll("board").map(String);
    if (!events.length || events.length > 50 || boardIds.length > 50)
      return setProblem(t("hooks.limits"));
    try {
      await state.save({
        url: String(form.get("url")).trim(),
        events,
        boardIds,
      });
    } catch {
      setProblem(t("hooks.refused"));
    }
  }
  return { groups, submit, problem };
}

export function WebhookEditor({
  state,
  webhookId,
  available,
}: {
  state: State;
  webhookId: string;
  available: EventName[];
}) {
  const { t } = useTranslation("quills");
  const { viewer, workspaceId } = useTeamRuntime();
  const existing = webhookId !== "new";
  const load = useGetWebhook(
    { param: { workspaceId: existing ? workspaceId : "", webhookId } },
    viewer,
  );
  const hook = load.data?.webhook;
  const boards = useListBoards(
    {
      param: { workspaceId },
      query: { counts: "false", limit: "100", offset: "0" },
    },
    viewer,
  );
  const editor = useEditor(state, available);
  return (
    <Sheet
      open
      onOpenChange={(value) => {
        if (!value && !state.busy) state.edit(null);
      }}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{existing ? t("hooks.edit") : t("hooks.add")}</SheetTitle>
          <SheetDescription>{t("hooks.limits")}</SheetDescription>
        </SheetHeader>
        <TeamStateView
          loading={boards.isPending || (existing && load.isPending)}
          problem={load.error ?? boards.error}
        >
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(event) => {
              event.preventDefault();
              void editor.submit(new FormData(event.currentTarget));
            }}
          >
            <SheetPanel className="grid gap-4 overflow-y-auto text-sm">
              <label>
                {t("hooks.url")}
                <Input
                  required
                  name="url"
                  type="url"
                  maxLength={2048}
                  defaultValue={hook?.url}
                />
              </label>
              <WebhookBoardFilter
                boards={boards.data?.items ?? []}
                ids={hook?.boardIds ?? []}
              />
              <fieldset>
                <legend className="font-medium">{t("hooks.events")}</legend>
                {Object.entries(editor.groups).map(([name, types]) => (
                  <details key={name} className="border-b py-1.5">
                    <summary className="cursor-pointer capitalize">
                      {name.replaceAll("_", " ")}
                    </summary>
                    {types?.map((type) => (
                      <label
                        className="flex items-center gap-2 py-1"
                        key={type}
                      >
                        <input
                          type="checkbox"
                          name="event"
                          defaultChecked={hook?.events.includes(type)}
                          value={type}
                        />
                        {type}
                      </label>
                    ))}
                  </details>
                ))}
              </fieldset>
            </SheetPanel>
            <SheetFooter>
              {editor.problem && (
                <p role="alert" className="text-sm text-destructive">
                  {editor.problem}
                </p>
              )}
              <Button loading={state.busy} type="submit">
                {t("hooks.save")}
              </Button>
            </SheetFooter>
          </form>
        </TeamStateView>
      </SheetContent>
    </Sheet>
  );
}
