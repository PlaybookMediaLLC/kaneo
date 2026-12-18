import type { ToolClient } from "../register.js";
import { registerQuillsChangelogTools } from "./changelog.js";
import { registerQuillsDirectoryTools } from "./directory.js";
import { registerQuillsFeedbackTools } from "./feedback.js";
import { registerQuillsHelpCenterTools } from "./help-center.js";
import { registerQuillsReleaseTools } from "./releases.js";
import type { RegisterQuillsTool } from "./shared.js";
import { registerQuillsSupportTools } from "./support.js";

// RFC 0003 D14: Quills feedback, support, help-center, changelog, release, and directory tools.
// Each tool calls the teammate REST API with the caller's own credential (a Kaneo API key or
// OAuth/device-flow token). The API checks the workspace, the Quills permission and the key's
// scope, so these tools add no server authority.

export function registerQuillsTools(
  registerTool: RegisterQuillsTool,
  client: ToolClient,
): void {
  const ctx = { registerTool, client };
  registerQuillsFeedbackTools(ctx);
  registerQuillsSupportTools(ctx);
  registerQuillsHelpCenterTools(ctx);
  registerQuillsChangelogTools(ctx);
  registerQuillsReleaseTools(ctx);
  registerQuillsDirectoryTools(ctx);
}
