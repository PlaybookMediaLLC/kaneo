import { useState } from "react";
import type { GetReplyFollowUpsResponse } from "../../api/team/get-reply-follow-ups";
import { useUpdateReplyFollowUps } from "../../hooks/team/use-update-reply-follow-ups";
import { useTeamRuntime } from "../../team/runtime";
import {
  toMacroActionDraft,
  toMacroActionInput,
} from "../settings-conversations-macros/macro-helpers";
import type { MacroActionInput } from "../settings-conversations-macros/macro-types";
import { followUpInput, followUpView } from "./follow-up-actions";

import type { FollowUpEditorProps } from "./parts/follow-up-editor";
function completeAction(a: MacroActionInput | null): a is MacroActionInput {
  if (!a || a.type !== "set_attribute") return Boolean(a);
  if (typeof a.value === "string") return Boolean(a.value.trim());
  return !Array.isArray(a.value) || a.value.length > 0;
}

function usePresetLibrary(initial: GetReplyFollowUpsResponse) {
  const { viewer, workspaceId } = useTeamRuntime();
  const mutation = useUpdateReplyFollowUps(viewer);
  // Hold the edit's original revision across background refetches.
  const [config, setConfig] = useState(initial);
  const presets = config.presets.map((p) => ({
    name: p.name,
    actions: p.actions.map(followUpInput),
  }));
  function save(
    next: typeof presets,
    defaultName: string | null,
    after?: () => void,
  ) {
    mutation.mutate(
      {
        param: { workspaceId },
        json: { version: config.version, presets: next, defaultName },
      },
      {
        onSuccess: (saved) => {
          setConfig(saved);
          after?.();
        },
      },
    );
  }
  function upsert(
    name: string,
    actions: MacroActionInput[],
    after: () => void,
  ) {
    const preset = { name, actions };
    const next = presets.some((p) => p.name === name)
      ? presets.map((p) => (p.name === name ? preset : p))
      : [...presets, preset];
    save(next, config.defaultName, after);
  }
  return {
    config,
    presets,
    save,
    upsert,
    saving: mutation.isPending,
    problem: mutation.error,
  };
}

export function useFollowUpEditor(props: FollowUpEditorProps) {
  const library = usePresetLibrary(props.config);
  const { config, presets, save } = library;
  const [selected, setSelected] = useState(props.initialName ?? "");
  const [name, setName] = useState(selected);
  const [draft, setDraft] = useState(() =>
    props.actions.map(toMacroActionDraft),
  );
  const actions = draft.map(toMacroActionInput).filter(completeAction);
  const valid = actions.length === draft.length;
  const trimmed = name.trim();
  const existing = config.presets.some((p) => p.name === trimmed);
  const duplicate = existing && selected !== trimmed;
  const full = !existing && config.presets.length >= config.maxPresets;
  function choose(next: string) {
    setSelected(next);
    setName(next);
    setDraft(
      config.presets
        .find((p) => p.name === next)
        ?.actions.map(toMacroActionDraft) ?? [],
    );
  }
  return {
    ...library,
    selected,
    choose,
    name,
    setName,
    draft,
    setDraft,
    valid,
    existing,
    full,
    duplicate,
    canSave: valid && !duplicate && !full && Boolean(trimmed && actions.length),
    use: () => props.onUse(actions.map(followUpView)),
    savePreset: () =>
      library.upsert(trimmed, actions, () => setSelected(trimmed)),
    setDefault: (next: string | null) => save(presets, next),
    remove: (target: string) =>
      save(
        presets.filter((p) => p.name !== target),
        config.defaultName === target ? null : config.defaultName,
        () => {
          if (selected === target) choose("");
        },
      ),
  };
}
