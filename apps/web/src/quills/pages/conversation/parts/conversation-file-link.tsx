import { useState } from "react";
import { useTranslation } from "react-i18next";
import { getMyConversationFile } from "../../../api/support/get-my-conversation-file";
import { openDownload } from "../../../core/open-download";
import { Button } from "../../../ui/upstream";

export interface ConversationFileLinkProps {
  workspaceId: string;
  conversationId: string;
  fileId: string;
  name: string;
}

/** A file of a team reply. A click asks for a short-lived download URL and opens it. */
export function ConversationFileLink(props: ConversationFileLinkProps) {
  const { t } = useTranslation("quills");
  const [state, setState] = useState<"idle" | "opening" | "failed">("idle");
  const open = async () => {
    setState("opening");
    try {
      await openDownload(
        async () =>
          (
            await getMyConversationFile({
              param: {
                workspace: props.workspaceId,
                conversationId: props.conversationId,
                fileId: props.fileId,
              },
            })
          ).downloadUrl,
      );
      setState("idle");
    } catch {
      setState("failed");
    }
  };
  return (
    <>
      <Button
        type="button"
        variant="link"
        size="xs"
        disabled={state === "opening"}
        onClick={() => void open()}
        className="h-auto whitespace-normal p-0 text-start font-normal underline"
      >
        {t("conversation.attachment", { name: props.name })}
      </Button>
      {state === "failed" ? (
        <span role="alert"> {t("conversation.attachmentFailed")}</span>
      ) : null}
    </>
  );
}
