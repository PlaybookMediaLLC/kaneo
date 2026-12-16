import { fireEvent } from "@testing-library/react";
import { it, expect, vi } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { ConversationPicker } from "./conversation-picker";

it("searches conversations, hides stale results and selects the correct ID", async () => {
  const api = mockApi();
  api.reply({
    items: [
      { id: "a", visitorName: "Sam", visibility: "shared" },
      { id: "private", visitorName: "Private", visibility: "private" },
    ],
    hasMore: false,
  });
  api.reply({
    items: [
      {
        id: "b",
        visibility: "shared",
        subject: "Refund please",
        visitorName: "Lee",
      },
    ],
    hasMore: false,
  });
  const onPick = vi.fn();
  const view = renderPage(
    () => <ConversationPicker onClose={vi.fn()} onPick={onPick} />,
    meta,
  );
  await view.findByText("Sam");
  expect(view.queryByText("Private")).toBeNull();
  fireEvent.change(view.getByRole("combobox"), { target: { value: "refund" } });
  expect(view.queryByText("Sam")).toBeNull();
  fireEvent.click(await view.findByRole("option", { name: /Refund please/ }));
  expect(onPick).toHaveBeenCalledWith({ id: "b", name: "Refund please" });
  expect(
    new URL(api.calls("listQuillsConversations")[1].url).searchParams.get(
      "search",
    ),
  ).toBe("refund");
});
