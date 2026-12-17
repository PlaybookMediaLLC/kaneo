import { ShortcutKeys } from "@/components/shortcuts/shortcut-keys";
import { useShortcutsPanelStore } from "@/components/shortcuts/shortcuts-panel-store";
import { useLocation, useNavigate, useParams } from "@tanstack/react-router";
import { ArrowDownIcon, ArrowUpIcon, CornerDownLeftIcon } from "lucide-react";
import { Fragment, useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import SearchCommandMenu from "@/components/search-command-menu";
import CreateTaskModal from "@/components/shared/modals/create-task-modal";
import CreateWorkspaceModal from "@/components/shared/modals/create-workspace-modal";
import {
  Command,
  CommandCollection,
  CommandDialog,
  CommandDialogPopup,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
  CommandPanel,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import useGetConfig from "@/hooks/queries/config/use-get-config";
import useGetProject from "@/hooks/queries/project/use-get-project";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { useShortcut } from "@/lib/shortcuts/use-shortcut";
import type { ShortcutId } from "@/lib/shortcuts/catalog";
import { authClient } from "@/lib/auth-client";
import { hasInstanceAdminRole } from "@/lib/instance-admin";
import { usePlugins } from "@/lib/plugins/runtime/plugins-context";
import { selectContributions } from "@/lib/plugins/runtime/select-contributions";
import { usePluginLabel } from "@/lib/plugins/runtime/use-plugin-label";
import { toast } from "@/lib/toast";
import { useCommandPaletteStore } from "@/store/command-palette-store";
import { useUserPreferencesStore } from "@/store/user-preferences";
import CreateProjectModal from "../shared/modals/create-project-modal";
import { buildSupportSetupGroups } from "./support-setup-group";

type PaletteActionItem = {
  value: string;
  label: string;
  shortcut?: string;
  shortcutId?: ShortcutId;
  onRun: () => void;
};

type PaletteGroup = {
  value: string;
  label: string;
  items: PaletteActionItem[];
};

function resolveSupportSetupAccess(
  routeWorkspaceId: string | undefined,
  activeWorkspaceId: string | undefined,
  permission: {
    isCheckingPermissions: boolean;
    canManageQuillsSettings: () => boolean;
  },
) {
  const matchesRoute =
    !routeWorkspaceId || activeWorkspaceId === routeWorkspaceId;
  return {
    setupWorkspaceId: matchesRoute ? activeWorkspaceId : undefined,
    canManageQuills:
      !permission.isCheckingPermissions &&
      matchesRoute &&
      permission.canManageQuillsSettings(),
  };
}

function CommandPalette() {
  const { t } = useTranslation();
  const { setTheme } = useUserPreferencesStore();
  const navigate = useNavigate();
  const location = useLocation();
  const routeParams = useParams({ strict: false }) as { workspaceId?: string };
  const { data: workspace } = useActiveWorkspace();
  const permission = useWorkspacePermission();
  const { data: session } = authClient.useSession();
  const { data: config } = useGetConfig();
  const isAdmin = hasInstanceAdminRole(session?.user?.role);
  const canCreateWorkspace =
    isAdmin || (config !== undefined && !config.disableWorkspaceCreation);
  const open = useCommandPaletteStore((s) => s.open);
  const setOpen = useCommandPaletteStore((s) => s.setOpen);
  const inboxCommands = useCommandPaletteStore((s) => s.inboxCommands);
  const transcriptActions = useCommandPaletteStore((s) => s.transcriptActions);
  const bulkAction = useCommandPaletteStore((s) => s.bulkAction);
  const conversationAction = useCommandPaletteStore(
    (s) => s.conversationAction,
  );
  const insertSavedReply = useCommandPaletteStore((s) => s.insertSavedReply);
  const toggleOpen = useCommandPaletteStore((s) => s.toggle);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [isCreateWorkspaceOpen, setIsCreateWorkspaceOpen] = useState(false);
  const { setupWorkspaceId, canManageQuills } = resolveSupportSetupAccess(
    routeParams.workspaceId,
    workspace?.id,
    permission,
  );
  const projectIdFromRoute =
    location.pathname.match(/\/project\/([^/]+)/)?.[1] ?? undefined;
  const isBacklogView = location.pathname.endsWith("/backlog");
  const { plugins, workspaceId: pluginWorkspaceId } = usePlugins();
  const pluginLabel = usePluginLabel();
  const { data: routeProject } = useGetProject({
    id: projectIdFromRoute ?? "",
    workspaceId: pluginWorkspaceId ?? "",
  });
  const pluginProjectId =
    routeProject && routeProject.workspaceId === pluginWorkspaceId
      ? routeProject.id
      : null;

  const openShortcutsPanel = useShortcutsPanelStore((state) => state.setOpen);

  useShortcut("openCommandMenu", () => toggleOpen(setupWorkspaceId));
  useShortcut("createTask", () => setIsCreateTaskOpen(true));
  useShortcut("createProject", () => setIsCreateProjectOpen(true));

  const runCommand = useCallback(
    (command: () => void) => {
      command();
      setOpen(false);
    },
    [setOpen],
  );

  const pluginGroups = useMemo<PaletteGroup[]>(() => {
    if (!pluginWorkspaceId) return [];
    const commands = selectContributions(plugins, "commands");
    if (commands.length === 0) return [];

    return [
      {
        value: "plugins",
        label: t("navigation:commandPalette.plugins"),
        items: commands.map(({ scope, item }) => ({
          value: `plugin:${scope.id}:${item.id}`,
          label: pluginLabel(scope.id, item.title),
          onRun: () => {
            void Promise.resolve()
              .then(() =>
                item.run({
                  workspaceId: pluginWorkspaceId,
                  projectId: pluginProjectId,
                  navigate: (to: string) => void navigate({ to }),
                }),
              )
              .catch((error: unknown) => {
                console.error(`Plugin command "${scope.id}:${item.id}"`, error);
                toast.error(t("common:plugins.commandFailed"));
              });
          },
        })),
      },
    ];
  }, [plugins, pluginWorkspaceId, pluginLabel, pluginProjectId, navigate, t]);

  const groupedItems = useMemo<PaletteGroup[]>(
    () => [
      {
        value: "suggestions",
        label: t("navigation:commandPalette.suggestions"),
        items: [
          ...(inboxCommands ?? []),
          ...(bulkAction ? [bulkAction] : []),
          ...(conversationAction ? [conversationAction] : []),
          ...(insertSavedReply
            ? [
                {
                  value: "insert-saved-reply",
                  label: t("navigation:commandPalette.insertSavedReply"),
                  onRun: insertSavedReply,
                },
              ]
            : []),
          ...(transcriptActions ?? []),
          {
            value: "projects",
            label: t("navigation:commandPalette.projects"),
            shortcutId: "goToProjects",
            onRun: () => {
              if (!workspace?.id) return;
              navigate({
                to: "/dashboard/workspace/$workspaceId/projects",
                params: { workspaceId: workspace.id },
              });
            },
          },
          {
            value: "search",
            label: t("navigation:commandPalette.search"),
            shortcutId: "openSearch",
            onRun: () => setIsSearchOpen(true),
          },
          {
            value: "members",
            label: t("navigation:commandPalette.members", {
              defaultValue: "Members",
            }),
            onRun: () => {
              if (!workspace?.id) return;
              navigate({
                to: "/dashboard/workspace/$workspaceId/members",
                params: { workspaceId: workspace.id },
              });
            },
          },
          {
            value: "create-task",
            label: t("navigation:commandPalette.createTask"),
            shortcutId: "createTask",
            onRun: () => setIsCreateTaskOpen(true),
          },
          {
            value: "create-project",
            label: t("navigation:commandPalette.createProject"),
            shortcutId: "createProject",
            onRun: () => setIsCreateProjectOpen(true),
          },
        ],
      },
      {
        value: "commands",
        label: t("navigation:commandPalette.commands"),
        items: [
          ...(canCreateWorkspace
            ? [
                {
                  value: "create-workspace",
                  label: t("navigation:commandPalette.createWorkspace"),
                  onRun: () => setIsCreateWorkspaceOpen(true),
                },
              ]
            : []),
          {
            value: "theme-light",
            label: t("navigation:commandPalette.lightTheme"),
            onRun: () => setTheme("light"),
          },
          {
            value: "theme-dark",
            label: t("navigation:commandPalette.darkTheme"),
            onRun: () => setTheme("dark"),
          },
          {
            value: "theme-system",
            label: t("navigation:commandPalette.systemTheme"),
            onRun: () => setTheme("system"),
          },
          {
            value: "keyboard-shortcuts",
            label: t("navigation:commandPalette.keyboardShortcuts"),
            shortcutId: "openShortcuts",
            onRun: () => openShortcutsPanel(true),
          },
        ],
      },
      ...buildSupportSetupGroups(
        setupWorkspaceId,
        canManageQuills,
        (opts) => navigate(opts),
        t,
      ),
      ...pluginGroups,
    ],
    [
      navigate,
      setTheme,
      t,
      workspace?.id,
      transcriptActions,
      setupWorkspaceId,
      canManageQuills,
      canCreateWorkspace,
      openShortcutsPanel,
      inboxCommands,
      bulkAction,
      conversationAction,
      insertSavedReply,
      pluginGroups,
    ],
  );

  return (
    <>
      <CommandDialog
        open={open}
        onOpenChange={(next) => setOpen(next, setupWorkspaceId)}
      >
        <CommandDialogPopup instant finalFocus={false}>
          <Command items={groupedItems}>
            <CommandInput
              placeholder={t("navigation:commandPalette.inputPlaceholder")}
            />
            <CommandPanel>
              <CommandEmpty>
                {t("navigation:commandPalette.empty")}
              </CommandEmpty>
              <CommandList>
                {(group: PaletteGroup, groupIndex: number) => (
                  <Fragment key={group.value}>
                    <CommandGroup items={group.items}>
                      <CommandGroupLabel>{group.label}</CommandGroupLabel>
                      <CommandCollection>
                        {(item: PaletteActionItem) => {
                          return (
                            <CommandItem
                              key={item.value}
                              value={item.value}
                              onClick={() => runCommand(item.onRun)}
                              className="px-3"
                            >
                              <span className="flex-1">{item.label}</span>
                              {item.shortcut && (
                                <CommandShortcut>
                                  {item.shortcut}
                                </CommandShortcut>
                              )}
                              {item.shortcutId && (
                                <CommandShortcut>
                                  <ShortcutKeys
                                    id={item.shortcutId}
                                    tone="muted"
                                  />
                                </CommandShortcut>
                              )}
                            </CommandItem>
                          );
                        }}
                      </CommandCollection>
                    </CommandGroup>
                    {groupIndex < groupedItems.length - 1 && (
                      <CommandSeparator />
                    )}
                  </Fragment>
                )}
              </CommandList>
            </CommandPanel>
            <CommandFooter>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <KbdGroup>
                    <Kbd>
                      <ArrowUpIcon />
                    </Kbd>
                    <Kbd>
                      <ArrowDownIcon />
                    </Kbd>
                  </KbdGroup>
                  <span>{t("navigation:commandPalette.footer.navigate")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Kbd>
                    <CornerDownLeftIcon />
                  </Kbd>
                  <span>{t("navigation:commandPalette.footer.open")}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Kbd>Esc</Kbd>
                <span>{t("navigation:commandPalette.footer.close")}</span>
              </div>
            </CommandFooter>
          </Command>
        </CommandDialogPopup>
      </CommandDialog>

      <SearchCommandMenu open={isSearchOpen} setOpen={setIsSearchOpen} />
      <CreateTaskModal
        open={isCreateTaskOpen}
        projectId={projectIdFromRoute}
        status={isBacklogView ? "planned" : undefined}
        onClose={() => setIsCreateTaskOpen(false)}
        instant
      />
      <CreateWorkspaceModal
        open={isCreateWorkspaceOpen}
        onClose={() => setIsCreateWorkspaceOpen(false)}
      />
      <CreateProjectModal
        open={isCreateProjectOpen}
        onClose={() => setIsCreateProjectOpen(false)}
      />
    </>
  );
}

export default CommandPalette;
