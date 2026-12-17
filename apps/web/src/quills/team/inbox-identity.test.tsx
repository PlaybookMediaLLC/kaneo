import { waitFor } from "@testing-library/react";
import { it, expect } from "vite-plus/test";
import { listPrincipalsFixture } from "../api/team/list-principals.fixture";
import { mockApi } from "../test/mock-api";
import { renderComponent, teamElement } from "../test/render";
import { useTeamRuntime } from "./runtime";
import { useListPrincipals } from "../hooks/team/use-list-principals";
import { useGetWorkspaceContext } from "../hooks/team/use-get-workspace-context";
import { inboxIdentity } from "./inbox-identity";

function Identity() {
  const team = useTeamRuntime();
  const roster = useListPrincipals(
    { param: { workspaceId: team.workspaceId }, query: { limit: "100" } },
    team.viewer,
  );
  const identity = inboxIdentity(team, roster);
  const { people } = identity;
  const myPrincipalId = identity.resolve(
    useGetWorkspaceContext(identity.input, team.viewer),
  );
  return (
    <output>
      {people.length}:{myPrincipalId ?? "unknown"}
    </output>
  );
}

const me = {
  id: "principal_1",
  name: "Ellis",
  userId: "user_test_1",
  role: "member",
  createdAt: "2026-01-01T00:00:00.000Z",
  avatarUrl: null,
};

it("uses the first page without asking for context if the viewer is there", async () => {
  const api = mockApi();
  api.reply(listPrincipalsFixture.ok({ items: [me], nextOffset: 100 }));
  const view = renderComponent(teamElement(<Identity />));
  expect(await view.findByText("1:principal_1")).toBeVisible();
  expect(api.calls()).toHaveLength(1);
});

it.each([
  ["another user", "wrong", "workspace_test_1", 200],
  ["another workspace", me.userId, "wrong", 200],
  ["denied access", me.userId, "workspace_test_1", 403],
] as const)(
  "rejects viewer identity on %s",
  async (_, userId, workspaceId, status) => {
    const api = mockApi();
    api.reply(
      listPrincipalsFixture.ok({
        items: [{ ...me, userId: "another" }],
        nextOffset: 100,
      }),
    );
    api.reply(
      { actor: { userId, workspaceId, principalId: "foreign" } },
      status,
    );
    const view = renderComponent(teamElement(<Identity />));
    await waitFor(() => {
      expect(api.calls("getQuillsWorkspaceContext")).toHaveLength(1);
      expect(view.queryClient.isFetching()).toBe(0);
    });
    expect(view.getByRole("status")).toHaveTextContent("1:unknown");
    expect(api.calls("listQuillsPrincipals")).toHaveLength(1);
  },
);
