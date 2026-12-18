import { fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { EmailTemplateToolbar } from "./email-template-toolbar";

it("triggers load and save actions when a brand is selected", () => {
  const onLoad = vi.fn();
  const onSave = vi.fn();
  const view = renderComponent(
    <EmailTemplateToolbar
      brands={[{ id: "b1", name: "Acme" }]}
      selectedBrandId="b1"
      setSelectedBrandId={vi.fn()}
      templateKey="welcome"
      setTemplateKey={vi.fn()}
      busy={false}
      onLoad={onLoad}
      onSave={onSave}
    />,
  );
  fireEvent.click(view.getByRole("button", { name: "Load saved" }));
  fireEvent.click(view.getByRole("button", { name: "Save template" }));
  expect(onLoad).toHaveBeenCalledTimes(1);
  expect(onSave).toHaveBeenCalledTimes(1);
});

it("hides brand actions when no brand is selected", () => {
  const view = renderComponent(
    <EmailTemplateToolbar
      brands={[]}
      selectedBrandId=""
      setSelectedBrandId={vi.fn()}
      templateKey="welcome"
      setTemplateKey={vi.fn()}
      busy={false}
      onLoad={vi.fn()}
      onSave={vi.fn()}
    />,
  );
  expect(view.queryByRole("button", { name: "Save template" })).toBeNull();
});
