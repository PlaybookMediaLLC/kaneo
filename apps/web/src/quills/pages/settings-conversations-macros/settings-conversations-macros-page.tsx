import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useListConversationTags } from "../../hooks/team/use-list-conversation-tags";
import { useListMacros } from "../../hooks/team/use-list-macros";
import { useListPrincipals } from "../../hooks/team/use-list-principals";
import { useListTeams } from "../../hooks/team/use-list-teams";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { PageFrame } from "../../ui/page-frame";
import { Button, SettingsNote, SettingsPage } from "../../ui/upstream";
import type { MacroActionOptions } from "./macro-action-row";
import type { Macro } from "./macro-types";
import { MacroDialogs } from "./parts/macro-dialogs";
import { MacroListSection } from "./parts/macro-list-section";
import { MacroToolbar, type SurfaceFilter } from "./parts/macro-toolbar";
import { useMacroActions } from "./use-macro-actions";

export interface SettingsConversationsMacrosPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

function useMacroActionOptions(workspaceId: string): MacroActionOptions {
  const { viewer } = useTeamRuntime();
  const param = { workspaceId };
  const principals = useListPrincipals(
    { param, query: { limit: "100" } },
    viewer,
  );
  const teams = useListTeams({ param }, viewer);
  const tags = useListConversationTags({ param, query: {} }, viewer);
  return useMemo<MacroActionOptions>(
    () => ({
      teammates: (principals.data?.items ?? []).map((p) => ({
        id: p.id,
        label: p.name ?? p.id,
      })),
      teams: (teams.data?.teams ?? []).map((item) => ({
        id: item.id,
        label: item.name,
      })),
      tags: (tags.data?.items ?? []).map((tag) => ({
        id: tag.id,
        label: tag.name,
      })),
    }),
    [principals.data, teams.data, tags.data],
  );
}

/** Settings › Conversations › Macros: saved replies and action presets. */
export function SettingsConversationsMacrosPage({
  workspaceId,
}: SettingsConversationsMacrosPageProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const canManage = team.permissions.manageSettings;
  const [surface, setSurface] = useState<SurfaceFilter>("all");
  const [search, setSearch] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Macro | null>(null);
  const [deleting, setDeleting] = useState<Macro | null>(null);
  const macrosQuery = useListMacros(
    { param: { workspaceId }, query: surface === "all" ? {} : { surface } },
    team.viewer,
  );
  const actionOptions = useMacroActionOptions(workspaceId);
  const macroActions = useMacroActions(workspaceId);
  const visibleMacros = useMemo(() => {
    const items = macrosQuery.data?.items ?? [];
    const term = search.trim().toLowerCase();
    return term
      ? items.filter(
          (item) =>
            item.name.toLowerCase().includes(term) ||
            item.body.toLowerCase().includes(term),
        )
      : items;
  }, [macrosQuery.data?.items, search]);

  return (
    <PageFrame
      titleKey="support-ops.macros.title"
      variant="app"
      landmark={false}
    >
      <SettingsPage
        title={t("support-ops.macros.title")}
        description={t("support-ops.macros.description")}
        actions={
          canManage ? (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setEditing(null);
                setEditorOpen(true);
              }}
            >
              <Plus className="size-4" />
              {t("support-ops.macros.newMacro")}
            </Button>
          ) : null
        }
      >
        {!canManage && !macrosQuery.isPending && !team.permissionsLoading ? (
          <SettingsNote>{t("support-ops.common.readOnlyNote")}</SettingsNote>
        ) : null}
        <MacroToolbar
          surface={surface}
          search={search}
          onSurfaceChange={setSurface}
          onSearchChange={setSearch}
        />
        <TeamStateView
          loading={macrosQuery.isPending}
          problem={macrosQuery.error}
        >
          <MacroListSection
            macros={visibleMacros}
            isFiltered={Boolean(search.trim()) || surface !== "all"}
            canManage={canManage}
            onEdit={(item) => {
              setEditing(item);
              setEditorOpen(true);
            }}
            onDelete={setDeleting}
          />
        </TeamStateView>
        <MacroDialogs
          editorOpen={editorOpen}
          editing={editing}
          deleting={deleting}
          options={actionOptions}
          saving={macroActions.saving}
          deletingPending={macroActions.deleting}
          onEditorOpenChange={setEditorOpen}
          onCloseDelete={() => setDeleting(null)}
          onSubmit={async (payload) => {
            if (await macroActions.save(editing, payload)) {
              setEditorOpen(false);
              setEditing(null);
            }
          }}
          onConfirmDelete={async () => {
            if (deleting && (await macroActions.remove(deleting))) {
              setDeleting(null);
            }
          }}
        />
      </SettingsPage>
    </PageFrame>
  );
}
