# KIRO OS — 100-Feature Implementation Plan

**Status:** Proposed. A task is complete only when implementation evidence and acceptance tests exist.

## Wave 0 — Baseline
- [ ] T0001 Inventory architecture, runtime, APIs, agents, storage, receipts, and test commands.
- [ ] T0002 Map R-001–R-100 to existing / partial / absent / experimental.
- [ ] T0003 Define versioned Run, AgentProfile, ActionRequest, ApprovalSnapshot, EvidenceArtifact, and Receipt schemas.
- [ ] T0004 Complete threat model, trust boundaries, permission matrix, and secret-handling rules.
- [ ] T0005 Add baseline integration tests and supported browser/runtime matrix.

## Wave 1 — Policy, approvals, evidence
- [ ] T0101 Central policy engine and per-tool authorization (R-041).
- [ ] T0102 Canonical immutable approval snapshots (R-043).
- [ ] T0103 Bind approval to exact diff/evidence digests (R-055).
- [ ] T0104 Append-only run event journal and timeline (R-053).
- [ ] T0105 Artifact storage with digest of actual bytes (R-052).
- [ ] T0106 Evidence graph identifiers and relationship queries (R-051).
- [ ] T0107 Evidence completeness policy evaluation (R-056).
- [ ] T0108 Secret redaction and audit-safe diagnostics (R-046).

## Wave 2 — Receipt authenticity and audit
- [ ] T0201 Canonical receipt v2 schema and migration rules (R-044, R-058).
- [ ] T0202 Signing-key lifecycle and signed receipt creation (R-044).
- [ ] T0203 Offline CLI verification for signatures, hashes, and legacy receipts (R-045, R-057).
- [ ] T0204 Verification dashboard with valid/invalid/unverifiable states (R-045).
- [ ] T0205 Test command, environment, exit status, and output digest evidence (R-054).
- [ ] T0206 Read-only audit mode with revocable access (R-060).
- [ ] T0207 Retention controls and deletion audit records (R-059).
- [ ] T0208 SBOM and source-to-artifact provenance (R-048, R-049).

## Wave 3 — Agent orchestration
- [ ] T0301 Agent profile schema, validation, versioning, permissions (R-003).
- [ ] T0302 Bounded dependency scheduler and parallel execution (R-006).
- [ ] T0303 Retry classification, cancellation, self-healing limits (R-004).
- [ ] T0304 Agent debate and structured disagreement records (R-005).
- [ ] T0305 Dynamic agent creation preview and approval (R-001).
- [ ] T0306 Agent registry and trusted package installation (R-002).
- [ ] T0307 Concurrency scaling and evidence-backed scorecards (R-008, R-010).
- [ ] T0308 Swarm visualization from actual events (R-007).
- [ ] T0309 Scoped memory sharing and provenance (R-009).

## Wave 4 — Browser and WebVM
- [ ] T0401 Isolated browser sessions and safe defaults (R-011, R-020).
- [ ] T0402 Permission-mediated DOM and screenshot adapters (R-012, R-013).
- [ ] T0403 Multi-tab ownership and session isolation (R-014).
- [ ] T0404 Record/review/replay browser actions (R-015).
- [ ] T0405 Form preview and explicit submit confirmation (R-016).
- [ ] T0406 Source-linked research evidence (R-019).
- [ ] T0407 Encrypted local browser vault (R-018).
- [ ] T0408 Page change monitoring (R-017).
- [ ] T0409 WebVM snapshot lifecycle and quotas (R-021).
- [ ] T0410 Opt-in persistent filesystem and reset controls (R-023).
- [ ] T0411 VM network policy, resource monitoring, isolation (R-027, R-028).
- [ ] T0412 Validated distro and dev-environment templates (R-022, R-029).
- [ ] T0413 Import/export validation and terminal multiplexing (R-024, R-030).

## Wave 5 — Developer workflow
- [ ] T0501 Editor with workspace scope and save state (R-031).
- [ ] T0502 Git graph from repository history (R-033).
- [ ] T0503 Multi-agent review with source references (R-032).
- [ ] T0504 Diff-based conflict resolution and refactoring (R-034, R-037).
- [ ] T0505 Codebase knowledge graph with language support disclosure (R-036).
- [ ] T0506 Bug reproduction and test generation (R-038).
- [ ] T0507 Safe API explorer with redaction (R-039).
- [ ] T0508 Versioned project templates and generated-file report (R-040).
- [ ] T0509 Documentation generation with provenance labels (R-035).

## Wave 6 — Offline AI and UX
- [ ] T0601 Local model discovery and management (R-061).
- [ ] T0602 Ollama connection validation and model switching (R-062).
- [ ] T0603 Repeatable model benchmark harness (R-063).
- [ ] T0604 WebGPU capability detection (R-064).
- [ ] T0605 Policy-based model routing (R-065).
- [ ] T0606 Token forecasting, per-agent budgets, hard stops (R-066, R-067).
- [ ] T0607 Offline queue with explicit reconnect policy (R-068).
- [ ] T0608 Local embedding search and inspectable context compression (R-069, R-070).
- [ ] T0609 Command center and notifications from live state (R-071, R-078).
- [ ] T0610 Visual workflow builder and validated agent canvas (R-072, R-073).
- [ ] T0611 Collaboration and role-based workspaces (R-074, R-075).
- [ ] T0612 Command bar, keyboard shortcuts, accessible themes (R-076, R-077, R-079, R-080).

## Wave 7 — Integrations and deployment
- [ ] T0701 GitHub PR preparation with approval before external writes (R-081).
- [ ] T0702 GitHub Actions status and run evidence (R-082).
- [ ] T0703 GitLab provider adapter (R-083).
- [ ] T0704 VS Code handoff (R-084).
- [ ] T0705 MCP registry with trust and permission manifests (R-085).
- [ ] T0706 Authenticated webhook intake and replay protection (R-086).
- [ ] T0707 Explicit external Docker bridge (R-087).
- [ ] T0708 Deployment plan, preview, and rollback workflows (R-088–R-090).

## Wave 8 — Advanced capabilities
- [ ] T0801 Autonomous project decomposition with budgets and approval gates (R-091).
- [ ] T0802 Workflow improvement recommendations without silent mutation (R-092).
- [ ] T0803 Isolated digital-twin simulation and architecture comparison (R-093, R-094).
- [ ] T0804 Property-based testing from declared invariants (R-095).
- [ ] T0805 Allowlisted chaos testing in disposable environments (R-096).
- [ ] T0806 Multi-model comparison with preserved disagreement (R-097).
- [ ] T0807 Opt-in privacy-preserving analytics (R-098).
- [ ] T0808 Source-to-release verifiable build pipeline (R-099).
- [ ] T0809 Versioned plugin SDK and permission sandbox (R-100).

## Wave 9 — Release readiness
- [ ] T0901 Run unit, integration, security, migration, offline, and E2E suites.
- [ ] T0902 Verify consequential actions pass policy and approval controls.
- [ ] T0903 Verify receipt claims against actual events and artifacts.
- [ ] T0904 Test offline paths with network disabled.
- [ ] T0905 Run accessibility and supported-browser checks.
- [ ] T0906 Document feature status, limitations, setup, permissions, rollback.
- [ ] T0907 Produce release evidence bundle and signed release receipt.
- [ ] T0908 Update README and docs only for verified capabilities.

## Release gates
A wave is complete only when acceptance tests pass, security boundaries are reviewed, failures and resource limits are tested, docs match behavior, and evidence is attached. The existence of these specification files does not mean the 100 features are implemented.
