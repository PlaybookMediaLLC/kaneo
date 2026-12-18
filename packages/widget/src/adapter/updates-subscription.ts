import { useEffect, useState } from "react";
import type { Api } from "./api.js";

const PATH = "/widget/changelog/subscription";

/**
 * Whether a visitor with a verified address (identified user or verified anonymous contact email)
 * hears about new updates.
 */
export function useUpdatesSubscription(
  api: Api,
  session: number | null,
  canSubscribe: boolean,
  active: boolean,
) {
  const [state, setState] = useState<{
    session: number;
    subscribed: boolean;
  } | null>(null);
  useEffect(() => {
    if (session === null || !canSubscribe || !active) return;
    const controller = new AbortController();
    api
      .request<{ subscribed: boolean }>(
        "GET",
        PATH,
        undefined,
        controller.signal,
      )
      .then(({ subscribed }) => setState({ session, subscribed }))
      // No toggle when the read fails, for example while the changelog tab is off.
      .catch(() => {});
    return () => controller.abort();
  }, [api, session, canSubscribe, active]);
  const subscribed =
    state && state.session === session && canSubscribe
      ? state.subscribed
      : undefined;
  return {
    ...(subscribed !== undefined && { updatesSubscribed: subscribed }),
    ...(session !== null &&
      active && {
        /** Resolves after the API confirms. */
        onSubscribeUpdates: async (next: boolean) => {
          await api.request(next ? "PUT" : "DELETE", PATH);
          setState({ session, subscribed: next });
        },
      }),
  };
}
