import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import type { ToolClient } from "../register.js";

export type RegisterQuillsTool = <S extends z.ZodObject>(
  name: string,
  config: {
    description: string;
    inputSchema: S;
    annotations?: { readOnlyHint?: boolean };
  },
  callback: (args: z.output<S>) => Promise<CallToolResult>,
) => unknown;

export type QuillsToolContext = {
  registerTool: RegisterQuillsTool;
  client: ToolClient;
};

export const readOnly = { annotations: { readOnlyHint: true } } as const;

/** A Kaneo or Quills ID: no slash or dot, so it cannot leave its path segment. */
export const id = (what: string) =>
  z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[A-Za-z0-9_-]+$/, `Expected a ${what} ID`)
    .describe(`${what} ID`);

export const workspaceId = id("Workspace");

/** Distinct non-empty array of safe IDs with a bounded maximum. */
export const uniqueIdArray = (what: string, max: number) =>
  z
    .array(id(what))
    .min(1)
    .max(max)
    .refine(
      (ids) => new Set(ids).size === ids.length,
      `Each ${what} ID can appear only once`,
    );

/** Distinct array of safe IDs (may be empty) with a bounded maximum. */
export const clearableIdArray = (what: string, max: number) =>
  z
    .array(id(what))
    .max(max)
    .refine(
      (ids) => new Set(ids).size === ids.length,
      `Each ${what} ID can appear only once`,
    );

/** Where you heard a customer's request; the post history and the audit log record it. */
export const source = z
  .enum(["call", "meeting", "email", "chat", "other"])
  .optional()
  .describe("Where you heard it: call, meeting, email, chat or other");

export const page = {
  limit: z.number().int().min(1).max(100).optional().describe("At most 100"),
  offset: z.number().int().min(0).max(100_000).optional(),
};

export const query = (
  values: Record<string, string | number | boolean | undefined>,
) => {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(values))
    if (value !== undefined) qs.set(key, String(value));
  const text = qs.toString();
  return text ? `?${text}` : "";
};

export const quillsPath = (ws: string, path: string) =>
  `/api/quills/${encodeURIComponent(ws)}${path}`;

export const postPath = (ws: string, postId: string, rest = "") =>
  quillsPath(ws, `/posts/${encodeURIComponent(postId)}${rest}`);

export const conversationPath = (
  ws: string,
  conversationId: string,
  rest = "",
) =>
  quillsPath(ws, `/conversations/${encodeURIComponent(conversationId)}${rest}`);
