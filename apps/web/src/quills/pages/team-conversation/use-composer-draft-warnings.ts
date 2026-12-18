import { useEffect, useState } from "react";
import { client } from "../../api/client";

export interface DraftWarning {
  kind: string;
  message: string;
}

export function useComposerDraftWarnings(
  workspaceId: string,
  conversationId: string,
  text: string,
  replying: boolean,
): DraftWarning[] {
  const [draftWarnings, setDraftWarnings] = useState<DraftWarning[]>([]);

  useEffect(() => {
    const draft = text.trim();
    if (!replying || draft.length < 12) {
      setDraftWarnings([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void client["quills"][":workspaceId"]["conversations"][":conversationId"][
        "check-draft"
      ]
        .$post({
          param: { workspaceId, conversationId },
          json: { draft },
        })
        .then(async (res) => {
          if (!res.ok || cancelled) return;
          const body = await res.json();
          if (!cancelled) setDraftWarnings(body.warnings ?? []);
        })
        .catch(() => {});
    }, 500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [text, replying, workspaceId, conversationId]);

  return draftWarnings;
}
