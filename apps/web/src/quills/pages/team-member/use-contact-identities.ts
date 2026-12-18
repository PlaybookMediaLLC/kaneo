import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { client } from "../../api/client";
import { toast } from "../../ui/upstream";

export type IdentityKind =
  | "email"
  | "external_id"
  | "phone"
  | "slack_id"
  | "github_id";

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

export function useContactIdentities(workspaceId: string, principalId: string) {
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
      try {
        const res = await client["quills"][":workspaceId"]["users"][
          ":principalId"
        ]["identities"].$get({ param: { workspaceId, principalId } });
        return res.ok ? res.json() : { items: [] };
      } catch {
        return { items: [] };
      }
    },
  });
  const duplicates = useQuery({
    queryKey: dupsKey,
    queryFn: async () => {
      try {
        const res = await client["quills"][":workspaceId"]["users"][
          "duplicates"
        ].$get({ param: { workspaceId } });
        return res.ok ? res.json() : { items: [] };
      } catch {
        return { items: [] };
      }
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
