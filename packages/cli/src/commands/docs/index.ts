import { Command } from "effect/cli";
import { docsImport } from "./import.js";

export const docs = Command.make("docs").pipe(
  Command.withDescription("Import and manage documentation sources"),
  Command.withSubcommands([docsImport]),
);
