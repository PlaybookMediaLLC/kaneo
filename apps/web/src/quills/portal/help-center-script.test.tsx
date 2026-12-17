// @vitest-environment-options {"url":"https://docs.acme.org/portal/workspace_test_1/hc"}
import { expect, it, afterEach } from "vite-plus/test";
import { waitFor } from "@testing-library/react";
import { getPublicHelpCenterScriptFixture } from "../api/help-center/get-public-help-center-script.fixture";
import { mockApi } from "../test/mock-api";
import { renderPage } from "../test/render";
import { meta } from "../pages/help-center/meta";
import { HelpCenterPage } from "../pages/help-center/help-center-page";
import { getPublicHelpCenterFixture } from "../api/help-center/get-public-help-center.fixture";
import { scriptRequest } from "./help-center-script-document";

afterEach(() => {
  Reflect.deleteProperty(HTMLIFrameElement.prototype, "credentialless");
});
function supported() {
  Object.defineProperty(HTMLIFrameElement.prototype, "credentialless", {
    configurable: true,
    value: false,
  });
}
it("runs only the verified anonymous page in an opaque credentialless frame", async () => {
  supported();
  const api = mockApi();
  api.reply(getPublicHelpCenterFixture.ok());
  api.reply(
    getPublicHelpCenterScriptFixture.ok({
      script: {
        domain: "docs.acme.org",
        code: "document.title='Local'",
        collector: null,
      },
    }),
  );
  const view = renderPage(HelpCenterPage, meta);
  await waitFor(() =>
    expect(view.container.querySelector("iframe")).not.toBeNull(),
  );
  const frame = view.container.querySelector("iframe")!;
  expect(frame).toHaveAttribute("sandbox", "allow-scripts");
  expect(frame).toHaveAttribute("credentialless");
  expect(frame).toHaveAttribute("referrerpolicy", "no-referrer");
  expect(frame.srcdoc).toContain("document.title='Local'");
  expect(api.calls("getQuillsPublicHelpCenterScript")[0]?.credentials).toBe(
    "omit",
  );
});
it("disables script requests for a signed-in viewer, denied access, or unsupported browser", () => {
  const anonymous = { kind: "anonymous" as const };
  const id = "workspace_test_1";
  expect(scriptRequest(id, anonymous, true).param.workspace).toBe("");
  supported();
  expect(scriptRequest("", anonymous, true).param.workspace).toBe("");
  expect(scriptRequest(id, anonymous, false).param.workspace).toBe("");
  expect(
    scriptRequest(id, { kind: "user", id: "u1" }, true).param.workspace,
  ).toBe("");
});
