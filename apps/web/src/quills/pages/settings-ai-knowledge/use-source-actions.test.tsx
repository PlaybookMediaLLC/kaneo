import { act, waitFor } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook, teamElement } from "../../test/render";
import { addWebSourceFixture } from "../../api/team/add-web-source.fixture";
import { useSourceActions } from "./use-source-actions";
it("disables a page and requests a refresh in its own workspace", async () => {
  const api = mockApi();
  api.reply({});
  api.reply({});
  const { result } = renderQuillsHook(() => useSourceActions(), {
    wrapper: ({ children }) => teamElement(<>{children}</>, {}, "w1"),
  });
  const data = addWebSourceFixture.ok({ enabled: true });
  act(() => result.current.toggle({ kind: "web", data }, false));
  await waitFor(() =>
    expect(api.calls("setQuillsWebSourceEnabled")).toHaveLength(1),
  );
  expect(await api.calls()[0]!.json()).toEqual({ enabled: false });
  act(() => result.current.refresh(data.id));
  await waitFor(() =>
    expect(api.calls("refreshQuillsWebSource")).toHaveLength(1),
  );
  expect(new URL(api.calls()[1]!.url).pathname).toContain("/quills/w1/");
});
