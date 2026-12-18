import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldBan, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { client } from "../../../api/client";
import {
  Badge,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SettingsCard,
  SettingsRow,
  SettingsSection,
  toast,
} from "../../../ui/upstream";

type BlockKind = "email_domain" | "ip_cidr" | "visitor_principal";

const BLOCK_PLACEHOLDER: Record<BlockKind, string> = {
  email_domain: "spam-domain.example",
  ip_cidr: "203.0.113.10/32",
  visitor_principal: "principal_01...",
};

function AddSpamBlockForm({
  saving,
  onAdd,
}: {
  saving: boolean;
  onAdd: (entry: {
    kind: BlockKind;
    value: string;
    reason?: string;
  }) => Promise<boolean>;
}) {
  const { t } = useTranslation("quills");
  const [kind, setKind] = useState<BlockKind>("email_domain");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");

  const submit = async () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    const ok = await onAdd({
      kind,
      value: trimmed,
      ...(reason.trim() ? { reason: reason.trim() } : {}),
    });
    if (ok) {
      setValue("");
      setReason("");
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={kind}
        onValueChange={(v) => {
          if (v) setKind(v as BlockKind);
        }}
      >
        <SelectTrigger className="w-36" aria-label="Spam block kind">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="email_domain">Email domain</SelectItem>
          <SelectItem value="ip_cidr">IP / CIDR</SelectItem>
          <SelectItem value="visitor_principal">Visitor ID</SelectItem>
        </SelectContent>
      </Select>
      <Input
        className="w-48"
        aria-label="Spam block value"
        placeholder={BLOCK_PLACEHOLDER[kind]}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <Input
        className="w-40"
        aria-label="Spam block reason"
        placeholder={t("settings-conversations.moderation.blockReason", {
          defaultValue: "Reason (optional)",
        })}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <Button
        type="button"
        size="sm"
        disabled={saving || !value.trim()}
        onClick={() => void submit()}
      >
        <ShieldBan className="size-3.5" aria-hidden="true" />
        {t("settings-conversations.moderation.blockAction", {
          defaultValue: "Block",
        })}
      </Button>
    </div>
  );
}

/** Anti-spam IP/CIDR, email domain, and visitor blocklist management (#320). */
export function SpamBlocksSection({ workspaceId }: { workspaceId: string }) {
  const { t } = useTranslation("quills");
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);

  const queryKey = ["quills", workspaceId, "support", "spam-blocks"] as const;
  const list = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await client["quills"][":workspaceId"]["support"][
        "spam-blocks"
      ].$get({ param: { workspaceId }, query: {} });
      if (!res.ok) throw new Error("Failed to load spam blocks");
      return res.json();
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
        toast.error(
          t("settings-conversations.moderation.blockAddFailed", {
            defaultValue: "Could not add spam block.",
          }),
        );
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
      title={t("settings-conversations.moderation.blocklistTitle", {
        defaultValue: "Blocked senders, domains & IPs",
      })}
      description={t("settings-conversations.moderation.blocklistDesc", {
        defaultValue:
          "Block abusive IP addresses, email domains, or visitors across widget and inbound email.",
      })}
    >
      <SettingsCard>
        <SettingsRow
          title={t("settings-conversations.moderation.addBlock", {
            defaultValue: "Add block rule",
          })}
        >
          <AddSpamBlockForm saving={saving} onAdd={addBlock} />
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
              aria-label={t("settings-conversations.moderation.removeBlock", {
                defaultValue: "Remove block",
              })}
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
