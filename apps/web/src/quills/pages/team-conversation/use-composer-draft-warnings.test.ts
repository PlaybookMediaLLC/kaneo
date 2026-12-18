import { waitFor } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { useComposerDraftWarnings } from "./use-composer-draft-warnings";

it("returns empty warnings when not replying or draft is short", () => {
  const api = mockApi();
  const view = renderQuillsHook(
    () => useComposerDraftWarnings("w1", "c1", "hi", true),
    {},
  );
  expect(view.result.current).toEqual([]);
  expect(api.calls()).toHaveLength(0);
});

it("fetches draft warnings after debounce for longer replies", async () => {
  const api = mockApi();
  api.reply({
    warnings: [{ kind: "missing_attachment", message: "Forgot attachment?" }],
  });
  const view = renderQuillsHook(
    () =>
      useComposerDraftWarnings(
        "w1",
        "c1",
        "Please see the attached screenshot.",
        true,
      ),
    {},
  );
  await waitFor(() =>
    expect(view.result.current).toEqual([
      { kind: "missing_attachment", message: "Forgot attachment?" },
    ]),
  );
});
