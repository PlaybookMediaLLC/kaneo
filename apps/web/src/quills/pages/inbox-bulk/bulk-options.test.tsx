import { waitFor } from "@testing-library/react";
import { it, expect, vi } from "vite-plus/test";
import { renderQuillsHook, teamElement } from "../../test/render";
import { mockApi } from "../../test/mock-api";
import { useBulkOptions } from "./bulk-options";

it("searches only principals on demand and supports a reversible assignment", async () => {
  const api = mockApi();
  api.reply({ items: [{ id: "p1", name: "Ada" }] });
  const run = vi.fn();
  const { result } = renderQuillsHook(
    () =>
      useBulkOptions(
        {
          kind: "tickets",
          menu: "assign",
          canDelete: false,
          show: vi.fn(),
          run,
        },
        " Ada ",
      ),
    { wrapper: ({ children }) => teamElement(<>{children}</>) },
  );
  await waitFor(() =>
    expect(result.current.options.map((o) => o.id)).toEqual(["none", "p1"]),
  );
  expect(api.calls()).toHaveLength(1);
  expect(
    new URL(api.calls("listQuillsPrincipals")[0]!.url).searchParams.get(
      "search",
    ),
  ).toBe("Ada");
  result.current.options[1]!.run();
  result.current.options[0]!.run();
  expect(run.mock.calls).toEqual([
    [{ type: "assign", assigneePrincipalId: "p1" }],
    [{ type: "assign", assigneePrincipalId: null }],
  ]);
});
