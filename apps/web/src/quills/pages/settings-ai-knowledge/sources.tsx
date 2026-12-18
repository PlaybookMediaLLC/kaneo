import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useListWebSources } from "../../hooks/team/use-list-web-sources";
import { useListAssistantDocuments } from "../../hooks/team/use-list-assistant-documents";
import { useListSnippets } from "../../hooks/team/use-list-snippets";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import {
  Button,
  Menu,
  MenuTrigger,
  MenuPopup,
  MenuItem,
  SettingsSection,
  SettingsCard,
  ConfirmDialog,
} from "../../ui/upstream";
import type { Editor, Source } from "./source.type";
import { SourceRow } from "./source-row";
import { SourceEditor } from "./source-editor";
import { useSourceActions } from "./use-source-actions";

function useSources() {
  const { workspaceId, viewer } = useTeamRuntime();
  const input = { param: { workspaceId } };
  const web = useListWebSources(input, viewer);
  const files = useListAssistantDocuments(input, viewer);
  const snippets = useListSnippets({ ...input, query: {} }, viewer);
  const lists = [web, files, snippets];
  const sources: Source[] = [
    ...(web.data?.items ?? []).map((data) => ({ kind: "web" as const, data })),
    ...(files.data?.items ?? []).map((data) => ({
      kind: "file" as const,
      data,
    })),
    ...(snippets.data?.items ?? []).map((data) => ({
      kind: "snippet" as const,
      data,
    })),
  ];
  return {
    sources,
    loading: lists.some((q) => q.isPending),
    problem: lists.find((q) => q.error)?.error,
    retry: () => lists.forEach((q) => void q.refetch()),
  };
}

export function Sources() {
  const { t } = useTranslation("quills");
  const { sources, loading, problem, retry } = useSources();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [target, setTarget] = useState<Source | null>(null);
  const actions = useSourceActions();
  return (
    <SettingsSection
      title={t("ai-knowledge.sources")}
      action={
        <Menu>
          <MenuTrigger render={<Button size="sm" />}>
            {t("ai-knowledge.add")}
          </MenuTrigger>
          <MenuPopup>
            {(["web", "file", "snippet"] as const).map((kind) => (
              <MenuItem key={kind} onClick={() => setEditor(kind)}>
                {t(sourceLabels[kind])}
              </MenuItem>
            ))}
          </MenuPopup>
        </Menu>
      }
    >
      <SettingsCard>
        <TeamStateView
          loading={loading}
          problem={problem}
          onRetry={retry}
          empty={!sources.length}
          emptyDescription={t("ai-knowledge.empty")}
        >
          {sources.map((source) => (
            <SourceRow
              key={source.data.id}
              source={source}
              actions={actions}
              edit={setEditor}
              remove={() => setTarget(source)}
            />
          ))}
        </TeamStateView>
      </SettingsCard>
      {editor && <SourceEditor editor={editor} close={() => setEditor(null)} />}
      <ConfirmDialog
        open={Boolean(target)}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
        title={t("ai-knowledge.removeTitle", { title: target?.data.title })}
        description={t("ai-knowledge.removeDetail")}
        confirmLabel={t("ai-knowledge.remove")}
        pending={actions.pending}
        onConfirm={() => {
          if (target) actions.remove(target, () => setTarget(null));
        }}
      />
    </SettingsSection>
  );
}
const sourceLabels = {
  web: "ai-knowledge.web",
  file: "ai-knowledge.file",
  snippet: "ai-knowledge.snippet",
};
