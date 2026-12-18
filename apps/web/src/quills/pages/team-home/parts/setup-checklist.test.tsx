import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { press } from "../../../test/actions";
import { renderComponent } from "../../../test/render";
import { useCommandPaletteStore } from "../../../ui/upstream";
import {
  SetupChecklist,
  type SetupModules,
  type SetupReadiness,
} from "./setup-checklist";

const emptyReadiness: SetupReadiness = {
  inboundEmailConnected: false,
  sendingDomainVerified: false,
  widgetInstalled: false,
  firstArticlePublished: false,
};

function renderChecklist(
  opts: {
    readiness?: SetupReadiness;
    modules?: SetupModules;
    manageSettings?: boolean;
    workspaceId?: string;
    viewerId?: string;
  } = {},
) {
  const {
    readiness = emptyReadiness,
    modules,
    manageSettings = true,
    workspaceId = "workspace_test_1",
    viewerId = "user_1",
  } = opts;
  return renderComponent(
    <RouterContextProvider
      router={createRouter({
        routeTree: createRootRoute(),
        history: createMemoryHistory(),
      })}
    >
      <TeamRuntimeProvider
        value={{
          workspaceId,
          viewer: { kind: "user", id: viewerId },
          permissions: {
            read: true,
            create: manageSettings,
            update: manageSettings,
            delete: manageSettings,
            manageSettings,
          },
        }}
      >
        <SetupChecklist
          workspaceId={workspaceId}
          readiness={readiness}
          modules={modules}
        />
      </TeamRuntimeProvider>
    </RouterContextProvider>,
  );
}

describe("SetupChecklist", () => {
  afterEach(() => {
    window.localStorage.clear();
    useCommandPaletteStore.setState({
      open: false,
      openedCount: 0,
      openedWorkspaces: {},
    });
  });

  it("renders progress fraction and deep links for admins across step states", () => {
    const view = renderChecklist({
      readiness: {
        inboundEmailConnected: true,
        sendingDomainVerified: false,
        widgetInstalled: true,
        firstArticlePublished: false,
      },
    });
    expect(
      view.getByRole("heading", { name: "Set up your support desk" }),
    ).toBeVisible();
    expect(view.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
    expect(view.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "4");
    expect(view.getByText("50%")).toBeVisible();
    expect(view.queryByText("Install the widget")).toBeNull();
    press("View all steps");
    expect(
      view.getByRole("link", { name: /Connect inbound email/ }),
    ).toHaveAttribute(
      "href",
      "/feedback/workspace_test_1/settings/conversations/email?from=setup#inbound",
    );
    expect(
      view.getByRole("link", { name: /Verify a sending domain/ }),
    ).toHaveAttribute(
      "href",
      "/feedback/workspace_test_1/settings/conversations/email?from=setup#domains",
    );
    expect(
      view.getByRole("link", { name: /Install the widget/ }),
    ).toHaveAttribute(
      "href",
      "/feedback/workspace_test_1/share?from=setup#widget-embed",
    );
    expect(
      view.getByRole("link", { name: /Publish your first help article/ }),
    ).toHaveAttribute(
      "href",
      "/feedback/workspace_test_1/knowledge?from=setup",
    );
  });

  it("hides automatically when all four workspace setup steps are done or support modules are off", () => {
    const allDone = renderChecklist({
      readiness: {
        inboundEmailConnected: true,
        sendingDomainVerified: true,
        widgetInstalled: true,
        firstArticlePublished: true,
      },
    });
    expect(
      allDone.queryByRole("heading", { name: "Set up your support desk" }),
    ).toBeNull();
    allDone.unmount();

    const soloFounder = renderChecklist({
      modules: {
        feedback: true,
        roadmap: true,
        changelog: true,
        helpCenter: false,
        supportInbox: false,
        supportTickets: false,
        statusPage: false,
        surveys: false,
        ai: false,
      },
    });
    expect(
      soloFounder.queryByRole("heading", { name: "Set up your support desk" }),
    ).toBeNull();
  });

  it("renders read-only without any settings links for a viewer", () => {
    const view = renderChecklist({
      manageSettings: false,
      readiness: {
        inboundEmailConnected: true,
        sendingDomainVerified: false,
        widgetInstalled: false,
        firstArticlePublished: false,
      },
    });
    expect(
      view.getByRole("heading", { name: "Set up your support desk" }),
    ).toBeVisible();
    expect(view.getByText("25%")).toBeVisible();
    press("View all steps");
    expect(view.getByText("Connect inbound email")).toBeVisible();
    expect(view.queryAllByRole("link")).toHaveLength(0);
  });

  it("keeps command search outside progress and persists collapse and dismissal per viewer", async () => {
    const first = renderChecklist();
    expect(first.queryByText(/Press ⌘K/)).toBeNull();
    expect(first.getByRole("progressbar")).toHaveAttribute(
      "aria-valuemax",
      "4",
    );
    press("Set up your support desk");
    first.unmount();
    const view = renderChecklist();
    expect(view.queryByText("View all steps")).toBeNull();
    press("Set up your support desk");
    expect(view.getByText("View all steps")).toBeVisible();
    press("Checklist actions");
    fireEvent.click(await view.findByRole("menuitem", { name: "Dismiss" }));
    expect(
      view.queryByRole("heading", { name: "Set up your support desk" }),
    ).toBeNull();
    view.unmount();
    const other = renderChecklist({ viewerId: "someone-else" });
    expect(other.getByText("View all steps")).toBeVisible();
  });
});
