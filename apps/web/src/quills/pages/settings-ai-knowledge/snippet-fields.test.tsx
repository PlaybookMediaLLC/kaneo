import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderComponent, teamElement } from "../../test/render";
import { SourceEditor } from "./source-editor";

it("defaults answers to team-only and requires a nonblank question", async () => {
  const api = mockApi();
  const close = vi.fn();
  api.reply({});
  const view = renderComponent(
    teamElement(<SourceEditor editor="snippet" close={close} />),
  );
  expect(await view.findByRole("combobox")).toHaveTextContent("Team only");
  const input = view.getByLabelText("Question");
  fireEvent.change(input, { target: { value: "  " } });
  fireEvent.change(view.getByLabelText("Answer"), {
    target: { value: "Details" },
  });
  fireEvent.click(view.getByRole("button", { name: "Save source" }));
  expect(await view.findByRole("alert")).toBeVisible();
  expect(api.calls()).toHaveLength(0);
  fireEvent.change(input, { target: { value: "How?" } });
  fireEvent.click(view.getByRole("button", { name: "Save source" }));
  await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
  expect(await api.calls("createQuillsSnippet")[0]!.json()).toMatchObject({
    title: "How?",
    content: "Details",
    audience: "team",
  });
});
