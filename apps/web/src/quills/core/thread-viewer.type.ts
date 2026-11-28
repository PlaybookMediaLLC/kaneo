export type ThreadViewerState = "viewing" | "replying";

export interface ThreadViewer {
  principalId: string;
  displayName: string | null;
  avatarUrl: string | null;
  state: ThreadViewerState;
  updatedAt: string;
}
