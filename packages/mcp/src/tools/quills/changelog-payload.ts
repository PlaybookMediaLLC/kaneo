type PublishStatus = "draft" | "scheduled" | "published";

type PublishState =
  | { type: "draft" }
  | { type: "scheduled"; publishAt: string }
  | { type: "published"; publishAt?: string };

export function buildPublishState(
  status: PublishStatus,
  publishAt: string | undefined,
  notify: boolean | undefined,
): { state: PublishState } | { error: string } {
  if (status === "draft") {
    if (publishAt !== undefined) {
      return { error: "publishAt cannot be set when status is 'draft'" };
    }
    return { state: { type: "draft" } };
  }
  if (status === "scheduled") {
    if (!publishAt) {
      return { error: "publishAt is required when status is 'scheduled'" };
    }
    return { state: { type: "scheduled", publishAt } };
  }
  if (notify === undefined) {
    return {
      error:
        "notify (true or false) is required when publishing a changelog entry",
    };
  }
  return {
    state: { type: "published", ...(publishAt !== undefined && { publishAt }) },
  };
}

export type ChangelogUpdateFields = {
  title?: string | undefined;
  content?: string | undefined;
  status?: PublishStatus | undefined;
  publishAt?: string | undefined;
  displayDate?: string | null | undefined;
  notify?: boolean | undefined;
  addLinkedPostIds?: string[] | undefined;
  removeLinkedPostIds?: string[] | undefined;
  categoryIds?: string[] | undefined;
  segmentIds?: string[] | undefined;
};

/** The PATCH body for quills_update_changelog, or the first validation error. */
export function buildChangelogUpdate(
  fields: ChangelogUpdateFields,
): { payload: Record<string, unknown> } | { error: string } {
  const { status, publishAt, notify, addLinkedPostIds, removeLinkedPostIds } =
    fields;
  if (publishAt !== undefined && status === undefined) {
    return { error: "status is required when publishAt is provided" };
  }
  let publishState: PublishState | undefined;
  if (status !== undefined) {
    const built = buildPublishState(status, publishAt, notify);
    if ("error" in built) return built;
    publishState = built.state;
  }
  if (addLinkedPostIds?.length && removeLinkedPostIds?.length) {
    const removeSet = new Set(removeLinkedPostIds);
    if (addLinkedPostIds.some((postId) => removeSet.has(postId))) {
      return {
        error: "addLinkedPostIds and removeLinkedPostIds cannot overlap",
      };
    }
  }
  const payload = Object.fromEntries(
    Object.entries({
      title: fields.title,
      content: fields.content,
      publishState,
      displayDate: fields.displayDate,
      notify,
      addLinkedPostIds,
      removeLinkedPostIds,
      categoryIds: fields.categoryIds,
      segmentIds: fields.segmentIds,
    }).filter(([, value]) => value !== undefined),
  );
  if (Object.keys(payload).length === 0) {
    return { error: "Provide at least one field to update" };
  }
  return { payload };
}
