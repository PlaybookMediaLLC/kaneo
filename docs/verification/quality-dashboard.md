# Engineering Quality Dashboard

> Machine-generated at `2026-12-07T00:05:57.350Z`. Do not hand-edit; regenerate with `node scripts/verification/quality-dashboard.mjs`.

## 1. Measured Guarantees

Backed strictly by executed reports in `.cache/verification/` and `.cache/guardrails/`.

| Check | Status | Timestamp | Evidence |
| --- | --- | --- | --- |
| Registry Validation | **PASS** | 2026-12-07T00:05:46.025Z | 0 error(s) (16 GPs, 18 invariants, 43 routes) |
| Formal Model Checking | **PASS** | 2026-12-07T00:05:46.438Z | 10 model(s), 4629 states explored |
| Architectural Law Enforcement | **PASS** | 2026-12-07T00:05:56.454Z | 0 violation(s), 9514 file(s) scanned |
| Verification Integrity Guard | **PASS** | 2026-12-07T00:05:56.838Z | 0 violation(s), 0 warning(s) |
| Change-Impact Analysis | **PASS** | 2026-12-07T00:05:57.000Z | tier 3, 120 changed file(s), 16 affected golden path(s) |
| AST Mutation Testing | **PASS** | 2026-12-07T00:05:45.528Z | 92.75% overall (64/69 killed, min 80%) |
| Static & Migration Guardrails | **PASS** | 2026-12-06T23:56:46.291Z | 9973 files scanned, 0 regressions, 2175 baselined |
| Web & Widget Bundle Budgets | **NOT_RUN** | — | Not executed in current workspace |
| PostgreSQL EXPLAIN & N+1 Budgets | **PASS** | 2026-12-06T23:03:45.369Z | Measured report present |
| API Endpoint p95 Latency Budgets | **PASS** | 2026-12-06T23:04:08.525Z | Measured report present |

## 2. Inferred Coverage (Registry-Mapped)

Mapped from `verification/*.json`. Registered tests represent inferred coverage until directly executed in CI or locally.

- **Golden Paths**: 16
- **System Invariants**: 18
- **Formal Specifications**: 5
- **Incident Regressions**: 12
- **Mutation Targets**: 6 (min overall score: 80%)
- **Unique Registered Test Files**: 86
- **Performance Budgets**: 9 SQL EXPLAIN plans, 8 API latency endpoints

| Golden Path | Criticality | Protected Files | Invariants | Specs | Registered Tests |
| --- | --- | ---: | ---: | ---: | ---: |
| `GP-01-auth-bootstrap-registration` | critical | 10 | 5 | 1 | 10 |
| `GP-02-api-keys-and-oauth` | critical | 7 | 3 | 1 | 12 |
| `GP-03-workspace-membership-rbac` | critical | 10 | 4 | 1 | 12 |
| `GP-04-projects-and-columns` | critical | 6 | 3 | 1 | 8 |
| `GP-05-tasks-board-lifecycle` | critical | 8 | 5 | 1 | 8 |
| `GP-06-collaboration-comments-labels-relations` | high | 9 | 4 | 1 | 11 |
| `GP-07-search-notifications-realtime` | critical | 7 | 4 | 1 | 9 |
| `GP-08-billing-subscriptions-entitlements` | critical | 11 | 3 | 1 | 14 |
| `GP-09-instance-admin-audit-webhooks` | critical | 9 | 4 | 1 | 12 |
| `GP-10-quills-rls-and-outbox` | critical | 8 | 4 | 1 | 9 |
| `GP-11-quills-feedback-support-links` | high | 6 | 3 | 1 | 6 |
| `GP-12-quills-releases-privacy-transfer` | high | 6 | 4 | 1 | 7 |
| `GP-13-quills-portal-widget-public` | high | 5 | 3 | 1 | 8 |
| `GP-14-forge-integrations-webhooks-sync` | high | 7 | 2 | 1 | 10 |
| `GP-15-imports-storage-scheduler-plugins` | high | 6 | 3 | 1 | 10 |
| `GP-16-database-migrations-integrity` | critical | 6 | 3 | 1 | 7 |

## 3. Unverified & Known Limitations

- **Legacy Guardrail Baseline Debt**: 2206 total baselined violation(s) across 1894 entry key(s) in `scripts/guardrails/baseline.json`.
- **Checks Not Executed Locally**: Web & Widget Bundle Budgets.
- **External / Environmental Limit**: GitHub branch protection rules, required status check enforcement, and admin bypass policies are configured outside git and cannot be statically verified from checkout files.
- **External / Environmental Limit**: PostgreSQL EXPLAIN budgets, API latency budgets, and Chromium E2E suites require live PostgreSQL/Docker services and are measured in dedicated CI or local perf runs.

### Formal Model Bounds & Assumptions

- **SPEC-01-billing-subscription**: Bounded to 1 workspace, 2 subscription IDs (sub_1, sub_2), 3 webhook events (including duplicate and stale deliveries). *Assumptions*: PostgreSQL transactional claim on billing_event(id) is atomic; webhook signatures are verified at HTTP boundary prior to applyEvent.
- **SPEC-02-instance-admin-safety**: Bounded to 3 user accounts with states {non_existent, user_active, admin_active, admin_banned, deleted}. *Assumptions*: Advisory lock pg_advisory_xact_lock(2026, 1732) serializes all concurrent admin role and deactivation transactions.
- **SPEC-03-quills-job-worker-lease**: Bounded to 1 job, 2 concurrent workers, max 3 retry attempts, monotonic lease tokens 1..3, and 1 external delivery ledger entry. *Assumptions*: FOR UPDATE SKIP LOCKED ensures at most one worker claims a pending job at a time; clock progression triggers lease expiry.
- **SPEC-04-workspace-ownership-transfer**: Bounded to 1 workspace, 3 members (initial owner, candidate member, limited collaborator), and at most 1 pending transfer. *Assumptions*: Workspace row lock serializes transfer confirmation with member removal, banning, and role changes.
- **SPEC-05-label-pending-deletion**: Bounded to 1 workspace root label, 2 tasks, and 2 outbox effects (provider, event). *Assumptions*: PostgreSQL trigger from migration 0074 rejects inserting a task copy while a label_deletion row exists for that (task_id, name).
