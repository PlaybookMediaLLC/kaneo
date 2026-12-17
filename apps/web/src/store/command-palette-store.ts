import { create } from "zustand";

type CommandPaletteState = {
  open: boolean;
  openedCount: number;
  inboxCommands?: {
    value: string;
    label: string;
    onRun: () => void;
    shortcut: string;
  }[];
  bulkAction?: { value: string; label: string; onRun: () => void };
  conversationAction?: { value: string; label: string; onRun: () => void };
  insertSavedReply?: () => void;
  openedWorkspaces: Record<string, true>;
  setOpen: (open: boolean, workspaceId?: string) => void;
  toggle: (workspaceId?: string) => void;
  transcriptActions?: { value: string; label: string; onRun: () => void }[];
  openPalette: (workspaceId?: string) => void;
};

function withOpenedWorkspace(
  current: Record<string, true>,
  workspaceId?: string,
) {
  if (!workspaceId || current[workspaceId]) return current;
  return { ...current, [workspaceId]: true as const };
}

export const useCommandPaletteStore = create<CommandPaletteState>((set) => ({
  open: false,
  openedCount: 0,
  openedWorkspaces: {},
  setOpen: (open, workspaceId) =>
    set((state) => {
      const opening = open && !state.open;
      return {
        open,
        openedCount: opening ? state.openedCount + 1 : state.openedCount,
        openedWorkspaces: opening
          ? withOpenedWorkspace(state.openedWorkspaces, workspaceId)
          : state.openedWorkspaces,
      };
    }),
  toggle: (workspaceId) =>
    set((state) => {
      const next = !state.open;
      return {
        open: next,
        openedCount: next ? state.openedCount + 1 : state.openedCount,
        openedWorkspaces: next
          ? withOpenedWorkspace(state.openedWorkspaces, workspaceId)
          : state.openedWorkspaces,
      };
    }),
  openPalette: (workspaceId) =>
    set((state) => ({
      open: true,
      openedCount: state.open ? state.openedCount : state.openedCount + 1,
      openedWorkspaces: withOpenedWorkspace(
        state.openedWorkspaces,
        workspaceId,
      ),
    })),
}));
