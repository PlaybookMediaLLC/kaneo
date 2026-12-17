import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { mockApi } from "../test/mock-api";
import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { getTeamCountsFixture } from "../api/team/get-team-counts.fixture";
import { renderComponent } from "../test/render";
import { TeamRuntimeProvider } from "./runtime";
import type { ShellSection } from "./shell-section";
import { TeamSidebar } from "./team-sidebar";

const permissions = {
  read: true,
  create: true,
  update: true,
  delete: true,
  manageSettings: true,
};

function render(
  section: ShellSection,
  {
    onNavigate = vi.fn(),
    create = true,
    favorites = [] as { path: string; label: string }[],
    modules = undefined as
      | Partial<Record<"supportTickets" | "surveys" | "ai", boolean>>
      | undefined,
  } = {},
) {
  return renderComponent(
    <RouterContextProvider
      router={createRouter({
        routeTree: createRootRoute(),
        history: createMemoryHistory(),
      })}
    >
      <TeamRuntimeProvider
        value={{
          workspaceId: "workspace_1",
          viewer: { kind: "user", id: "user_1" },
          permissions: { ...permissions, create },
        }}
      >
        <TeamSidebar
          workspaceId="workspace_1"
          section={section}
          counts={getTeamCountsFixture.ok()}
          modules={modules}
          favorites={favorites}
          onNavigate={onNavigate}
        />
      </TeamRuntimeProvider>
    </RouterContextProvider>,
  );
}

it("loads personal saved messages on demand, links the thread and removes the mark", async () => {
  const api = mockApi();
  const view = render("conversations");
  expect(api.calls("listQuillsFlaggedMessages")).toHaveLength(0);
  api.reply({
    items: [
      {
        messageId: "msg1",
        conversationId: "conv1",
        preview: "Reply on Friday",
        isInternal: true,
        authorPrincipalId: null,
        flaggedAt: "2026-01-01T00:00:00Z",
      },
    ],
  });
  fireEvent.click(view.getByRole("button", { name: "Saved for later" }));
  expect(
    await view.findByRole("link", { name: "Reply on Friday" }),
  ).toHaveAttribute(
    "href",
    expect.stringContaining("/conversations/conv1#msg1"),
  );
  api.reply({ messageId: "msg1", flaggedAt: null });
  api.reply({ items: [] });
  fireEvent.click(view.getByRole("button", { name: "Remove from saved" }));
  await waitFor(() =>
    expect(api.calls("removeQuillsMessageFlag")).toHaveLength(1),
  );
  expect(await view.findByText("No saved messages yet")).toBeVisible();
});
