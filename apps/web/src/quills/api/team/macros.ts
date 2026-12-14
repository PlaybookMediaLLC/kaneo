import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const listEndpoint = client["quills"][":workspaceId"]["macros"].$get;
const createEndpoint = client["quills"][":workspaceId"]["macros"].$post;
const updateEndpoint =
  client["quills"][":workspaceId"]["macros"][":macroId"].$patch;
const deleteEndpoint =
  client["quills"][":workspaceId"]["macros"][":macroId"].$delete;
const applyEndpoint =
  client["quills"][":workspaceId"]["macros"][":macroId"]["apply"].$post;

export type ListMacrosRequest = InferRequestType<typeof listEndpoint>;
export type ListMacrosResponse = InferResponseType<typeof listEndpoint, 200>;
export type CreateMacroRequest = InferRequestType<typeof createEndpoint>;
export type CreateMacroResponse = InferResponseType<typeof createEndpoint, 200>;
export type UpdateMacroRequest = InferRequestType<typeof updateEndpoint>;
export type UpdateMacroResponse = InferResponseType<typeof updateEndpoint, 200>;
export type DeleteMacroRequest = InferRequestType<typeof deleteEndpoint>;
export type DeleteMacroResponse = InferResponseType<typeof deleteEndpoint, 200>;
export type ApplyMacroRequest = InferRequestType<typeof applyEndpoint>;
export type ApplyMacroResponse = InferResponseType<typeof applyEndpoint, 200>;

export type Macro = ListMacrosResponse["items"][number];
export type MacroScope = Macro["scope"];
export type MacroAction = Macro["actions"][number];
export type MacroActionInput = NonNullable<
  CreateMacroRequest["json"]["actions"]
>[number];

async function execute<T>(run: () => Promise<Response>): Promise<T> {
  try {
    const response = await run();
    if (!response.ok) throw await toPortalProblem(response, "teammate", false);
    return (await response.json()) as T;
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error) {
      throw error;
    }
    throw networkPortalProblem();
  }
}

export const listMacrosKey = (input: ListMacrosRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "listMacros", input);

export function listMacros(
  input: ListMacrosRequest,
): Promise<ListMacrosResponse> {
  return execute<ListMacrosResponse>(() => listEndpoint(input));
}

export const listMacrosQuery = (input: ListMacrosRequest, viewer: Viewer) =>
  queryOptions<ListMacrosResponse, PortalProblem>({
    queryKey: listMacrosKey(input, viewer),
    queryFn: () => listMacros(input),
  });

export function createMacro(
  input: CreateMacroRequest,
): Promise<CreateMacroResponse> {
  return execute<CreateMacroResponse>(() => createEndpoint(input));
}

export function updateMacro(
  input: UpdateMacroRequest,
): Promise<UpdateMacroResponse> {
  return execute<UpdateMacroResponse>(() => updateEndpoint(input));
}

export function deleteMacro(
  input: DeleteMacroRequest,
): Promise<DeleteMacroResponse> {
  return execute<DeleteMacroResponse>(() => deleteEndpoint(input));
}

export function applyMacro(
  input: ApplyMacroRequest,
): Promise<ApplyMacroResponse> {
  return execute<ApplyMacroResponse>(() => applyEndpoint(input));
}
