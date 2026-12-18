import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GitMerge, Plus, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { client } from "../../../api/client";
import { useTeamRuntime } from "../../../team/runtime";
import {
  Badge,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  toast,
} from "../../../ui/upstream";

type IdentityKind =
  | "email"
  | "external_id"
  | "phone"
  | "slack_id"
  | "github_id";

function AddIdentityBar({
  onAdd,
}: {
  onAdd: (kind: IdentityKind, value: string) => Promise<boolean>;
}) {
  const [kind, setKind] = useState<IdentityKind>("email");
  const [value, setValue] = useState("");
  return (
    <div className="flex items-center gap-1.5 pt-1">
      <Select value={kind} onValueChange={(v) => setKind(v as IdentityKind)}>
        <SelectTrigger aria-label="Identity type" className="h-8 w-24 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="email">Email</SelectItem>
          <SelectItem value="external_id">External ID</SelectItem>
          <SelectItem value="phone">Phone</SelectItem>
          <SelectItem value="slack_id">Slack</SelectItem>
          <SelectItem value="github_id">GitHub</SelectItem>
        </SelectContent>
      </Select>
      <Input
        aria-label="Identity value"
        className="h-8 flex-1 text-xs"
        placeholder="Add email or ID…"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label="Add linked identity"
        disabled={!value.trim()}
        onClick={async () => {
          if (await onAdd(kind, value.trim())) setValue("");
        }}
      >
        <Plus className="size-3" aria-hidden="true" />
      </Button>
    </div>
  );
}

function DuplicateContactsCard({
  principalId,
  items,
  onMerge,
}: {
  principalId: string;
  items: ReadonlyArray<{
    primaryPrincipalId: string;
    duplicatePrincipalId: string;
    primaryName: string;
    duplicateName: string;
    reason: string;
  }>;
  onMerge: (otherId: string) => void;
}) {
  const { t } = useTranslation("quills");
  if (items.length === 0) return null;
  return (
    <div className="space-y-1.5 rounded-xl border border-border bg-card p-3 text-xs">
      <p className="font-medium">
        {t("team-members.identities.duplicates", {
          defaultValue: "Possible duplicate contacts",
        })}
      </p>
      {items.map((dup) => {
        const otherId =
          dup.primaryPrincipalId === principalId
            ? dup.duplicatePrincipalId
            : dup.primaryPrincipalId;
        const otherName =
          dup.primaryPrincipalId === principalId
            ? dup.duplicateName
            : dup.primaryName;
        return (
          <div
            key={otherId}
            className="flex items-center justify-between gap-2"
          >
            <span className="truncate">
              {otherName} ({dup.reason.replace(/_/g, " ")})
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onMerge(otherId)}
            >
              <GitMerge className="size-3" aria-hidden="true" />
              Merge
            </Button>
          </div>
        );
      })}
    </div>
  );
}

function useContactIdentityMutations(
  workspaceId: string,
  principalId: string,
  identKey: readonly unknown[],
  dupsKey: readonly unknown[],
) {
  const qc = useQueryClient();
  const [lastMergeId, setLastMergeId] = useState<string | null>(null);
  const addIdentity = async (kind: IdentityKind, value: string) => {
    const res = await client["quills"][":workspaceId"]["users"][":principalId"][
      "identities"
    ].$post({ param: { workspaceId, principalId }, json: { kind, value } });
    if (!res.ok) return (void toast.error("Could not link identity."), false);
    await qc.invalidateQueries({ queryKey: identKey });
    return true;
  };
  const removeIdentity = async (identityId: string) => {
    const res = await client["quills"][":workspaceId"]["users"][":principalId"][
      "identities"
    ][":identityId"].$delete({
      param: { workspaceId, principalId, identityId },
    });
    if (!res.ok) return void toast.error("Could not remove identity.");
    await qc.invalidateQueries({ queryKey: identKey });
  };
  const mergeContact = async (otherId: string) => {
    const res = await client["quills"][":workspaceId"]["users"]["merge"].$post({
      param: { workspaceId },
      json: { sourcePrincipalIds: [otherId], targetPrincipalId: principalId },
    });
    if (!res.ok) return void toast.error("Could not merge contact.");
    const body = await res.json();
    setLastMergeId(body.merges?.[0]?.id ?? null);
    toast.success("Contacts merged. You can undo within 30 days.");
    await qc.invalidateQueries({ queryKey: identKey });
    await qc.invalidateQueries({ queryKey: dupsKey });
  };
  const undoMerge = async (mergeId: string) => {
    const res = await client["quills"][":workspaceId"]["users"]["merges"][
      ":mergeId"
    ]["undo"].$post({ param: { workspaceId, mergeId } });
    if (!res.ok) return void toast.error("Could not undo merge.");
    setLastMergeId(null);
    toast.success("Contact merge undone.");
    await qc.invalidateQueries({ queryKey: identKey });
    await qc.invalidateQueries({ queryKey: dupsKey });
  };
  return { lastMergeId, addIdentity, removeIdentity, mergeContact, undoMerge };
}

function useContactIdentities(workspaceId: string, principalId: string) {
  const identKey = [
    "quills",
    workspaceId,
    "users",
    principalId,
    "identities",
  ] as const;
  const dupsKey = ["quills", workspaceId, "users", "duplicates"] as const;
  const identities = useQuery({
    queryKey: identKey,
    queryFn: async () => {
      const res = await client["quills"][":workspaceId"]["users"][
        ":principalId"
      ]["identities"].$get({ param: { workspaceId, principalId } });
      return res.ok ? res.json() : { items: [] };
    },
  });
  const duplicates = useQuery({
    queryKey: dupsKey,
    queryFn: async () => {
      const res = await client["quills"][":workspaceId"]["users"][
        "duplicates"
      ].$get({
        param: { workspaceId },
      });
      return res.ok ? res.json() : { items: [] };
    },
  });
  const mutations = useContactIdentityMutations(
    workspaceId,
    principalId,
    identKey,
    dupsKey,
  );
  return {
    items: identities.data?.items ?? [],
    matchingDups: (duplicates.data?.items ?? []).filter(
      (d) =>
        d.primaryPrincipalId === principalId ||
        d.duplicatePrincipalId === principalId,
    ),
    ...mutations,
  };
}

/** Contact secondary identities, duplicate suggestions, and 30-day reversible merge/undo (#310). */
export function ContactIdentitiesSection({
  workspaceId,
  principalId,
}: {
  workspaceId: string;
  principalId: string;
}) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const state = useContactIdentities(workspaceId, principalId);

  return (
    <section className="grid gap-3">
      <h2 className="text-sm font-medium">
        {t("team-members.identities.title", {
          defaultValue: "Linked identities",
        })}
      </h2>
      <div className="space-y-2 rounded-xl border border-border bg-card p-3 text-xs">
        {state.items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-2"
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <Badge variant="outline">{item.kind}</Badge>
              <span className="truncate font-mono">{item.value}</span>
            </span>
            {team.permissions.update ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-label="Remove identity"
                onClick={() => void state.removeIdentity(item.id)}
              >
                <Trash2 className="size-3" aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        ))}
        {team.permissions.update ? (
          <AddIdentityBar onAdd={state.addIdentity} />
        ) : null}
      </div>
      {state.lastMergeId && team.permissions.update ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void state.undoMerge(state.lastMergeId!)}
        >
          <Undo2 className="size-3.5" aria-hidden="true" />
          {t("team-members.identities.undoMerge", {
            defaultValue: "Undo last merge",
          })}
        </Button>
      ) : null}
      {team.permissions.update ? (
        <DuplicateContactsCard
          principalId={principalId}
          items={state.matchingDups}
          onMerge={(id) => void state.mergeContact(id)}
        />
      ) : null}
    </section>
  );
}
