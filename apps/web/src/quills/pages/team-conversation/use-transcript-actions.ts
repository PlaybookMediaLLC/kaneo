import type { ExportConversationTranscriptResponse } from "../../api/team/export-conversation-transcript";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useExportConversationTranscript } from "../../hooks/team/use-export-conversation-transcript";
import {
  copyToClipboard,
  toast,
  useCommandPaletteStore,
} from "../../ui/upstream";
import { downloadTranscript } from "./download-transcript";

export interface TranscriptSource {
  workspaceId: string;
  conversationId: string;
}

type Action = "pdf" | "markdown" | "copy";
async function deliver(
  action: Action,
  data: ExportConversationTranscriptResponse,
  t: (key: string) => string,
) {
  try {
    if (action === "copy") {
      if (!(await copyToClipboard(data.content))) {
        toast.error(t("team-conversations.transcript.copyFailed"));
        return;
      }
    } else {
      downloadTranscript(data);
    }
    if (data.truncated)
      toast.warning(t("team-conversations.transcript.truncated"));
    else
      toast.success(
        action === "copy"
          ? t("team-conversations.transcript.copied")
          : t("team-conversations.transcript.ready"),
      );
  } catch {
    toast.error(t("team-conversations.transcript.failed"));
  }
}

function actionItems(
  run: (action: Action) => void,
  t: (key: string) => string,
) {
  return [
    {
      value: "export-pdf",
      label: t("team-conversations.transcript.pdf"),
      onRun: () => run("pdf"),
    },
    {
      value: "export-markdown",
      label: t("team-conversations.transcript.markdown"),
      onRun: () => run("markdown"),
    },
    {
      value: "copy-markdown",
      label: t("team-conversations.transcript.copy"),
      onRun: () => run("copy"),
    },
  ];
}

export function useTranscriptActions(source?: TranscriptSource) {
  const { t } = useTranslation("quills");
  const { mutate, reset, isPending } = useExportConversationTranscript();
  const pending = useRef(false);
  const workspaceId = source?.workspaceId;
  const conversationId = source?.conversationId;
  const actions = useMemo(() => {
    if (!workspaceId || !conversationId) return [];
    const current = () =>
      useCommandPaletteStore.getState().transcriptActions === items;
    const run = (action: Action) => {
      if (!current() || pending.current) return;
      pending.current = true;
      mutate(
        {
          param: { workspaceId, conversationId },
          query: { format: action === "pdf" ? "pdf" : "markdown" },
        },
        {
          onSuccess: async (data) => {
            if (!current()) return;
            await deliver(action, data, t);
          },
          onError: (problem) => {
            if (current())
              toast.error(
                problem.kind === "conflict"
                  ? t("team-conversations.transcript.tooLarge")
                  : t("team-conversations.transcript.failed"),
              );
          },
          onSettled: () => {
            pending.current = false;
            reset();
          },
        },
      );
    };
    const items = actionItems(run, t);
    return items;
  }, [workspaceId, conversationId, mutate, reset, t]);
  useLayoutEffect(() => {
    if (!actions.length) return;
    useCommandPaletteStore.setState({ transcriptActions: actions });
    return () => {
      if (useCommandPaletteStore.getState().transcriptActions === actions)
        useCommandPaletteStore.setState({ transcriptActions: undefined });
    };
  }, [actions]);
  return { actions, isPending };
}
