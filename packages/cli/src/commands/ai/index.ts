import { Command } from "effect/cli";
import { aiConnectors } from "./connectors.js";
import { aiEvals } from "./evals.js";
import { aiGuidance } from "./guidance.js";
import { aiSkills } from "./skills.js";

export const ai = Command.make("ai").pipe(
  Command.withDescription(
    "Manage AI assistant skills, guidance rules, evals, and MCP connectors",
  ),
  Command.withSubcommands([aiSkills, aiGuidance, aiEvals, aiConnectors]),
);
