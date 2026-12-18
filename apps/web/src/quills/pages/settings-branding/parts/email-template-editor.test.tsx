import { fireEvent } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { EmailTemplateEditor } from "./email-template-editor";
it("renders returned HTML only in a sandboxed preview and keeps the draft after an error", async () => {
  const api = mockApi();
  api.reply({ brands: [] });
  api.reply({ html: "<p>Preview</p>" });
  const view = renderComponent(
    <EmailTemplateEditor workspaceId="w1" brandName="Acme" />,
  );
  fireEvent.change(view.getByLabelText("Subject"), {
    target: { value: "Changed" },
  });
  fireEvent.click(view.getByRole("button", { name: "Update preview" }));
  const frame = await view.findByTitle("Live email preview");
  expect(frame).toHaveAttribute("sandbox", "");
  expect(frame).toHaveAttribute("srcdoc", "<p>Preview</p>");
  api.fail();
  fireEvent.click(view.getByRole("button", { name: "Update preview" }));
  expect(await view.findByRole("alert")).toHaveTextContent(
    "Could not render email preview.",
  );
  expect(view.getByLabelText("Subject")).toHaveValue("Changed");
});
