# KIRO OS — Current Architecture Review

**Review basis:** repository main files inspected: README.md, package.json, backend/server.js, backend/orchestrator/swarm.js, and backend/verification/receipt.js, plus the supplied dashboard screenshot.  
**Status:** Evidence-based review of inspected files; not a full repository security audit.

## Executive assessment

The screenshot communicates a coherent product: a command center with agent crew, isolated sandboxes, Git changes/history/PRs, live activity, and a built-in CLI. The inspected implementation is currently closer to a single-process prototype control plane with a simulated pipeline and in-memory state. The next architectural step should be to make the control plane authoritative, move execution behind bounded adapters, persist all run state, and make the evidence plane independently verifiable.

## Confirmed gaps in inspected source

| Area | Evidence in inspected files | Architectural consequence |
|---|---|---|
| Orchestration | swarm.js inserts fixed log messages, token amounts, artifact paths, a fixed 14-test result, and a simulated security scan | UI can report work that was not actually executed |
| Artifact handling | Artifacts are pushed as descriptors; inspected code does not create or hash their bytes | Receipt evidence is not bound to real output files |
| Approval | resolveGatekeeper clears pendingApproval before the resumed pipeline builds its receipt; the approval snapshot is a mutable summary string | Approval is not bound to an immutable exact diff/test/policy snapshot |
| Persistence | tasks and ledger are in-memory Map/array fields on one engine instance | Restart loses state; concurrent processes can diverge |
| API security | server.js exposes intake, approval, task, ledger, verification and health routes; inspected code shows no authentication, authorization, rate limit, request-size policy, or schema validation middleware | Do not expose this server directly to an untrusted network |
| Intake validation | repoUrl is checked using startsWith('http') | Does not enforce HTTPS, host policy, URL parsing, DNS/IP restrictions, or redirect safety |
| WebSocket | Connection receives a ledger/task snapshot and broadcasts task updates; inspected code shows no authentication or per-project authorization | Potential cross-workspace data exposure if deployed beyond loopback |
| Receipt claims | receipt.js computes SHA-256 digests and a deterministic zkvm.seal value from public data | Integrity checksum only; not a RISC Zero proof, signature, or proof of execution |
| Receipt verification | Verifier checks receipt self-hash, chain link, synthetic seal, boolean test claim, and approval boolean | It verifies internal consistency, not that tests or actions truly ran |
| Runtime isolation | README describes browser runtime and WebVM; inspected backend does not show a sandbox lifecycle or worker isolation service | Runtime isolation needs a separate provider contract and lifecycle manager |
| Git panel | Screenshot shows changes/history/PRs and commit action; inspected backend routes do not implement these operations | Git UX needs a permissioned Git provider/worker API, not direct browser-shell access |
| Configuration | package.json has a single bridge test script; inspected scripts do not show separate unit/integration/security/e2e gates | Release confidence is difficult to establish from current scripts alone |

## Screenshot-to-implementation alignment

Treat the image as a target interaction design, not proof that all pictured integrations exist.

- Crew panel: connect agent cards to persisted agent/run state and real task events.
- Sandbox cards: each card needs provider ID, lifecycle state, runtime/image digest, resource quota, owner, timestamps, and audit events.
- Kiro Git: use a Git provider service with scoped repository permissions, diff previews, optimistic concurrency, and explicit approval for commit/push/PR actions.
- CLI: expose a versioned command/API contract; CLI and UI must call the same control-plane services.
- Activity feed: derive from durable ordered events, not handcrafted status strings.
- Connected/Ready indicators: derive from health checks and provider heartbeats, with degraded and unavailable states.

## Priority risks

1. P0 Truthfulness: remove synthetic success, fixed test counts, fabricated artifact paths, and fake usage accounting.
2. P0 Security: add authentication, workspace authorization, request validation, SSRF-resistant repository intake, rate limits, and WebSocket authorization before network exposure.
3. P0 Approval integrity: bind approval to immutable canonical hashes of exact diff, tests, scan evidence, policy version, and target repository/ref.
4. P0 Durability: persist task state, events, approvals, artifacts, and receipts with transactional state transitions.
5. P1 Execution isolation: use a sandbox provider interface with quotas, network policy, lifecycle cleanup, and a worker boundary.
6. P1 Git safety: make Git operations server-mediated, scoped, previewed, idempotent, and approval-gated.
7. P1 Verifiable evidence: hash actual artifact bytes, store test output, capture environment/command/exit status, and sign canonical receipts.
8. P2 UX fidelity: connect dashboard cards and counters to the real services above.

## Recommended architecture decision

Adopt a modular monolith initially, with explicit service boundaries and worker processes. Do not prematurely split into many network microservices. The initial deployable can remain one application, but its control-plane API, durable store, job worker, sandbox adapter, Git adapter, and evidence services must have independent interfaces and test seams.

## Non-claims

This review does not establish that the entire repository has been audited, that every screenshot panel is absent, or that the app has no other security controls. It only reports what was and was not visible in the inspected files.