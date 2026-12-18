import { useState } from "react";
import type { PortalProblem } from "../../core/types";
import { useTranslation } from "react-i18next";
import { useCreateMacro } from "../../hooks/team/use-create-macro";
import { useDeleteMacro } from "../../hooks/team/use-delete-macro";
import { useUpdateMacro } from "../../hooks/team/use-update-macro";
import { useTeamRuntime } from "../../team/runtime";
import { toast } from "../../ui/upstream";
import type { MacroFormPayload } from "./macro-editor-dialog";
import type { Macro } from "./macro-types";

export function useMacroActions(workspaceId: string) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const createMacro = useCreateMacro(viewer);
  const updateMacro = useUpdateMacro(viewer);
  const deleteMacro = useDeleteMacro(viewer);
  const [problem, setProblem] = useState<PortalProblem | null>(null);
  const run = async (
    work: () => Promise<unknown>,
    ok: string,
    fail: string,
  ) => {
    setProblem(null);
    try {
      await work();
      toast.success(ok);
      return true;
    } catch (error) {
      setProblem(error as PortalProblem);
      toast.error(fail);
      return false;
    }
  };
  const update = (macro: Macro, json: Partial<MacroFormPayload>) =>
    run(
      () =>
        updateMacro.mutateAsync({
          param: { workspaceId, macroId: macro.id },
          json,
        }),
      t("support-ops.macros.updated"),
      t("support-ops.macros.saveFailed"),
    );
  return {
    problem,
    clearProblem: () => setProblem(null),
    rename: (macro: Macro, name: string) => update(macro, { name }),
    saving: createMacro.isPending || updateMacro.isPending,
    deleting: deleteMacro.isPending,
    save: (editing: Macro | null, json: MacroFormPayload) =>
      editing
        ? update(editing, json)
        : run(
            () => createMacro.mutateAsync({ param: { workspaceId }, json }),
            t("support-ops.macros.created"),
            t("support-ops.macros.saveFailed"),
          ),
    remove: (macro: Macro) =>
      run(
        () =>
          deleteMacro.mutateAsync({
            param: { workspaceId, macroId: macro.id },
          }),
        t("support-ops.macros.deleted"),
        t("support-ops.macros.deleteFailed"),
      ),
  };
}
