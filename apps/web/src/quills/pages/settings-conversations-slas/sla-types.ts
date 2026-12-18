import type { ListSlaPoliciesResponse } from "../../api/team/list-sla-policies";

export type SlaPolicy = ListSlaPoliciesResponse["items"][number];
