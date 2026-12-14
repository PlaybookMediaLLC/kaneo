import { Pencil, Plus, Search, Trash2, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Macro } from "../../api/team/macros";
import { useListConversationTags } from "../../hooks/team/use-list-conversation-tags";
import { useListPrincipals } from "../../hooks/team/use-list-principals";
import { useListTeams } from "../../hooks/team/use-list-teams";
import {
  useCreateMacro,
  useDeleteMacro,
  useListMacros,
  useUpdateMacro,
} from "../../hooks/team/use-macros";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { PageFrame } from "../../ui/page-frame";
import {
  Badge,
  Button,
  ConfirmDialog,
  Input,
  RowActionsMenu,
  SettingsCard,
  SettingsEmpty,
  SettingsNote,
  SettingsPage,
  SettingsRow,
  Tabs,
  TabsList,
  TabsTab,
  toast,
} from "../../ui/upstream";
import {
  MacroEditorDialog,
  type MacroFormPayload,
} from "./macro-editor-dialog";
import type { MacroActionOptions } from "./macro-action-row";

export interface SettingsConversationsMacrosPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

type SurfaceFilter = "all" | "support" | "feedback";

function useMacroActionOptions(workspaceId: string): MacroActionOptions {
  const team = useTeamRuntime();
  const param = { workspaceId };
  const principalsQuery = useListPrincipals(
    { param, query: { limit: "100" } },
    team.viewer,
  );
  const teamsQuery = useListTeams({ param }, team.viewer);
  const tagsQuery = useListConversationTags({ param, query: {} }, team.viewer);

  return useMemo<MacroActionOptions>(
    () => ({
      teammates: (principalsQuery.data?.items ?? []).map((p) => ({
        id: p.id,
        label: p.name ?? p.id,
      })),
      teams: (teamsQuery.data?.teams ?? []).map((item) => ({
        id: item.id,
        label: item.name,
      })),
      tags: (tagsQuery.data?.items ?? []).map((tag) => ({
        id: tag.id,
        label: tag.name,
      })),
    }),
    [principalsQuery.data, teamsQuery.data, tagsQuery.data],
  );
}

function MacroToolbar({
  surface,
  search,
  onSurfaceChange,
  onSearchChange,
}: {
  surface: SurfaceFilter;
  search: string;
  onSurfaceChange: (next: SurfaceFilter) => void;
  onSearchChange: (next: string) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Tabs
        value={surface}
        onValueChange={(next) => onSurfaceChange(next as SurfaceFilter)}
      >
        <TabsList>
          <TabsTab value="all">{t("support-ops.macros.surfaces.all")}</TabsTab>
          <TabsTab value="support">
            {t("support-ops.macros.surfaces.support")}
          </TabsTab>
          <TabsTab value="feedback">
            {t("support-ops.macros.surfaces.feedback")}
          </TabsTab>
        </TabsList>
      </Tabs>
      <div className="relative w-full sm:w-64">
        <Search
          className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          size="sm"
          value={search}
          placeholder={t("support-ops.macros.searchPlaceholder")}
          aria-label={t("support-ops.macros.searchPlaceholder")}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-8"
        />
      </div>
    </div>
  );
}

function MacroListRow({
  macro,
  canManage,
  onEdit,
  onDelete,
}: {
  macro: Macro;
  canManage: boolean;
  onEdit: (macro: Macro) => void;
  onDelete: (macro: Macro) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <SettingsRow
      stack
      title={macro.name}
      badge={
        <Badge variant="secondary" size="sm">
          {t(`support-ops.macros.scopes.${macro.scope}`)}
        </Badge>
      }
      description={
        <div className="space-y-1.5">
          <p className="line-clamp-2 text-xs text-muted-foreground">
            {macro.body}
          </p>
          {macro.actions.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {macro.actions.map((action) => (
                <Badge
                  key={`${action.type}:${action.principalId ?? action.teamId ?? action.tagId ?? action.priority ?? action.preset ?? action.key ?? "action"}`}
                  variant="outline"
                  size="sm"
                >
                  {t(`support-ops.macros.actionTypes.${action.type}`)}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
      }
    >
      {canManage ? (
        <RowActionsMenu
          label={macro.name}
          actions={[
            {
              id: "edit",
              label: t("support-ops.common.edit"),
              icon: Pencil,
              onSelect: () => onEdit(macro),
            },
            {
              id: "delete",
              label: t("support-ops.common.delete"),
              icon: Trash2,
              destructive: true,
              onSelect: () => onDelete(macro),
            },
          ]}
        />
      ) : null}
    </SettingsRow>
  );
}

function useMacroActions(workspaceId: string) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const createMacro = useCreateMacro(viewer);
  const updateMacro = useUpdateMacro(viewer);
  const deleteMacro = useDeleteMacro(viewer);

  const save = async (editing: Macro | null, payload: MacroFormPayload) => {
    try {
      if (editing) {
        await updateMacro.mutateAsync({
          param: { workspaceId, macroId: editing.id },
          json: payload,
        });
        toast.success(t("support-ops.macros.updated"));
      } else {
        await createMacro.mutateAsync({
          param: { workspaceId },
          json: payload,
        });
        toast.success(t("support-ops.macros.created"));
      }
      return true;
    } catch {
      toast.error(t("support-ops.macros.saveFailed"));
      return false;
    }
  };

  const remove = async (macro: Macro) => {
    try {
      await deleteMacro.mutateAsync({
        param: { workspaceId, macroId: macro.id },
      });
      toast.success(t("support-ops.macros.deleted"));
      return true;
    } catch {
      toast.error(t("support-ops.macros.deleteFailed"));
      return false;
    }
  };

  return {
    saving: createMacro.isPending || updateMacro.isPending,
    deleting: deleteMacro.isPending,
    save,
    remove,
  };
}

function MacroListSection({
  macros,
  isFiltered,
  canManage,
  onEdit,
  onDelete,
}: {
  macros: readonly Macro[];
  isFiltered: boolean;
  canManage: boolean;
  onEdit: (macro: Macro) => void;
  onDelete: (macro: Macro) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <SettingsCard>
      {macros.length === 0 ? (
        <SettingsEmpty
          icon={<Zap />}
          title={t(
            isFiltered
              ? "support-ops.macros.filteredEmptyTitle"
              : "support-ops.macros.emptyTitle",
          )}
          description={t(
            isFiltered
              ? "support-ops.macros.filteredEmptyDescription"
              : "support-ops.macros.emptyDescription",
          )}
        />
      ) : (
        macros.map((macro) => (
          <MacroListRow
            key={macro.id}
            macro={macro}
            canManage={canManage}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))
      )}
    </SettingsCard>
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
        {!canManage ? (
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
        <MacroEditorDialog
          open={editorOpen}
          macro={editing}
          options={actionOptions}
          saving={macroActions.saving}
          onOpenChange={setEditorOpen}
          onSubmit={async (payload) => {
            if (await macroActions.save(editing, payload)) {
              setEditorOpen(false);
              setEditing(null);
            }
          }}
        />
        <ConfirmDialog
          open={Boolean(deleting)}
          onOpenChange={(open) => {
            if (!open) setDeleting(null);
          }}
          title={t("support-ops.macros.deleteTitle")}
          description={t("support-ops.macros.deleteDescription", {
            name: deleting?.name ?? "",
          })}
          confirmLabel={t("support-ops.common.delete")}
          pendingLabel={t("support-ops.common.deleting")}
          pending={macroActions.deleting}
          onConfirm={async () => {
            if (deleting && (await macroActions.remove(deleting))) {
              setDeleting(null);
            }
          }}
        />
      </SettingsPage>
    </PageFrame>
  );
}
