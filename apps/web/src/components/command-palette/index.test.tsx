import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { useCommandPaletteStore } from "@/store/command-palette-store";
import CommandPalette from "./index";

const m = vi.hoisted(() => ({
  navigate: vi.fn(),
  shortcuts: {} as Record<string, () => void>,
  workspace: { id: "workspace-1" } as { id: string } | undefined,
  params: {} as { workspaceId?: string },
  canManageQuills: true,
  isCheckingPermissions: false,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@tanstack/react-router", () => ({
  useLocation: () => ({ pathname: "/dashboard" }),
  useNavigate: () => m.navigate,
  useParams: () => m.params,
}));
vi.mock("@/lib/shortcuts/use-shortcut", () => ({
  useShortcut: (id: string, handler: () => void) => {
    m.shortcuts[id] = handler;
  },
}));
vi.mock("@/components/shortcuts/shortcut-keys", () => ({
  ShortcutKeys: () => null,
}));
vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: m.workspace }),
}));
vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({
    isCheckingPermissions: m.isCheckingPermissions,
    canManageQuillsSettings: () => m.canManageQuills,
  }),
}));
vi.mock("@/hooks/queries/config/use-get-config", () => ({
  default: () => ({ data: undefined }),
}));
vi.mock("@/hooks/queries/project/use-get-project", () => ({
  default: () => ({ data: undefined }),
}));
vi.mock("@/lib/auth-client", () => ({
  authClient: { useSession: () => ({ data: null }) },
}));
vi.mock("@/components/search-command-menu", () => ({ default: () => null }));
vi.mock("@/components/shared/modals/create-task-modal", () => ({
  default: () => null,
}));
vi.mock("@/components/shared/modals/create-workspace-modal", () => ({
  default: () => null,
}));
vi.mock("../shared/modals/create-project-modal", () => ({
  default: () => null,
}));

function openPalette() {
  render(<CommandPalette />);
  act(() => m.shortcuts.openCommandMenu());
}

describe("CommandPalette", () => {
  afterEach(() => {
    cleanup();
    m.navigate.mockReset();
    m.workspace = { id: "workspace-1" };
    m.params = {};
    m.canManageQuills = true;
    m.isCheckingPermissions = false;
    useCommandPaletteStore.setState({
      open: false,
      openedCount: 0,
      openedWorkspaces: {},
    });
  });

  it("opens the members page of the active workspace", async () => {
    openPalette();

    fireEvent.click(
      await screen.findByText("navigation:commandPalette.members"),
    );

    expect(m.navigate).toHaveBeenCalledWith({
      to: "/dashboard/workspace/$workspaceId/members",
      params: { workspaceId: "workspace-1" },
    });
  });

  it("stays put without an active workspace", async () => {
    m.workspace = undefined;
    openPalette();

    fireEvent.click(
      await screen.findByText("navigation:commandPalette.members"),
    );

    expect(m.navigate).not.toHaveBeenCalled();
  });

  it("shows Quills support setup commands for managers and records openedWorkspaces", async () => {
    openPalette();
    expect(useCommandPaletteStore.getState().openedCount).toBe(1);
    expect(useCommandPaletteStore.getState().openedWorkspaces).toEqual({
      "workspace-1": true,
    });

    fireEvent.click(
      await screen.findByText("navigation:commandPalette.connectEmail"),
    );

    expect(m.navigate).toHaveBeenCalledWith({
      to: "/feedback/workspace-1/settings/conversations/email",
      search: { from: "setup" },
      hash: "inbound",
    });
  });

  it("hides Quills support setup commands for viewers without manage_settings", async () => {
    m.canManageQuills = false;
    openPalette();

    await screen.findByText("navigation:commandPalette.members");
    expect(
      screen.queryByText("navigation:commandPalette.connectEmail"),
    ).toBeNull();
    expect(
      screen.queryByText("navigation:commandPalette.installWidget"),
    ).toBeNull();
  });

  it("hides Quills support setup commands when route workspace mismatches active workspace", async () => {
    m.canManageQuills = true;
    m.params = { workspaceId: "workspace-other" };
    openPalette();

    await screen.findByText("navigation:commandPalette.members");
    expect(
      screen.queryByText("navigation:commandPalette.connectEmail"),
    ).toBeNull();
  });
});
