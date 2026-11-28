import type { ReactElement } from "react";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
import { ForwardParseWarning } from "./forward-parse-warning";
const team = {
  workspaceId: "w1",
  viewer: { kind: "user" as const, id: "u1" },
  permissions: {
    read: true,
    create: true,
    update: true,
    delete: true,
    manageSettings: false,
  },
};
const wrap = (element: ReactElement) => (
  <TeamRuntimeProvider value={team}>{element}</TeamRuntimeProvider>
);
function render(element: ReactElement) {
  const view = renderComponent(wrap(element));
  const rerender = view.rerender;
  return { ...view, rerender: (next: ReactElement) => rerender(wrap(next)) };
}

it("sets a forwarded email's requester without clearing fields on failure", async () => {
  const api = mockApi();
  api.fail();
  const view = render(
    <ForwardParseWarning workspaceId="w1" conversationId="c1" />,
  );
  const email = view.getByRole("textbox", { name: "customer@company.com" });
  fireEvent.change(email, { target: { value: "ada@example.test" } });
  fireEvent.click(view.getByRole("button", { name: /set requester/i }));
  await waitFor(() => expect(api.calls()).toHaveLength(1));
  expect(new URL(api.calls()[0].url).pathname).toBe(
    "/api/quills/w1/conversations/c1/requester",
  );
  expect(await api.calls()[0].clone().json()).toEqual({
    email: "ada@example.test",
  });
  await waitFor(() =>
    expect(view.getAllByRole("alert").length).toBeGreaterThan(1),
  );
  expect(email).toHaveValue("ada@example.test");
});

it("explains an invalid requester email without sending a request", async () => {
  const api = mockApi();
  const view = render(
    <ForwardParseWarning workspaceId="w1" conversationId="c1" />,
  );
  const email = view.getByRole("textbox", { name: "customer@company.com" });
  fireEvent.change(email, { target: { value: "invalid" } });
  fireEvent.click(view.getByRole("button", { name: /set requester/i }));
  await waitFor(() => expect(email).toHaveAttribute("aria-invalid", "true"));
  expect(email).toHaveAccessibleDescription("Check the format of this value.");
  expect(api.calls()).toHaveLength(0);
});
