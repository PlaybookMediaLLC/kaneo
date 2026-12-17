import type { UpdateAssistantSettingsRequest } from "../../../api/team/update-assistant-settings";
import type { GetAssistantSettingsResponse } from "../../../api/team/get-assistant-settings";
import { SettingSwitchRow } from "../../../ui/setting-switch-row";
import { problemOf } from "../../../core/problem-of";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { useListTeams } from "../../../hooks/team/use-list-teams";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { FormSelect } from "../../../ui/form-select";
import { PortalForm } from "../../../ui/portal-form";
import { Field, FieldError, FieldLabel, Input } from "../../../ui/upstream";

const schema = z.object({
  agentSchedule: z.enum(["always", "outside_office_hours"]),
  agentMaxTurns: z.number().int().min(1).max(50),
  agentHandoffTeamId: z.string().nullable(),
});
export type Patch = Omit<UpdateAssistantSettingsRequest["json"], "revision">;
export interface WidgetRoutingProps {
  agent: GetAssistantSettingsResponse["agent"];
  disabled: boolean;
  save: (patch: Patch) => Promise<void>;
}

function useHandoffTeams(open: boolean, selected: string | null) {
  const { workspaceId, viewer, permissions } = useTeamRuntime();
  const { t } = useTranslation("quills");
  const teams = useListTeams(
    {
      param: {
        workspaceId: open && permissions.manageSettings ? workspaceId : "",
      },
    },
    viewer,
  );
  const teamOptions = handoffOptions(
    teams.data?.teams ?? [],
    selected,
    t("settings-conversations.ai.automatic"),
    t("settings-conversations.ai.missingTeam"),
  );
  return { teams, teamOptions, permissions };
}

function handoffOptions(
  teams: readonly { id: string; name: string }[],
  selected: string | null,
  automatic: string,
  missing: string,
) {
  const options = teams.map(({ id, name }) => ({ value: id, label: name }));
  if (selected && !teams.some((team) => team.id === selected))
    options.unshift({ value: selected, label: missing });
  return [{ value: null, label: automatic }, ...options];
}

function routingValues(agent: WidgetRoutingProps["agent"]) {
  return {
    agentSchedule: agent.schedule,
    agentMaxTurns: agent.maxTurns,
    agentHandoffTeamId: agent.handoffTeamId,
  };
}

export function WidgetRouting(props: WidgetRoutingProps) {
  const { agent, disabled, save } = props;
  const values = routingValues(agent);
  const { t } = useTranslation("quills");
  const id = useId();
  const [open, setOpen] = useState(false);
  const { teams, teamOptions, permissions } = useHandoffTeams(
    open,
    agent.handoffTeamId,
  );
  return (
    <>
      <SettingSwitchRow
        title={t("settings-conversations.ai.answerCustomers")}
        description={t("settings-conversations.ai.answerCustomersText")}
        checked={agent.enabled}
        disabled={disabled}
        onCheckedChange={(agentEnabled) => save({ agentEnabled })}
      />
      <SettingSwitchRow
        title={t("settings-conversations.ai.widgetChannel")}
        description={t("settings-conversations.ai.widgetChannelText")}
        checked={agent.channels.includes("widget")}
        disabled={disabled}
        onCheckedChange={(enabled) =>
          save({ agentChannels: enabled ? ["widget"] : [] })
        }
      />

      {permissions.manageSettings && (
        <details
          className="px-4 py-3.5"
          onToggle={(event) => {
            if (event.currentTarget.open) setOpen(true);
          }}
        >
          <summary className="cursor-pointer text-sm font-medium">
            {t("settings-conversations.ai.routing")}
          </summary>
          {open && (
            <TeamStateView
              loading={teams.isPending}
              problem={teams.error}
              onRetry={() => void teams.refetch()}
            >
              <PortalForm
                schema={schema}
                values={values}
                defaultValues={values}
                onSubmit={(patch) => problemOf(save(patch))}
                className="mt-4 max-w-none gap-4 [&_button[type=submit]]:self-end"
                submitKey="settings-conversations.ai.saveRouting"
              >
                {(form) => (
                  <>
                    <FormSelect
                      control={form.control}
                      name="agentSchedule"
                      label={t("settings-conversations.ai.schedule")}
                      options={[
                        {
                          value: "always",
                          label: t("settings-conversations.ai.always"),
                        },
                        {
                          value: "outside_office_hours",
                          label: t("settings-conversations.ai.outside"),
                        },
                      ]}
                    />
                    {form.watch("agentSchedule") === "outside_office_hours" && (
                      <p className="text-xs text-muted-foreground">
                        {t("settings-conversations.ai.outsideHelp")}
                      </p>
                    )}
                    <Field invalid={!!form.formState.errors.agentMaxTurns}>
                      <FieldLabel htmlFor={id}>
                        {t("settings-conversations.ai.limit")}
                      </FieldLabel>
                      <Input
                        id={id}
                        type="number"
                        min={1}
                        max={50}
                        aria-describedby={`${id}-hint`}
                        {...form.register("agentMaxTurns", {
                          valueAsNumber: true,
                        })}
                      />
                      <p
                        id={`${id}-hint`}
                        className="text-xs text-muted-foreground"
                      >
                        {t("settings-conversations.ai.limitHelp")}
                      </p>
                      {form.formState.errors.agentMaxTurns && (
                        <FieldError>
                          {t("settings-conversations.ai.limitHelp")}
                        </FieldError>
                      )}
                    </Field>
                    <FormSelect
                      control={form.control}
                      name="agentHandoffTeamId"
                      label={t("settings-conversations.ai.team")}
                      options={teamOptions}
                    />
                  </>
                )}
              </PortalForm>
            </TeamStateView>
          )}
        </details>
      )}
    </>
  );
}
