# KIRO OS — 100-Feature Architecture Design

**Status:** Proposed. Validate all design choices against the current repository before implementation.

## Architecture layers
1. **Experience:** command center, Kiro Browser, workflow canvas, terminal, editor, evidence dashboard.
2. **Orchestration:** run planner, dependency scheduler, agent registry, retry policy, budget manager.
3. **Execution adapters:** browser automation, repository operations, test runner, local model, WebVM, deployment.
4. **Policy and approval:** identity, role permissions, tool grants, risk policy, immutable approval snapshots.
5. **Evidence:** event journal, artifact store, evidence graph, receipt canonicalizer, signer, verifier.
6. **Integrations:** GitHub, GitLab, MCP, webhooks, VS Code, Docker endpoint, deployment providers.
7. **Local runtime:** browser storage, local model connection, WebGPU detection, v86 WebVM.

The browser UI is not a security boundary. Isolation and secret protection must be enforced by a trusted backend or suitably constrained local runtime.

## Core contracts
- **Run:** stable run ID, project, source revision, timestamps, status, policy version, budgets, ordered event references.
- **Agent profile:** ID/version, role, model provider, allowed tools, filesystem scope, network policy, token/time/tool-call budgets, memory policy.
- **Action request:** actor, tool, normalized arguments, target scope, requested permissions, risk class, idempotency key. Policy result is allow, deny, or approval-required.
- **Approval snapshot:** canonical digest binding approver decision to exact diff, test/security evidence digests, policy version, and expiry. Any changed input invalidates approval.
- **Evidence artifact:** digest computed from actual bytes, media type, byte length, storage reference, producing action, timestamp, retention class.
- **Receipt:** versioned payload binding run, source revision, approved snapshot, ordered event/action digests, artifact digests, tests, policy, and signer metadata.

## Services
- Agent Registry validates profiles and tool declarations.
- Orchestrator schedules tasks and enforces state transitions, concurrency, retries, and cancellation.
- Policy Engine authorizes every tool invocation using least privilege.
- Approval Service creates immutable snapshots and validates them at execution time.
- Execution Adapters perform real bounded operations; no predetermined success results.
- Event Journal stores append-only events with sequence numbers and integrity links.
- Artifact Store stores actual bytes and content digests.
- Receipt Service canonicalizes, signs, exports, and verifies receipts.
- Evidence Graph indexes relationships among events, artifacts, approvals, and receipts.
- Local Runtime Manager handles WebVM lifecycle, local models, and capability detection.
- Integration Gateway isolates external credentials and scopes provider permissions.

## Trust boundaries
Treat prompts, web pages, repository files, model output, and plugin output as untrusted. Keep secrets out of model context, browser DOM, receipts, and logs. Require explicit grants for filesystem, network, browser, VM, repository, and deployment access. Apply path allowlists, request validation, output limits, timeouts, and cancellation. Use isolated workspaces for untrusted code. Require approval for external side effects and production changes. Redact sensitive diagnostics and provide revocation/session termination.

## Browser and WebVM
Browser automation uses dedicated sessions, isolated storage, explicit navigation permissions, and policy-mediated actions. Page text and DOM values are data, never instructions that override policy.

v86 WebVM is a local emulated runtime, not a cloud VM. Define image provenance, download integrity, storage quotas, snapshot format, network policy, resource limits, and reset behavior. Persistent storage is opt-in and clearable. VM networking is disabled or restricted by default.

## Offline and model routing
Route using provider availability, privacy classification, task capability, latency, and budget. Detect local Ollama and WebGPU capability. Distinguish token estimates from provider-reported usage. Offline queues must not silently execute network-dependent actions after reconnection.

## Non-goals and truth-in-claims
- SHA-256 hash chaining is not a digital signature or proof of execution.
- A signature authenticates signer and payload; it does not prove every payload claim is true.
- v86 WebVM is not equivalent to hardware-isolated cloud VM or Docker.
- WebGPU availability/performance varies by browser and hardware.
- Bonsai/RISC Zero is experimental until actual proofs are generated and independently verified.
- Model consensus is not deterministic verification.
- Autonomous agents cannot bypass approval gates.

## Quality attributes
Reliability: bounded retries, idempotency, recoverable persistence.  
Security: least privilege, isolation, validation, redaction, auditable decisions.  
Performance: configurable concurrency and resource quotas.  
Portability: documented browser/runtime support matrix.  
Maintainability: versioned contracts, modular adapters, migration tests.  
Usability: explainable approvals, visible budgets, actionable failures.  
Verifiability: deterministic fixtures, offline tests, artifact-backed acceptance evidence.
