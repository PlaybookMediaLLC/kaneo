import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { client } from "../../../api/client";
import {
  Badge,
  Button,
  SettingsCard,
  SettingsRow,
  SettingsSection,
  toast,
} from "../../../ui/upstream";
import { SpamBlockToolbar, type BlockKind } from "./spam-block-toolbar";

export interface SpamBlocksSectionProps {
  workspaceId: string;
}

/** Anti-spam IP/CIDR, email domain, and visitor blocklist management (#320). */
export function SpamBlocksSection({ workspaceId }: SpamBlocksSectionProps) {
  const { t } = useTranslation("quills");
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);

  const queryKey = ["quills", workspaceId, "support", "spam-blocks"] as const;
  const list = useQuery({
    queryKey,
    queryFn: async () => {
      try {
        const res = await client["quills"][":workspaceId"]["support"][
          "spam-blocks"
        ].$get({ param: { workspaceId }, query: {} });
        if (!res.ok) return { items: [] };
        return res.json();
      } catch {
        return { items: [] };
      }
    },
  });

  const addBlock = async (entry: {
    kind: BlockKind;
    value: string;
    reason?: string;
  }) => {
    setSaving(true);
    try {
      const res = await client["quills"][":workspaceId"]["support"][
        "spam-blocks"
      ].$post({ param: { workspaceId }, json: entry });
      if (!res.ok) {
        toast.error(t("settings-conversations.moderation.blockAddFailed"));
        return false;
      }
      await qc.invalidateQueries({ queryKey });
      return true;
    } finally {
      setSaving(false);
    }
  };

  const removeBlock = async (blockId: string) => {
    const res = await client["quills"][":workspaceId"]["support"][
      "spam-blocks"
    ][":blockId"].$delete({ param: { workspaceId, blockId } });
    if (!res.ok) return void toast.error("Could not remove spam block.");
    await qc.invalidateQueries({ queryKey });
  };

  return (
    <SettingsSection
      title={t("settings-conversations.moderation.blocklistTitle")}
      description={t("settings-conversations.moderation.blocklistDesc")}
    >
      <SettingsCard>
        <SettingsRow title={t("settings-conversations.moderation.addBlock")}>
          <SpamBlockToolbar saving={saving} onAdd={addBlock} />
        </SettingsRow>
        {(list.data?.items ?? []).map((item) => (
          <SettingsRow
            key={item.id}
            title={
              <span className="flex items-center gap-2">
                <Badge variant="outline">{item.kind}</Badge>
                <span className="font-mono text-xs">{item.value}</span>
              </span>
            }
            description={item.reason ?? undefined}
          >
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label={t("settings-conversations.moderation.removeBlock")}
              onClick={() => void removeBlock(item.id)}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </Button>
          </SettingsRow>
        ))}
      </SettingsCard>
    </SettingsSection>
  );
}
