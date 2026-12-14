import { Command } from "effect/cli";
import { widgetInit } from "./init.js";
import { widgetSnippet } from "./snippet.js";
import { widgetVerify } from "./verify.js";

export const widget = Command.make("widget").pipe(
  Command.withDescription(
    "Initialize, inspect, and verify Albus widget embeds from the terminal",
  ),
  Command.withSubcommands([widgetInit, widgetVerify, widgetSnippet]),
);
