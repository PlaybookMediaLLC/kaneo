import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { HelpScriptEditor } from "./help-script-editor";
it("disables installation until verification and can remove code after revocation", async () => {
  const onSave = vi.fn();
  const view = renderComponent(
    <HelpScriptEditor
      workspaceId="ws"
      script="old"
      savedDomain="gone.acme.org"
      onSave={onSave}
    />,
  );
  expect(view.getByText(/Verify a dedicated/)).toBeInTheDocument();
  expect(view.getByRole("textbox")).toHaveAttribute("readonly");
  fireEvent.click(view.getByRole("button", { name: "Remove saved script" }));
  await waitFor(() =>
    expect(onSave).toHaveBeenCalledWith({
      customJs: "",
      customJsDomain: undefined,
    }),
  );
});
it("counts UTF-8 bytes and binds the save to the domain under review", async () => {
  const onSave = vi.fn();
  const view = renderComponent(
    <HelpScriptEditor
      workspaceId="ws"
      domain="docs.acme.org"
      script=""
      savedDomain={null}
      onSave={onSave}
    />,
  );
  expect(view.getByRole("link")).toHaveAttribute(
    "href",
    "https://docs.acme.org/portal/ws/hc?preview=1",
  );
  const input = view.getByRole("textbox");
  const submit = view.getByRole("button", { name: "Save script" });
  fireEvent.change(input, { target: { value: "é".repeat(5121) } });
  fireEvent.click(submit);
  await view.findByRole("alert");
  expect(onSave).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: "document.title='test'" } });
  fireEvent.click(submit);
  await waitFor(() =>
    expect(onSave).toHaveBeenCalledWith({
      customJs: "document.title='test'",
      customJsDomain: "docs.acme.org",
    }),
  );
});
