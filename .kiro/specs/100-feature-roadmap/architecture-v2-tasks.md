# KIRO OS Architecture v2 — Prioritized Delivery Plan

**Status:** Proposed. Priorities reflect risk found in inspected source files.

## P0 — Make the control plane safe and truthful
- [ ] A201 Add strict request contracts and stable API error codes.
- [ ] A202 Add authentication/session middleware and workspace-level authorization for REST and WebSocket.
- [ ] A203 Add request size limits, rate limits, strict CORS/origin policy, and secure production configuration.
- [ ] A204 Replace weak repo URL prefix check with parsed HTTPS URL validation, hostname grants, redirect checks, DNS/IP SSRF defenses, and credential stripping.
- [ ] A205 Define run state machine and reject invalid transitions.
- [ ] A206 Remove fixed token burns, fabricated logs, fixed test counts, synthetic CVE claims, and artifact path descriptors.
- [ ] A207 Implement adapter results with actual command, timestamps, exit code, errors, usage provenance, and artifact references.
- [ ] A208 Preserve approval until immutable snapshot and decision are durably committed.
- [ ] A209 Add exact diff digest and stale-approval rejection.
- [ ] A210 Add tests proving failed/missing adapters cannot return success.

## P1 — Durable orchestration and evidence
- [ ] A301 Add PostgreSQL migrations for workspaces, runs, state transitions, approvals, worker leases, and receipt metadata.
- [ ] A302 Add transactional event outbox and sequence-numbered run event journal.
- [ ] A303 Add durable queue/worker process with heartbeat, timeout, cancellation, retry and restart recovery.
- [ ] A304 Add artifact store that hashes actual bytes and validates digests on read.
- [ ] A305 Add test evidence capture (command, environment, exit code, stdout/stderr digest).
- [ ] A306 Implement receipt v2 canonicalization and migration support.
- [ ] A307 Add signing keys, signature verification, rotation metadata, and offline CLI verification.
- [ ] A308 Rename deterministic zkVM placeholder status to STUB_NOT_PROOF; remove language implying it verifies execution.
- [ ] A309 Add receipt verifier states: valid, invalid, unverifiable, legacy, and stub.
- [ ] A310 Add retention, backup/restore, and data deletion audit tests.

## P2 — Real sandbox and Git providers
- [ ] A401 Define SandboxProvider interface and lifecycle contract.
- [ ] A402 Implement local v86 provider metadata, image digest validation, quota, lifecycle and cleanup.
- [ ] A403 Add optional remote isolated worker provider behind the same interface.
- [ ] A404 Enforce per-sandbox filesystem scope, egress policy, timeout, CPU/memory/storage quotas.
- [ ] A405 Define GitProvider read/write contracts with workspace-scoped credentials.
- [ ] A406 Implement status/log/diff/branch operations in isolated worktrees.
- [ ] A407 Implement patch preview, secret scanning, approval binding, commit/push/PR operations.
- [ ] A408 Add idempotency and optimistic concurrency for Git writes.

## P3 — Make dashboard panels reflect real services
- [ ] A501 Bind Crew cards to registry and durable run events.
- [ ] A502 Bind sandbox cards to provider inventory, health, quota and resource metrics.
- [ ] A503 Bind Git Changes/History/PRs tabs to GitProvider API.
- [ ] A504 Bind CLI to the same versioned API and authorization as the browser UI.
- [ ] A505 Replace static connection/ready badges with health and heartbeat states.
- [ ] A506 Add sequence-aware event stream and resync after reconnect.
- [ ] A507 Add empty, loading, degraded, unavailable, and error states to all panels.

## P4 — Release quality
- [ ] A601 Split test scripts into unit, integration, security, migration, and browser E2E suites.
- [ ] A602 Add SSRF, authz, WebSocket isolation, path traversal, secret redaction and sandbox escape regression tests.
- [ ] A603 Add crash/restart recovery and duplicate job delivery tests.
- [ ] A604 Add accessibility and responsive layout checks for the dashboard.
- [ ] A605 Reconcile README feature claims with verified behavior.
- [ ] A606 Add CI release gates and attach test/evidence bundles to releases.

## Exit criteria
- No synthetic success paths remain in production orchestration.
- No unauthenticated cross-workspace REST or socket access is possible.
- Approval is bound to the exact side effect and invalidated by changed inputs.
- A successful run references actual artifacts and captured test output.
- Receipts clearly distinguish hashes, signatures, and zkVM proofs.
- Sandbox and Git panels show provider-backed state only.
- Restart, cancellation, timeout, and cleanup behavior are integration-tested.