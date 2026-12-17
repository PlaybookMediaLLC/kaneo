import { it, expect } from "vite-plus/test";
import { fireEvent, waitFor } from "@testing-library/react";
import { press } from "../../test/actions";
import { threadActions } from "../../test/thread-actions";
import { renderComponent } from "../../test/render";
import { mockApi } from "../../test/mock-api";
it.each([false, true])(
  "toggles only the viewer's reaction and bookmark, active=%s",
  async (active) => {
    const api = mockApi();
    const view = renderComponent(
      threadActions({
        reactions: [{ emoji: "👍", count: 2, reacted: active }],
        flaggedAt: active ? "2026-01-01T00:00:00Z" : null,
      }),
    );
    press("React");
    const option = view.getByRole("button", { name: /👍/ });
    expect(option).toHaveAttribute("aria-pressed", String(active));
    api.reply({ messageId: "id_test_1", reactions: [] });
    fireEvent.click(option);
    await waitFor(() =>
      expect(
        api.calls(
          active ? "removeQuillsMessageReaction" : "setQuillsMessageReaction",
        ),
      ).toHaveLength(1),
    );
    await waitFor(() => expect(option).toBeEnabled());
    api.reply({ messageId: "id_test_1", flaggedAt: null });
    press(active ? "Remove from saved" : "Save for later");
    await waitFor(() =>
      expect(
        api.calls(active ? "removeQuillsMessageFlag" : "setQuillsMessageFlag"),
      ).toHaveLength(1),
    );
  },
);
