import { act } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { renderQuillsHook } from "../../test/render";
import { mockApi } from "../../test/mock-api";
import { useEmailTemplateEditor } from "./use-email-template-editor";
it("sends the same template with the selected recipient for a test email", async () => {
  const api = mockApi();
  api.reply({ html: "<p>Sent</p>" });
  const view = renderQuillsHook(
    () => useEmailTemplateEditor({ workspaceId: "w1", brandName: "Acme" }),
    {},
  );
  act(() => view.result.current.setTestTo(" ada@example.test "));
  await act(() => view.result.current.handleSendTest());
  expect(new URL(api.calls()[0].url).pathname).toBe(
    "/api/quills/w1/settings/email-templates/send-test",
  );
  expect(await api.calls()[0].clone().json()).toMatchObject({
    brand: { name: "Acme" },
    mode: "blocks",
    to: "ada@example.test",
  });
  expect(view.result.current.previewHtml).toBe("<p>Sent</p>");
  expect(view.result.current.status?.kind).toBe("success");
});
