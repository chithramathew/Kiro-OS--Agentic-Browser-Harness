# KIRO OS Architecture v2 — Control Plane, Execution Plane, Evidence Plane

**Status:** Proposed target architecture.  
**Design principle:** one product surface, explicit trust boundaries, real execution, durable evidence.

## 1. Product architecture

### Control plane
Owns identity, projects/workspaces, run planning, agent registry, policy decisions, approvals, budgets, scheduling, and UI/CLI APIs. It never pretends to execute work itself.

### Execution plane
Runs bounded jobs through adapters: repository intake, recon, code changes, tests, security scans, browser automation, WebVM lifecycle, and deployment. Each adapter reports structured start/progress/result/failure events and emits real artifacts.

### Evidence plane
Stores append-only run events, artifact bytes/metadata, test reports, approval snapshots, receipt payloads, signatures, and verification outcomes. It is independently queryable and does not trust agent-authored claims.

### Experience plane
The web dashboard, Kiro CLI, IDE/bridge, and external integrations are clients of the same versioned API. They must not implement separate business logic or bypass policy.

## 2. Logical topology

Browser UI / CLI / IDE Bridge
→ API Gateway + Authentication
→ Workspace & Policy Services
→ Run Orchestrator + Durable Queue
→ Isolated Worker
→ Sandbox Provider / Git Provider / Model Provider
→ Artifact Store + Event Journal
→ Receipt Signer + Verifier
→ Audit UI / Export API

Initial deployment recommendation: modular monolith + separate worker process + PostgreSQL + object storage. Keep interfaces provider-neutral so queue, sandbox, and storage providers can change without changing domain contracts.

## 3. Domain services and ownership

| Service | Owns | Must not do |
|---|---|---|
| Identity & Workspace | users, sessions, workspace membership, roles | trust client-supplied actor IDs |
| API Gateway | auth, schema validation, quotas, request IDs | execute arbitrary shell commands |
| Policy Engine | tool grants, network/path policy, risk decisions | infer approval from UI state |
| Run Orchestrator | state machine, dependencies, retries, cancellation | fabricate stage success |
| Worker Manager | leases, heartbeats, concurrency, timeout, cleanup | share mutable task objects across workers |
| Sandbox Provider | create/inspect/stop/destroy sandbox, quotas, image identity | expose host filesystem or unrestricted network |
| Git Provider | clone/fetch/status/diff/commit/branch/PR operations | accept unreviewed write requests |
| Model Gateway | provider routing, model metadata, budget accounting | report estimates as actual token usage |
| Artifact Service | bytes, metadata, digest, retention | accept a digest without verifying bytes |
| Event Journal | ordered durable events and actor attribution | silently rewrite history |
| Approval Service | immutable approval snapshots and decisions | approve a changed diff |
| Receipt Service | canonical payload, signature, chain linkage | call a hash checksum a zkVM proof |
| Verifier | schema, hashes, signatures, chain and evidence references | assert that a hash alone proves execution |

## 4. Canonical run lifecycle

Use an explicit state machine:

CREATED → VALIDATING → QUEUED → RUNNING → AWAITING_APPROVAL → RESUMING → VERIFYING → SUCCEEDED

Terminal alternatives: REJECTED, FAILED, CANCELLED, TIMED_OUT, QUARANTINED.

Every transition is transactional and appends an event with sequence number, actor, timestamp, prior state, next state, reason code, and correlation ID. Invalid transitions return a typed conflict; no route mutates arbitrary task fields.

## 5. Execution contract

Each adapter implements a versioned contract:

- capabilities() declares supported operations and permission scopes.
- validate(input, policyContext) rejects unsupported or unsafe requests before side effects.
- execute(input, context) runs with deadline, cancellation signal, resource limits, and scoped credentials.
- collectArtifacts(result) returns actual byte streams or durable artifact references.
- health() reports ready/degraded/unavailable with provider details.
- cleanup(runId) is idempotent and runs after success, failure, timeout, or cancellation.

Every stage result includes status, startedAt, completedAt, durationMs, adapter, adapterVersion, exitCode when applicable, artifactIds, usage with source/provenance, and a structured error when unsuccessful. Never turn adapter absence into a green result.

## 6. Sandbox model

Define SandboxProvider independent of the dashboard. Required operations: create, get, exec, readFile, writeFile, snapshot, stop, destroy, health.

Each sandbox has provider and resource ID; workspace/run ownership; immutable image/template digest; CPU, memory, storage, time and process quotas; filesystem mount allowlist; explicit egress and DNS policy; lifecycle state and heartbeat; created/last-used/expiry timestamps; audit event references.

Browser v86/WebVM is a local emulated runtime. It can be a provider, but it must not be labelled as a secure cloud VM or equivalent to a hardware-isolated microVM. A stronger remote isolation provider can be added separately. Enforce cleanup and quotas even for local providers.

## 7. Git architecture

All Git operations go through a Git Provider adapter and a workspace-scoped repository grant.

Read operations: inspect remote, clone/fetch, status, log, diff, list branches.  
Write operations: create branch, apply patch, commit, push, open PR.

For write operations:
1. Resolve repository and ref.
2. Create isolated worktree.
3. Apply patch.
4. Run policy and secret checks.
5. Produce exact diff and diff digest.
6. Present preview and approval request.
7. Revalidate base commit and policy after approval.
8. Commit/push only if approved snapshot still matches.
9. Record resulting commit SHA and provider response as evidence.

Use idempotency keys and optimistic concurrency. Never allow arbitrary remote URLs or credential-bearing URLs.

## 8. Approval protocol

Approval snapshot is canonical JSON with schema version, workspace, run, actor, target repository/ref, base commit, exact diff digest, test evidence digests, security evidence digests, policy version, requested actions, expiry, and nonce.

The decision signs or authenticates the snapshot digest, not a mutable summary. Before a side effect, recompute all bound digests and reject stale approvals. Preserve pending approval until the decision is durably recorded. Rejections quarantine outputs according to policy.

## 9. Evidence and receipts

Artifact pipeline:
1. Worker emits actual bytes.
2. Artifact service stores bytes and computes SHA-256 from those bytes.
3. Metadata records size, media type, producer, run, timestamp, retention and storage reference.
4. Verifier re-reads or streams bytes and re-computes digest before accepting reference.

Receipt v2 includes schema version, run/workspace identity, source revision, adapter versions, ordered event digest, artifact digest list, test commands/environment/exit statuses/output digests, security findings, approval snapshot digest and decision, policy version, previous receipt hash, signer key ID, signature algorithm, and signature.

Distinguish guarantees:
- SHA-256 digest detects changes to bytes.
- Hash chain detects alteration/reordering relative to a trusted chain head.
- Digital signature authenticates the signer of a payload.
- Reproducible test evidence supports checking that a recorded command produced recorded output in a declared environment.
- zkVM proof is separate and must only be claimed when generated by a real guest/prover and independently verified.

The current deterministic zkvm.seal placeholder must be labelled STUB_NOT_PROOF and must never appear as a verified proof.

## 10. API and event design

Version REST routes under /api/v1. Use OpenAPI schemas, strict input validation, stable error codes, request IDs, idempotency keys for writes, pagination, and explicit limits.

WebSocket/SSE subscriptions require authentication and workspace/run authorization. Send only authorized event streams. Include sequence numbers so clients can detect gaps and resync from durable storage.

Do not broadcast raw mutable task objects. Publish versioned event envelopes.

## 11. Persistence and reliability

Use PostgreSQL as authoritative store for users, workspaces, runs, state transitions, approvals, provider resources, and receipt metadata. Store large artifacts in object storage or a content-addressed filesystem. Use a transactional outbox to publish events after database commits.

Worker leases include expiry and heartbeat. Recover expired jobs safely; adapters must support idempotency or reconciliation. Apply retention, encryption-at-rest, backup, restore drills, and migration tests.

## 12. Security baseline

Before public deployment:
- authentication and workspace-level authorization on every route and socket
- CSRF protections for cookie sessions; secure cookie settings
- strict CORS and origin checks
- request body size limits, schema validation, rate limits and abuse controls
- HTTPS-only repository intake with hostname allowlists or explicit grants
- DNS resolution and redirect revalidation to block loopback, private, link-local, and metadata IP ranges (SSRF defense)
- credential storage outside model context and logs
- least-privilege Git tokens and short-lived provider credentials
- sandbox network egress deny-by-default
- path traversal protection and workspace mount allowlists
- output redaction, audit logging, dependency scanning and secret scanning
- WebSocket authentication, origin validation, authorization, message limits and heartbeat
- graceful shutdown, job cancellation, and sandbox cleanup

## 13. Observability and UI mapping

The screenshot panels map to real services:
- Crew cards ← agent registry + run events
- Sandbox cards ← sandbox provider inventory and resource metrics
- Git panel ← Git provider status/diff/history/PR APIs
- Activity timeline ← durable event journal
- CLI ← same versioned control-plane API as the browser UI
- Connected badges ← health/heartbeat aggregation
- Approvals count ← durable pending approval queries
- Receipts ← receipt store + verifier result

Every metric must identify whether it is measured, provider-reported, estimated, or unavailable.

## 14. Definition of done

No panel is marked live unless backed by an integration test against its service. Every external side effect is policy-gated and auditable. Every successful run has actual artifacts and test evidence. Every receipt is independently verifiable for the guarantees it claims. Sandbox cleanup, cancellation, restart recovery, and authorization are tested.