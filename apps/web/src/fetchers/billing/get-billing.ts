import { client } from "@kaneo/libs";
import type { InferResponseType } from "hono/client";
import { HttpError } from "@/lib/http-error";

export type BillingAiReplies = {
  included: number | null;
  used?: number;
  overageRemaining: number;
  byokExempt: boolean;
};

export type BillingAiCreditLedgerEntry = {
  id: string;
  delta: number;
  reason: string;
  referenceId?: string | null;
  externalEventId?: string | null;
  createdAt: string;
};

type BaseGetBillingResponse = InferResponseType<
  (typeof client)["billing"][":workspaceId"]["$get"],
  200
>;

export type GetBillingResponse = BaseGetBillingResponse & {
  memberLimit?: number | null;
  aiReplies?: BillingAiReplies;
  aiCreditLedger?: BillingAiCreditLedgerEntry[];
};

export async function getBilling(
  workspaceId: string,
): Promise<GetBillingResponse> {
  const response = await client.billing[":workspaceId"].$get({
    param: { workspaceId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return (await response.json()) as GetBillingResponse;
}
