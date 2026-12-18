import { useRef } from "react";
import { useTranslation } from "react-i18next";
import type { GetChangelogEntryResponse } from "../../../api/team/get-changelog-entry";
import { useCreateChangelogEntry } from "../../../hooks/team/use-create-changelog-entry";
import { useUpdateChangelogEntry } from "../../../hooks/team/use-update-changelog-entry";
import { useTeamRuntime } from "../../../team/runtime";
import { toast } from "../../../ui/upstream";
import { isValidCoverUrl, saveBody } from "../save-body";
import { saveProblem } from "../save-problem";
import { useAutosave } from "../use-autosave";

export interface EntryDraft {
  title: string;
  content: string;
  featuredImageUrl: string;
}

export function useEntryAutosave({
  workspaceId,
  entry,
  initialCover,
  text,
  onCreated,
}: {
  workspaceId: string;
  entry: GetChangelogEntryResponse | null;
  initialCover: string;
  text: EntryDraft;
  onCreated: (entry: GetChangelogEntryResponse) => void;
}) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const create = useCreateChangelogEntry(team.viewer);
  const update = useUpdateChangelogEntry(team.viewer);
  // Set before the parent re-renders, so a save right after the create updates the entry.
  const created = useRef<string | null>(null);
  const lastEntryId = useRef<string | null>(entry?.id ?? null);
  const savedCover = useRef(initialCover);
  if (lastEntryId.current !== (entry?.id ?? null)) {
    lastEntryId.current = entry?.id ?? null;
    savedCover.current = initialCover;
  }

  return useAutosave(text, async ({ title, content, featuredImageUrl }) => {
    const id = entry?.id ?? created.current;
    const trimmedCover = featuredImageUrl.trim();
    if (!isValidCoverUrl(trimmedCover)) return false;
    const coverPatch =
      trimmedCover !== savedCover.current ? trimmedCover || null : undefined;
    const json = saveBody(title, content, !id, coverPatch);
    if (!json) return false;
    try {
      if (id) {
        await update.mutateAsync({ param: { workspaceId, entryId: id }, json });
        savedCover.current = trimmedCover;
        return true;
      }
      const made = await create.mutateAsync({
        param: { workspaceId },
        json: {
          ...json,
          content: json.content ?? "",
          publishState: { type: "draft" },
        },
      });
      created.current = made.id;
      savedCover.current = trimmedCover;
      onCreated(made);
      return true;
    } catch (error) {
      const problem = saveProblem(error);
      toast.error(t(problem.key), { description: problem.description });
      throw error;
    }
  });
}
