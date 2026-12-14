import { Effect, Option } from "effect";
import { JqFlag } from "../cli/global-flags.js";
import { applyJq } from "../jq/apply-jq.js";
import { redactDeep } from "../render/redact.js";
import type { Ui } from "../render/ui.js";
import { emit } from "./emit.js";
import { Output } from "./output.js";

export const emitNdjson = Effect.fnUntraced(function* <A>(
  items: ReadonlyArray<A>,
  renderHuman: (ui: Ui, items: ReadonlyArray<A>) => ReadonlyArray<string>,
  ndjson = true,
) {
  const safeItems = redactDeep(items);
  if (!ndjson) {
    return yield* emit(safeItems, renderHuman);
  }
  const output = yield* Output;
  const jq = Option.flatten(yield* Effect.serviceOption(JqFlag));
  if (Option.isSome(jq)) {
    for (const item of safeItems) {
      yield* output.out(yield* applyJq(jq.value, item));
    }
    return;
  }
  for (const item of safeItems) {
    yield* output.out(`${JSON.stringify(item)}\n`);
  }
});
