import { getApiUrl } from "@/fetchers/get-api-url";
import { HttpError } from "@/lib/http-error";

export type TaskShareGrant = {
  id: string;
  workspaceId: string;
  projectId: string;
  taskId: string;
  userId: string;
  userName: string | null;
  userEmail: string | null;
  sharedByUserId: string | null;
  createdAt: string;
};

export type SharedTaskSummary = {
  id: string;
  taskId: string;
  workspaceId: string;
  projectId: string;
  projectName: string;
  projectSlug: string;
  columnName: string | null;
  title: string;
  status: string;
  priority: string;
  number: number | null;
  dueDate: string | null;
  assigneeName: string | null;
  sharedByUserId: string | null;
  sharedAt: string;
  updatedAt: string;
};

export type QuillsSharedWithMe = {
  posts: Array<{
    id: string;
    title: string;
    boardId: string;
    sharedAt: string;
  }>;
  tickets: Array<{
    id: string;
    number: number;
    title: string;
    sharedAt: string;
  }>;
  conversations: Array<{
    id: string;
    subject: string | null;
    status: string;
    sharedAt: string;
  }>;
};

export async function listTaskShares(
  taskId: string,
): Promise<TaskShareGrant[]> {
  const response = await fetch(getApiUrl(`/task/${taskId}/shares`), {
    credentials: "include",
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return (await response.json()) as TaskShareGrant[];
}

export async function createTaskShare(
  taskId: string,
  userId: string,
): Promise<TaskShareGrant> {
  const response = await fetch(getApiUrl(`/task/${taskId}/shares`), {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ userId }),
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return (await response.json()) as TaskShareGrant;
}

export async function deleteTaskShare(
  taskId: string,
  userId: string,
): Promise<{ deleted: boolean }> {
  const response = await fetch(getApiUrl(`/task/${taskId}/shares/${userId}`), {
    method: "DELETE",
    credentials: "include",
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return (await response.json()) as { deleted: boolean };
}

export async function listSharedTasks(
  workspaceId: string,
): Promise<SharedTaskSummary[]> {
  const response = await fetch(getApiUrl(`/shared/tasks/${workspaceId}`), {
    credentials: "include",
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return (await response.json()) as SharedTaskSummary[];
}

export async function listQuillsSharedWithMe(
  workspaceId: string,
): Promise<QuillsSharedWithMe> {
  const response = await fetch(
    getApiUrl(`/quills/${workspaceId}/shared-with-me`),
    { credentials: "include" },
  );
  if (!response.ok) throw await HttpError.fromResponse(response);
  return (await response.json()) as QuillsSharedWithMe;
}
