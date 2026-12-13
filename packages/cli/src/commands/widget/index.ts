import { Command } from "effect/cli";
import { widgetInit } from "./init.js";
import { widgetVerify } from "./verify.js";

export const widget = Command.make("widget").pipe(
  Command.withDescription(
    "Initialize and verify Albus widget embeds from the terminal",
  ),
  Command.withSubcommands([widgetInit, widgetVerify]),
);
