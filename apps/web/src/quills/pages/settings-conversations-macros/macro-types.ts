import type { CreateMacroRequest } from "../../api/team/create-macro";
import type { ListMacrosResponse } from "../../api/team/list-macros";

export type Macro = ListMacrosResponse["items"][number];
export type MacroScope = Macro["scope"];
export type MacroAction = Macro["actions"][number];
export type MacroActionInput = NonNullable<
  CreateMacroRequest["json"]["actions"]
>[number];
