# KIRO OS v1.8 — Execution Authenticity Tasks

Execution order: complete tasks in dependency order. Parallelize only within a wave when interfaces and files do not conflict.

Definition of done: tests pass, evidence is real, mock success cannot be sealed in production mode, and user-facing trust labels are truthful.

## Wave 0 — Baseline and contracts

- [ ] 0.1 Record current v1.7 task, API, receipt, and test behavior as compatibility fixtures. Add regression tests demonstrating fabricated success and approval-summary loss.
- [ ] 0.2 Define and validate execution, stage, task, evidence, approval, and receipt schemas in a dedicated contracts module.
- [ ] 0.3 Define production, local-development, and test modes. Mark mock adapters and block production sealing of mock evidence.
- [ ] 0.4 Add a deterministic local fixture repository and fixture test profiles. Tests must require no network, credentials, or runtime dependency installation.

## Wave 1 — Evidence primitives and process safety

- [ ] 1.1 Implement canonical JSON serialization with recursive key sorting, stable UTF-8 bytes, and rejection of unsupported values.
- [ ] 1.2 Implement SHA-256 helpers for files, buffers, diffs, stdout/stderr, manifests, and structured execution results.
- [ ] 1.3 Implement Ed25519 sign/verify helpers with key IDs, domain-separated signing input, protected key loading, and no private-key exposure to adapters.
- [ ] 1.4 Implement bounded ProcessRunner using executable plus argv only; enforce cwd containment, environment allowlist, timeout, output cap, cancellation, cleanup, and structured spawn errors.
- [ ] 1.5 Implement workspace path validation and symlink-escape detection for artifact reads and writes.
- [ ] 1.6 Add unit tests for canonicalization, hashing, signatures, timeouts, output caps, missing executables, environment filtering, and path traversal.

## Wave 2 — Workspace and real adapters

- [ ] 2.1 Implement WorkspaceProvider for local fixtures and configured HTTPS Git remotes. Enforce scheme/host/redirect policy, disable interactive Git prompts, capture exact commit SHA, and never run repository scripts during preparation.
- [ ] 2.2 Implement ReconAdapter that inspects actual files, writes an actual report, and returns a digest-addressed artifact.
- [ ] 2.3 Implement deterministic local CodeAdapter for offline acceptance. Apply an explicit edit plan, capture real Git diff, changed paths, line counts, and resulting file hashes.
- [ ] 2.4 Define optional ACP-backed CodeAdapter using the same contract. ACP unavailability must fail or use an explicitly selected adapter, never synthesize success.
- [ ] 2.5 Implement SecurityAdapter with configured scanner profiles, argv-only execution, timeout/output limits, scanner identity/version, raw-output digest, normalized findings, and explicit unavailable/failed states.
- [ ] 2.6 Implement VerifierAdapter with named operator-configured profiles, real process exit status, duration, output digests, and optional trusted reporter parsing. Unknown counts remain unknown.
- [ ] 2.7 Add adapter contract tests proving successful results refer to actual files or executed processes and missing tools cannot return SUCCEEDED.

## Wave 3 — Orchestrator and approval

- [ ] 3.1 Refactor KiroSwarmEngine into an explicit state machine. Remove fixed delays, predetermined test counts, hardcoded scanner findings, synthetic diff summaries, and artifact descriptors without files.
- [ ] 3.2 Execute Recon → Code → Security → Verify through adapters and persist structured ExecutionResult records on each task.
- [ ] 3.3 Add completion policy requiring recon evidence, real diff/no-op policy, completed security scan, passing verifier process, and complete evidence manifest before approval.
- [ ] 3.4 Implement immutable ApprovalRequest snapshots bound to workspace ID, base commit, diff digest, artifact manifest digest, security evidence digest, and requested action.
- [ ] 3.5 Fix Gatekeeper resolution so it never clears the approval request. Store decision separately with request digest, strict boolean, authenticated operator ID, timestamp, and optional reason.
- [ ] 3.6 Recompute evidence digests at seal time; invalidate approval and require a new decision if workspace/diff/manifest changed.
- [ ] 3.7 Add concurrency protection for duplicate approvals, repeated stage completion, and duplicate sealing.
- [ ] 3.8 Add orchestration tests for stage failure, scanner unavailable, test failure, timeout, rejection, approval replay, changed diff, and successful fixture flow.

## Wave 4 — Receipt v2 and durable ledger

- [ ] 4.1 Implement v2 receipt schema with repository revision, workspace identity, execution IDs/results, artifact manifest, diff, security evidence, verifier evidence, approval digests, and predecessor hash.
- [ ] 4.2 Implement canonical payload hashing and Ed25519 signatures. Exclude hash/signature fields from the signed payload exactly as documented; add tamper tests.
- [ ] 4.3 Implement verifyReceiptV2 with named checks for schema, canonical hash, signature, evidence digests, verifier success, security policy, approval binding, trust label, and chain link.
- [ ] 4.4 Preserve v1.7 behavior in a separately named legacy verifier. Label trust LEGACY_HASH_CHAIN_ONLY; never upgrade its zkVM stub status.
- [ ] 4.5 Implement append-only LedgerStore with serialized append, storage outside static root, restrictive permissions, flush-before-success, startup chain validation, and corruption detection.
- [ ] 4.6 Ensure signature or ledger write failure leaves task unsealed and emits no VERIFIED_COMPLETE event.
- [ ] 4.7 Test tampering, invalid signatures, wrong public key, missing evidence, broken predecessor, concurrent appends, truncated ledger, restart recovery, and legacy compatibility.

## Wave 5 — API, UI, and observability

- [ ] 5.1 Validate intake types, HTTPS URL/host policy, profile allowlist, and input lengths before task creation.
- [ ] 5.2 Require req.body.approved to be a JSON boolean; remove Boolean(approved) coercion. Resolve operator identity from trusted server context/configuration, not caller text.
- [ ] 5.3 Version task and receipt API responses. Return execution summaries, evidence references, approval request ID, and explicit trust labels; redact secrets and bound response sizes.
- [ ] 5.4 Add ledger pagination/limits and expose ledger integrity, adapter readiness, and signing-key availability metadata in health.
- [ ] 5.5 Update ShipOS UI to show actual stage status, execution IDs, command outcomes, changed files, scanner findings, approval snapshot, and receipt trust level. Remove fabricated counts and zkVM-proof language.
- [ ] 5.6 Emit structured stage events with task ID, execution ID, status, duration, and sanitized error code. Redact credentials from logs and exports.
- [ ] 5.7 Update README and Kiro steering docs to distinguish local signed attestation from cryptographic proof and document scanner, test-profile, and key configuration.

## Wave 6 — Test integration and release gates

- [ ] 6.1 Organize offline unit, integration, orchestration, receipt, ledger, API, and bridge tests under tools/test.
- [ ] 6.2 Update package.json so npm test runs the complete suite and returns non-zero if any suite fails.
- [ ] 6.3 Add positive end-to-end fixture: real file reads, real diff, real test command, evidence capture, approval, signature, durable append, restart, and chain verification.
- [ ] 6.4 Add negative end-to-end fixture where tests fail; assert no receipt is sealed and task never reaches VERIFIED_COMPLETE.
- [ ] 6.5 Add security regression tests for SSRF/host policy, redirect policy, traversal, symlink escape, shell metacharacters, environment leakage, output exhaustion, and timeout cleanup.
- [ ] 6.6 Run npm test, npm run bundle, receipt CLI verification, and manual local ShipOS smoke test. Record exact commands, exit codes, and outputs in release evidence.
- [ ] 6.7 Verify v1.7 receipt readability and accurate legacy labels.
- [ ] 6.8 Release v1.8 only when all P0 acceptance criteria pass. Keep remote execution and zkVM proving explicitly deferred.

## Dependency waves

| Wave | Scope | Depends on |
|---|---|---|
| 0 | Baseline, contracts, fixtures | — |
| 1 | Evidence, signing, process safety | 0 |
| 2 | Workspace and stage adapters | 1 |
| 3 | Orchestrator and immutable approval | 2 |
| 4 | Receipt v2 and ledger | 1, 3 |
| 5 | API, UI, docs | 3, 4 |
| 6 | End-to-end validation and release | 0–5 |

## Release blockers

- Any hardcoded success, test count, clean scan result, or artifact that does not exist.
- Any path where mock evidence can create a production receipt.
- Approval not bound to exact verified artifact snapshot.
- Receipt signature or evidence verification failure.
- Ledger persistence failure or chain corruption.
- Gatekeeper accepts non-boolean approval input.
- Failed test or timeout can reach VERIFIED_COMPLETE.
- UI describes local hash/signature as zkVM proof.
