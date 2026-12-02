# Attribution and third-party boundaries

This document records upstream open-source attribution, trademark boundaries, and packaging notice requirements for this repository. It is **not a substitute for formal legal counsel or an automated software bill of materials (SBOM)**.

## Upstream and external components

- **Kaneo** — original project <https://github.com/usekaneo/kaneo>, fork at <https://github.com/PlaybookMediaLLC/kaneo>. Licensed under the MIT License (`Copyright (c) 2024 Andrej Acevski`; see root [`LICENSE`](../LICENSE) and [`NOTICE`](../NOTICE)). Retain the original copyright and permission notice in source trees and all packaged distributions. Product-specific modifications live in Playbook-owned modules and migrations so upstream work remains distinguishable.
- **Agent Orchestrator / Orchestrator.inc** — <https://github.com/OrchestratorInc/agent-orchestrator>. Its public repository is licensed under the Apache License, Version 2.0. We do **not** modify, bundle, or relabel its desktop or daemon application; founders install the official release independently and integrate through public GitHub issue intake. Orchestrator's separate private cloud submodule is excluded and never redistributed. If a source pin or downstream binary distribution is added later, preserve its Apache-2.0 license, `NOTICE`, and modification disclosures.
- **Adapted Quackback modules** — workspace-scoped feedback, portal, widget, and support modules under `apps/api/src/database/quills/` and `apps/api/src/quills/` are adapted locally (provenance tracked in [`apps/api/src/database/quills/README.md`](../apps/api/src/database/quills/README.md)); the upstream repository is not a runtime dependency.
- **UserJot** — product/UX reference only. No UserJot code, icons, copy, trademarks, or visual assets are included or licensed through this project.

## Branding and commercial terms

A permissive open-source license does **not** grant permission to imply endorsement, reuse upstream trademarks, or copy third-party logos.

- Original Playbook Media product branding is configured in [`branding/config.json`](../branding/config.json) (currently **Quills**, operated by **Playbook Interactive Media, LLC**) with SHA-256-verified visual assets audited in [`branding/asset-review.json`](../branding/asset-review.json) and enforced by `pnpm branding:check` and `pnpm branding:release`.
- Hosted-service commercial terms and privacy notices live in [`apps/web/public/terms/index.html`](../apps/web/public/terms/index.html) and [`apps/web/public/privacy/index.html`](../apps/web/public/privacy/index.html) and apply alongside — never in place of — upstream open-source licenses.
- Literal upstream `"Kaneo"` attribution belongs in root [`NOTICE`](../NOTICE), this file (`docs/attribution.md`), and [`apps/web/public/terms/index.html`](../apps/web/public/terms/index.html). Customer-facing Mintlify guides under `apps/docs/` use product-neutral wording so `brandMarkdown` and `pnpm branding:check` remain clean across brand reconfigurations.

## Packaging and redistribution checklist

1. Keep root [`LICENSE`](../LICENSE) and [`NOTICE`](../NOTICE) accurate and current. `scripts/branding/prepare-package.mjs` automatically copies root `NOTICE` (alongside each package's `LICENSE` and branded `README.md`) into staged `.cache/npm/<package>` builds.
2. Inspect pinned runtime dependencies, fonts, and icon packs in `pnpm-lock.yaml` before publishing containers or npm artifacts.
3. Never remove upstream copyright or license notices when updating customer-facing branding.
4. Never include or claim redistribution rights for Orchestrator's separate private cloud submodule.
5. Validate model-provider terms (Anthropic, OpenAI, or user-configured OpenAI-compatible endpoints) for the intended local or hosted deployment.

See [upstream policy](upstream-policy.md).
