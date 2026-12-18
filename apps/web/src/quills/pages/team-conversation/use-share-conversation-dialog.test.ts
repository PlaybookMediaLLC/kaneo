import { waitFor } from "@testing-library/react";
import { createElement, Fragment, type ReactNode } from "react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook, teamElement } from "../../test/render";
import { useShareDialogState } from "./use-share-conversation-dialog";

const wrapper = ({ children }: { children: ReactNode }) =>
  teamElement(createElement(Fragment, null, children));

it("excludes self from candidate share targets and merges workspace teams", async () => {
  const api = mockApi();
  api.reply({ items: [] });
  api.reply({ teams: [{ id: "t1", name: "Support" }] });
  const view = renderQuillsHook(
    () =>
      useShareDialogState(
        {
          workspaceId: "w1",
          conversationId: "c1",
          open: true,
          people: [
            {
              id: "p1",
              userId: "u1",
              name: "Me",
              avatarUrl: null,
              role: "admin",
              createdAt: "2026-01-01T00:00:00.000Z",
            },
            {
              id: "p2",
              userId: "u2",
              name: "Grace",
              avatarUrl: null,
              role: "member",
              createdAt: "2026-01-01T00:00:00.000Z",
            },
          ],
          myPrincipalId: "p1",
        },
        "Failed",
        "Team",
      ),
    { wrapper },
  );
  await waitFor(() =>
    expect(view.result.current.candidateItems).toEqual([
      { value: "principal:p2", label: "Grace" },
      { value: "team:t1", label: "Team: Support" },
    ]),
  );
});
