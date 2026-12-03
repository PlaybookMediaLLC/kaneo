export interface ArchiveNativeMapping {
  projects: Record<string, string>;
  tasks: Record<string, string>;
  teams: Record<string, string>;
}

export function requiredMapping(
  mapping: Record<string, string>,
  key: string,
  kind: string,
): string {
  const target = Object.hasOwn(mapping, key) ? mapping[key] : undefined;
  if (!target) throw new Error(`Explicit ${kind} mapping required for ${key}`);
  return target;
}

function remapLinkEndpoint(
  type: unknown,
  id: unknown,
  mapping: ArchiveNativeMapping,
): unknown {
  if (type === "task")
    return requiredMapping(mapping.tasks, String(id), "task");
  if (type === "project") {
    return requiredMapping(mapping.projects, String(id), "project");
  }
  return id;
}

/** Remaps native Kaneo project/task/team references on an archive row before import. */
export function remapArchiveNativeRefs(
  name: string,
  row: Record<string, unknown>,
  mapping: ArchiveNativeMapping,
): void {
  if (name === "board_projects") {
    row.project_id = requiredMapping(
      mapping.projects,
      String(row.project_id),
      "project",
    );
    return;
  }
  if (name === "post_tasks") {
    row.task_id = requiredMapping(mapping.tasks, String(row.task_id), "task");
    return;
  }
  if (name === "teams" && row.kaneo_team_id) {
    row.kaneo_team_id = requiredMapping(
      mapping.teams,
      String(row.kaneo_team_id),
      "team",
    );
    return;
  }
  if (name === "work_item_link") {
    row.source_id = remapLinkEndpoint(row.source_type, row.source_id, mapping);
    row.target_id = remapLinkEndpoint(row.target_type, row.target_id, mapping);
    return;
  }
  if (name === "verified_releases") {
    if (row.task_ids !== undefined && row.task_ids !== null) {
      if (
        !Array.isArray(row.task_ids) ||
        !row.task_ids.every((id) => typeof id === "string")
      ) {
        throw new Error(
          "verified_releases.task_ids must be an array of strings",
        );
      }
      row.task_ids = [
        ...new Set(
          row.task_ids.map((id) => requiredMapping(mapping.tasks, id, "task")),
        ),
      ];
    }
    row.shipped_refs = [];
  }
}
