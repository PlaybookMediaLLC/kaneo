import { fireEvent } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { WidgetProxySnippets } from "./widget-proxy-snippets";
it("scopes proxy paths to the workspace and strips cookies where the proxy supports it", () => {
  const view = renderComponent(
    <WidgetProxySnippets workspaceId="workspace_test_1" />,
  );
  expect(view.container.querySelector("code")).toHaveTextContent(
    "/api/quills-public/workspace_test_1/widget/",
  );
  expect(view.container.querySelector("code")).toHaveTextContent(
    'proxy_set_header Cookie ""',
  );
  fireEvent.click(view.getByRole("button", { name: "Cloudflare" }));
  expect(view.container.querySelector("code")).toHaveTextContent(
    'h.delete("cookie")',
  );
  expect(view.container.querySelector("code")).toHaveTextContent(
    'out.headers.delete("set-cookie")',
  );
  fireEvent.click(view.getByRole("button", { name: "Vercel" }));
  const config = JSON.parse(view.container.querySelector("code")!.textContent!);
  expect(config.rewrites[0].destination).toContain(
    "/api/quills-public/workspace_test_1/widget/:path*",
  );
});
