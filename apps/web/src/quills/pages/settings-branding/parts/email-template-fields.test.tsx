import { fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { EmailTemplateFields } from "./email-template-fields";
it("shows only the active mode and passes raw HTML edits back to the controller", () => {
  const change = vi.fn();
  const props = {
    mode: "html" as const,
    baseId: "test",
    heading: "Hi",
    body: "Body",
    buttonLabel: "View",
    buttonUrl: "https://example.test",
    htmlBody: "<p>Hi</p>",
    setHeading: vi.fn(),
    setBody: vi.fn(),
    setButtonLabel: vi.fn(),
    setButtonUrl: vi.fn(),
    setHtmlBody: change,
  };
  const view = renderComponent(<EmailTemplateFields {...props} />);
  expect(view.queryByLabelText("Heading")).toBeNull();
  fireEvent.change(view.getByLabelText("Custom HTML"), {
    target: { value: "<p>Edited</p>" },
  });
  expect(change).toHaveBeenCalledWith("<p>Edited</p>");
  view.rerender(<EmailTemplateFields {...props} mode="blocks" />);
  expect(view.getByLabelText("Heading")).toHaveValue("Hi");
  expect(view.queryByLabelText("Custom HTML")).toBeNull();
});
