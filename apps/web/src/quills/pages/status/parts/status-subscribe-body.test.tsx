import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { StatusSubscribeBody } from "./status-subscribe-body";

const components = [
  {
    id: "comp_1",
    name: "REST API",
    description: null,
    status: "operational" as const,
    showUptime: true,
  },
];

describe("StatusSubscribeBody", () => {
  it("renders scope radios and component checkboxes when signed in", () => {
    const onScopeChange = vi.fn();
    const onToggleComponent = vi.fn();
    const view = renderComponent(
      <StatusSubscribeBody
        signedIn
        scope="components"
        selectedIds={[]}
        components={components}
        signInHref={null}
        ssoOnly={false}
        onScopeChange={onScopeChange}
        onToggleComponent={onToggleComponent}
      />,
    );
    expect(view.getByText("REST API")).toBeInTheDocument();
    fireEvent.click(
      view.getByRole("radio", { name: "All components (entire status page)" }),
    );
    expect(onScopeChange).toHaveBeenCalledWith("page");
  });

  it("renders sign-in link when signed out", () => {
    const view = renderComponent(
      <StatusSubscribeBody
        signedIn={false}
        scope="page"
        selectedIds={[]}
        components={components}
        signInHref="/auth/sign-in"
        ssoOnly
        onScopeChange={() => undefined}
        onToggleComponent={() => undefined}
      />,
    );
    expect(
      view.getByRole("link", { name: "Sign in to subscribe" }),
    ).toHaveAttribute("href", "/auth/sign-in");
  });
});
