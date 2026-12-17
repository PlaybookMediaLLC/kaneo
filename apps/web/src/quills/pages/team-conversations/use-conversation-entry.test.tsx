import { act, waitFor } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { TeamRuntimeProvider } from "../../team/runtime";
import { renderComponent } from "../../test/render";
import { readContext } from "./conversation-list";
import { useConversationEntry } from "./use-conversation-entry";

const search = {
  compose: true,
  to: "customer@example.test",
  cc: "copy@example.test",
  bcc: "copy2@example.test",
  subject: "Follow up",
  body: "<strong>Draft</strong>",
  next: true,
  q: "retain",
};
function Entry() {
  const { composing, draft } = useConversationEntry({
    search,
    context: readContext(search, "queue"),
    loading: false,
    firstId: "conversation_test_1",
  });
  return <span>{composing ? draft?.body : "closed"}</span>;
}

function entry(pending: boolean, update: boolean) {
  return (
    <TeamRuntimeProvider
      value={{
        workspaceId: "workspace_test_1",
        viewer: { kind: "user", id: "user_test_1" },
        permissionsLoading: pending,
        permissions: {
          read: true,
          create: false,
          update,
          delete: false,
          manageSettings: false,
        },
      }}
    >
      <Entry />
    </TeamRuntimeProvider>
  );
}

it.each([true, false])(
  "waits for permissions, then scrubs the draft without opening the next conversation (update=%s)",
  async (update) => {
    const view = renderComponent(entry(true, false));
    await act(async () => {
      await view.router.navigate({ to: ".", search: () => search });
    });
    const length = view.router.history.length;
    expect(view.router.latestLocation.search).toMatchObject(search);
    expect(view.getByText("closed")).toBeInTheDocument();
    view.rerender(entry(false, update));
    await waitFor(() =>
      expect(view.router.latestLocation.search).toEqual(
        update ? { q: "retain", new: true } : { q: "retain" },
      ),
    );
    expect(view.router.history.length).toBe(length);
    expect(view.router.latestLocation.pathname).toBe("/");
    expect(view.getByText(update ? "Draft" : "closed")).toBeInTheDocument();
  },
);
