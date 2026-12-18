import { useEffect, useState } from "react";
import type { Api } from "./api.js";
import type { MyReleaseUpdate, MyRequestItem } from "../ui/MyRequestsView.js";
import { boardQuery } from "./activity-feed.js";

interface MyRequestsResponse {
  items: MyRequestItem[];
  releases: MyReleaseUpdate[];
}

interface Options {
  api: Api;
  session: number | null;
  identified: boolean;
  active: boolean;
  scopedBoardIds?: readonly string[] | null;
}

/** Fetches the identified visitor's unified "My requests" timeline (#298) when the panel opens. */
export function useWidgetMyRequests({
  api,
  session,
  identified,
  active,
  scopedBoardIds,
}: Options) {
  const [state, setState] = useState<{
    session: number;
    data: MyRequestsResponse;
  } | null>(null);
  const boardState =
    scopedBoardIds === null
      ? "pending"
      : scopedBoardIds && scopedBoardIds.length === 0
        ? "empty"
        : "ready";
  const query = boardState === "ready" ? boardQuery(scopedBoardIds) : "";

  useEffect(() => {
    if (
      session === null ||
      !identified ||
      !active ||
      boardState === "pending"
    ) {
      return;
    }
    if (boardState === "empty") {
      setState({ session, data: { items: [], releases: [] } });
      return;
    }
    const controller = new AbortController();
    api
      .request<MyRequestsResponse>(
        "GET",
        `/widget/my-requests${query}`,
        undefined,
        controller.signal,
      )
      .then((result) => {
        if (controller.signal.aborted) return;
        setState({ session, data: result });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [api, session, identified, active, boardState, query]);

  const current = state?.session === session ? state.data : null;
  if (!current || !identified) return {};
  return {
    myRequests: current.items,
    myReleases: current.releases,
  };
}
