import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Link2, ShieldOff } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { client } from "../../../api/client";
import { useTeamRuntime } from "../../../team/runtime";
import { PanelSection } from "../../../ui/inbox/panel-section";
import { Button, toast } from "../../../ui/upstream";

function useMagicLinks(workspaceId: string, conversationId: string) {
  const qc = useQueryClient();
  const [mintedUrl, setMintedUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const queryKey = [
    "quills",
    workspaceId,
    "conversations",
    conversationId,
    "access-links",
  ] as const;

  const links = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await client["quills"][":workspaceId"]["conversations"][
        ":conversationId"
      ]["access-links"].$get({ param: { workspaceId, conversationId } });
      return res.ok ? res.json() : { items: [] };
    },
  });

  const createLink = async () => {
    setBusy(true);
    try {
      const res = await client["quills"][":workspaceId"]["conversations"][
        ":conversationId"
      ]["access-links"].$post({
        param: { workspaceId, conversationId },
        json: {},
      });
      if (!res.ok) {
        toast.error("Could not create magic link.");
        return;
      }
      const body = await res.json();
      setMintedUrl(body.url);
      await qc.invalidateQueries({ queryKey });
    } finally {
      setBusy(false);
    }
  };

  const revokeLink = async (linkId: string) => {
    const res = await client["quills"][":workspaceId"]["access-links"][
      ":linkId"
    ]["revoke"].$post({ param: { workspaceId, linkId } });
    if (res.ok) await qc.invalidateQueries({ queryKey });
  };

  const activeItems = (links.data?.items ?? []).filter((l) => !l.revokedAt);
  return { mintedUrl, busy, activeItems, createLink, revokeLink };
}

/** Teammate Magic Links view/create/revoke control for zero-login customer access (#313). */
export function MagicLinksSection({
  workspaceId,
  conversationId,
}: {
  workspaceId: string;
  conversationId: string;
}) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const { mintedUrl, busy, activeItems, createLink, revokeLink } =
    useMagicLinks(workspaceId, conversationId);

  return (
    <PanelSection
      title={t("team-conversations.magicLinks.title", {
        defaultValue: "Customer magic links",
      })}
    >
      <div className="space-y-2 text-xs">
        {team.permissions.update ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="w-full"
            disabled={busy}
            onClick={() => void createLink()}
          >
            <Link2 className="size-3.5" aria-hidden="true" />
            {t("team-conversations.magicLinks.create", {
              defaultValue: "Create magic link",
            })}
          </Button>
        ) : null}
        {mintedUrl ? (
          <div className="flex items-center gap-1 rounded border border-border bg-muted/40 p-1.5">
            <span className="min-w-0 flex-1 truncate font-mono text-[11px]">
              {mintedUrl}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label="Copy magic link"
              onClick={() => {
                void navigator.clipboard?.writeText(mintedUrl);
                toast.success("Magic link copied");
              }}
            >
              <Copy className="size-3" aria-hidden="true" />
            </Button>
          </div>
        ) : null}
        {activeItems.map((link) => (
          <div
            key={link.id}
            className="flex items-center justify-between gap-2 text-muted-foreground"
          >
            <span className="truncate">
              Expires {new Date(link.expiresAt).toLocaleDateString()}
            </span>
            {team.permissions.update ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-label="Revoke magic link"
                onClick={() => void revokeLink(link.id)}
              >
                <ShieldOff className="size-3" aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        ))}
      </div>
    </PanelSection>
  );
}
