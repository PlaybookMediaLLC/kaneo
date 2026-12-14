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
  const run = async (
    work: () => Promise<unknown>,
    ok: string,
    fail: string,
  ) => {
    try {
      await work();
      toast.success(ok);
      return true;
    } catch {
      toast.error(fail);
      return false;
    }
  };
  return {
    saving: createMacro.isPending || updateMacro.isPending,
    deleting: deleteMacro.isPending,
    save: (editing: Macro | null, json: MacroFormPayload) =>
      editing
        ? run(
            () =>
              updateMacro.mutateAsync({
                param: { workspaceId, macroId: editing.id },
                json,
              }),
            t("support-ops.macros.updated"),
            t("support-ops.macros.saveFailed"),
          )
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
