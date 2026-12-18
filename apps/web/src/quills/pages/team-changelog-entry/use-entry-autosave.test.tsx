import { act, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createChangelogEntryFixture } from "../../api/team/create-changelog-entry.fixture";
import { getChangelogEntryFixture } from "../../api/team/get-changelog-entry.fixture";
import { updateChangelogEntryFixture } from "../../api/team/update-changelog-entry.fixture";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { inTeam } from "../team-member/member.fixture";
import { type EntryDraft, useEntryAutosave } from "./use-entry-autosave";

const stored = getChangelogEntryFixture.ok({
  id: "changelog_1",
  title: "Stored",
  content: "Body",
  featuredImageUrl: "https://cdn.example.com/old.png",
});

describe("useEntryAutosave", () => {
  it("skips saving while the cover URL is invalid and patches once valid", async () => {
    const api = mockApi();
    const initial: EntryDraft = {
      title: "Stored",
      content: "Body",
      featuredImageUrl: "https://cdn.example.com/old.png",
    };

    const view = renderQuillsHook(
      ({ text }: { text: EntryDraft }) =>
        useEntryAutosave({
          workspaceId: "workspace_test_1",
          entry: stored,
          initialCover: initial.featuredImageUrl,
          text,
          onCreated: () => undefined,
        }),
      {
        initialProps: { text: initial },
        wrapper: ({ children }) => inTeam(children),
      },
    );

    view.rerender({
      text: { ...initial, featuredImageUrl: "ftp://invalid.example.com/a.png" },
    });
    expect(await act(() => view.result.current.flush())).toBe(false);
    expect(api.calls("updateQuillsChangelogEntry")).toHaveLength(0);

    api.reply(
      updateChangelogEntryFixture.ok({
        id: "changelog_1",
        featuredImageUrl: "https://cdn.example.com/new.png",
      }),
    );
    view.rerender({
      text: { ...initial, featuredImageUrl: "https://cdn.example.com/new.png" },
    });
    expect(await act(() => view.result.current.flush())).toBe(true);
    expect(
      await api.calls("updateQuillsChangelogEntry")[0]!.json(),
    ).toMatchObject({
      featuredImageUrl: "https://cdn.example.com/new.png",
    });
  });

  it("creates a new draft entry and forwards it to onCreated", async () => {
    const api = mockApi();
    const onCreated = vi.fn();
    const created = createChangelogEntryFixture.ok({ id: "changelog_new" });
    api.reply(created);

    const view = renderQuillsHook(
      ({ text }: { text: EntryDraft }) =>
        useEntryAutosave({
          workspaceId: "workspace_test_1",
          entry: null,
          initialCover: "",
          text,
          onCreated,
        }),
      {
        initialProps: {
          text: { title: "", content: "", featuredImageUrl: "" },
        },
        wrapper: ({ children }) => inTeam(children),
      },
    );

    view.rerender({
      text: {
        title: "Spring release",
        content: "- New cover cards",
        featuredImageUrl: "https://cdn.example.com/hero.png",
      },
    });
    await act(() => view.result.current.flush());
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(created));
    expect(await api.calls("createQuillsChangelogEntry")[0]!.json()).toEqual({
      title: "Spring release",
      content: "- New cover cards",
      featuredImageUrl: "https://cdn.example.com/hero.png",
      publishState: { type: "draft" },
    });
  });
});
