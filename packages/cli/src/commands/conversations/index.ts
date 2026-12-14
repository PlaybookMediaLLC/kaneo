import { Command } from "effect/cli";
import { conversationsGet } from "./get.js";
import { conversationsSearch } from "./search.js";

export const conversations = Command.make("conversations").pipe(
  Command.withDescription("Search and inspect support conversations"),
  Command.withSubcommands([conversationsSearch, conversationsGet]),
);
