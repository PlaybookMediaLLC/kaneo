import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  deleteRetentionPolicy,
  downloadPrivacyAccessRequest,
  listPrivacyRequests,
  listRetentionPolicies,
  upsertRetentionPolicy,
  type RetentionAction,
  type RetentionChannel,
} from "../../ui/upstream";

import { toast } from "../../ui/upstream";

import type { RetentionSectionProps } from "./parts/retention-section";
function parseDays(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > 3650) return null;
  return parsed;
}

export function useRetentionSection({
  workspaceId,
  locked,
}: RetentionSectionProps) {
  const { t } = useTranslation("quills");
  const queryClient = useQueryClient();

  const [expanded, setExpanded] = useState(false);
  const [channel, setChannel] = useState<RetentionChannel>("all");
  const [action, setAction] = useState<RetentionAction>("delete");
  const [closedAfterDays, setClosedAfterDays] = useState("90");
  const [spamAfterDays, setSpamAfterDays] = useState("30");
  const [softDeletedAfterDays, setSoftDeletedAfterDays] = useState("30");
  const [aiLogsAfterDays, setAiLogsAfterDays] = useState("90");

  const policies = useQuery({
    queryKey: ["quills", workspaceId, "privacy", "retention-policies"],
    queryFn: () => listRetentionPolicies(workspaceId),
    enabled: !locked && expanded,
  });

  const requests = useQuery({
    queryKey: ["quills", workspaceId, "privacy", "requests"],
    queryFn: () => listPrivacyRequests(workspaceId),
    enabled: !locked && expanded,
  });

  const savePolicy = useMutation({
    mutationFn: () =>
      upsertRetentionPolicy(workspaceId, {
        channel,
        action,
        closedAfterDays: parseDays(closedAfterDays),
        spamAfterDays: parseDays(spamAfterDays),
        softDeletedAfterDays: parseDays(softDeletedAfterDays),
        aiLogsAfterDays: parseDays(aiLogsAfterDays),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["quills", workspaceId, "privacy", "retention-policies"],
      });
      toast.success(t("settings-product.privacy.retentionSaved"));
    },
    onError: () => {
      toast.error(t("settings-product.privacy.retentionFailed"));
    },
  });

  const removePolicy = useMutation({
    mutationFn: (policyId: string) =>
      deleteRetentionPolicy(workspaceId, policyId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["quills", workspaceId, "privacy", "retention-policies"],
      });
      toast.success(t("settings-product.privacy.retentionRemoved"));
    },
    onError: () => {
      toast.error(t("settings-product.privacy.retentionFailed"));
    },
  });

  const handleDownload = async (requestId: string) => {
    try {
      const res = await downloadPrivacyAccessRequest(workspaceId, requestId);
      window.open(res.url, "_blank", "noopener,noreferrer");
    } catch {
      toast.error(t("settings-product.privacy.downloadFailed"));
    }
  };

  return {
    t,
    expanded,
    setExpanded,
    channel,
    setChannel,
    action,
    setAction,
    closedAfterDays,
    setClosedAfterDays,
    spamAfterDays,
    setSpamAfterDays,
    softDeletedAfterDays,
    setSoftDeletedAfterDays,
    aiLogsAfterDays,
    setAiLogsAfterDays,
    policies,
    requests,
    savePolicy,
    removePolicy,
    handleDownload,
  };
}
