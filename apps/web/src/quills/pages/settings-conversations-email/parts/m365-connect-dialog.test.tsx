import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { M365ConnectDialog } from "./m365-connect-dialog";

it("submits optional tenantId and mailboxPath via PortalForm", async () => {
  const onConnect = vi.fn();
  const view = renderComponent(
    <M365ConnectDialog
      open
      onOpenChange={vi.fn()}
      loading={false}
      onConnect={onConnect}
    />,
  );
  fireEvent.change(view.getByPlaceholderText("common"), {
    target: { value: "contoso-tenant" },
  });
  fireEvent.change(
    view.getByPlaceholderText("/me or /users/support@contoso.com"),
    { target: { value: "/users/support@contoso.com" } },
  );
  fireEvent.click(view.getByRole("button", { name: "Connect Microsoft 365" }));
  await waitFor(() =>
    expect(onConnect).toHaveBeenCalledWith({
      tenantId: "contoso-tenant",
      mailboxPath: "/users/support@contoso.com",
    }),
  );
});
