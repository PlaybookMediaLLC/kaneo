import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useListMacros } from "../../hooks/team/use-list-macros";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { PageFrame } from "../../ui/page-frame";
import { Button, SettingsNote, SettingsPage } from "../../ui/upstream";
import { canManageMacros } from "./macro-helpers";
import type { Macro } from "./macro-types";
import { MacroDialogs } from "./parts/macro-dialogs";
import { MacroListSection } from "./parts/macro-list-section";
import { MacroToolbar, type SurfaceFilter } from "./parts/macro-toolbar";
import { useMacroActionOptions } from "./use-macro-action-options";
import { useMacroActions } from "./use-macro-actions";

export interface SettingsConversationsMacrosPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

/** Settings › Conversations › Macros: saved replies and action presets. */
export function SettingsConversationsMacrosPage({
  workspaceId,
}: SettingsConversationsMacrosPageProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const scope = team.permissions.read ? workspaceId : "";
  const [surface, setSurface] = useState<SurfaceFilter>("all");
  const [search, setSearch] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Macro | null>(null);
  const [deleting, setDeleting] = useState<Macro | null>(null);
  const macrosQuery = useListMacros(
    {
      param: { workspaceId: scope },
      query: surface === "all" ? {} : { surface },
    },
    team.viewer,
  );
  const actionOptions = useMacroActionOptions(scope);
  const macroActions = useMacroActions(workspaceId);
  const canManage = canManageMacros(team.permissions, macrosQuery.error);
  function edit(item: Macro | null) {
    setEditing(item);
    macroActions.clearProblem();
    setEditorOpen(true);
  }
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
            <Button type="button" size="sm" onClick={() => edit(null)}>
              <Plus className="size-4" />
              {t("support-ops.macros.newMacro")}
            </Button>
          ) : null
        }
      >
        {!editorOpen && !deleting ? (
          <TeamStateView problem={macroActions.problem}>{null}</TeamStateView>
        ) : null}
        <MacroToolbar
          surface={surface}
          search={search}
          onSurfaceChange={setSurface}
          onSearchChange={setSearch}
        />
        <TeamStateView
          loading={scope ? macrosQuery.isPending : team.permissionsLoading}
          problem={scope ? macrosQuery.error : { kind: "noAccess" }}
        >
          {!canManage ? (
            <SettingsNote>{t("support-ops.common.readOnlyNote")}</SettingsNote>
          ) : null}
          <MacroListSection
            macros={visibleMacros}
            options={actionOptions}
            onRename={macroActions.rename}
            isFiltered={Boolean(search.trim()) || surface !== "all"}
            canManage={canManage}
            onEdit={edit}
            onDelete={(item) => {
              macroActions.clearProblem();
              setDeleting(item);
            }}
          />
        </TeamStateView>
        {canManage ? (
          <MacroDialogs
            editorOpen={editorOpen}
            editing={editing}
            deleting={deleting}
            options={actionOptions}
            problem={macroActions.problem}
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
        ) : null}
      </SettingsPage>
    </PageFrame>
  );
}
