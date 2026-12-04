# KIRO OS v1.8 — Execution Authenticity Design

## 1. Summary

v1.8 replaces the demonstration pipeline with execution-backed stages and a signed evidence envelope. The first implementation remains local and single-host: a control plane coordinates bounded adapters against a workspace; evidence is captured and digested; the operator approves an immutable snapshot; a canonical receipt is signed and appended to a durable ledger.

This release does not implement remote multi-tenant execution or a RISC Zero proof. A local hash or signature must never be labelled as zkVM proof verification.

## 2. Repository baseline and code map

| Existing path | Current responsibility | v1.8 change |
|---|---|---|
| backend/orchestrator/swarm.js | ShipOS stages, in-memory tasks, approval pause, ledger | Adapter orchestration, explicit state machine, immutable approval |
| backend/verification/receipt.js | v1.7 hash receipt and zkVM stub | Canonical v2 receipt, Ed25519 sign/verify, legacy verifier |
| backend/server.js | Express REST and WebSocket | Strict validation, versioned contracts, health diagnostics |
| tools/test/verify-receipt.mjs | Synthetic receipt self-test / CLI verifier | Separate fixture generation from production verification |
| tools/test/bridge.test.mjs | Bridge tests | Retain and include in full test suite |
| package.json | Single bridge test script | Offline unit/integration test orchestration |
| .kiro/steering/tech.md | Stack and constraints | Correct trust model and execution invariants |
| .kiro/steering/agents.md | Agent roster and coordination | Adapter contract and truthful stage semantics |

## 3. Architecture

```text
ShipOS REST / WebSocket
          |
          v
KiroSwarmEngine
  - task state machine
  - stage scheduler
  - approval snapshot
  - completion policy
          |
          +-------------------------------+
          |                               |
          v                               v
WorkspaceProvider                    EvidenceService
  - prepare repository                 - artifact manifest
  - inspect/read/write                  - process output digests
  - validate paths                      - execution records
  - capture diff                        - immutable references
          |                               |
          v                               |
ExecutionAdapters <----------------------+
  - ReconAdapter
  - CodeAdapter
  - SecurityAdapter
  - VerifierAdapter
          |
          v
Bounded ProcessRunner / Tool API
  - argv only, no shell
  - cwd containment
  - environment allowlist
  - timeout + output cap
  - cancellation and cleanup
          |
          v
ApprovalService
  - immutable request
  - operator decision
  - diff/manifest binding
          |
          v
ReceiptService
  - canonical JSON
  - SHA-256
  - Ed25519 signature
  - v1.7 legacy verifier
          |
          v
LedgerStore
  - serialized append
  - durable storage
  - startup chain validation
```

### Component boundaries

- Orchestrator decides when stages run and whether evidence satisfies policy. It never fabricates stage output.
- Adapters decide how to perform a stage. They return structured execution results and cannot mark a task complete.
- WorkspaceProvider owns repository preparation, snapshot identity, path containment, and diff collection.
- ProcessRunner is the only component allowed to spawn external processes. It enforces argv-only execution, environment policy, timeouts, output caps, and cancellation.
- EvidenceService converts actual files and process outputs into digest-addressed evidence.
- ApprovalService binds the human decision to the exact evidence snapshot.
- ReceiptService validates evidence contracts and signs canonical payloads.
- LedgerStore serializes persistence and validates chain continuity.

## 4. Proposed module layout

```text
backend/
  execution/
    contracts.js
    process-runner.js
    workspace-provider.js
    adapters/
      recon.js
      code.js
      security.js
      verifier.js
  evidence/
    manifest.js
    capture.js
  approval/
    approval-service.js
  persistence/
    ledger-store.js
  orchestrator/
    swarm.js
  verification/
    canonical-json.js
    receipt.js
tools/
  test/
    fixtures/
    unit/
    integration/
    e2e/
```

Adapt names to existing conventions. Do not create empty abstraction layers or rewrite the browser runtime in this milestone.

## 5. Execution contracts

### Stage and task statuses

Task statuses: QUEUED, RUNNING, AWAITING_JEVS_APPROVAL, VERIFYING, VERIFIED_COMPLETE, REJECTED, FAILED, CANCELLED.

Stage statuses: PENDING, RUNNING, SUCCEEDED, FAILED, SKIPPED, TIMED_OUT, CANCELLED.

New flows use FAILED rather than the ambiguous legacy ERROR status. A compatibility mapper may preserve old API output where necessary.

### ExecutionResult

Conceptual result shape:

```json
{
  "schemaVersion": "kiro.execution.v1",
  "executionId": "exec_unique",
  "taskId": "kiro-task",
  "stage": "RECON",
  "adapter": { "name": "recon-local", "version": "1.0.0" },
  "workspace": {
    "id": "ws_unique",
    "baseCommit": "git-sha",
    "workingTreeDigest": "sha256"
  },
  "status": "SUCCEEDED",
  "startedAt": "ISO-8601",
  "completedAt": "ISO-8601",
  "durationMs": 0,
  "process": {
    "commandId": "configured-profile",
    "exitCode": 0,
    "stdout": { "ref": "evidence-ref", "sha256": "digest", "bytes": 0 },
    "stderr": { "ref": "evidence-ref", "sha256": "digest", "bytes": 0 }
  },
  "artifacts": [],
  "error": null
}
```

Large stdout/stderr payloads should be stored as bounded evidence blobs, not copied into every task response. Validate adapter results before the orchestrator consumes them.

### Adapter interface

```js
export interface StageAdapter {
  name: string;
  version: string;
  execute(input, context, signal): Promise<ExecutionResult>;
}
```

Inputs include task objective, workspace handle, policy snapshot, previous stage evidence, and resource budget. Adapters must not receive signing private keys or direct ledger mutation capability.

## 6. Stage behavior

### Intake and workspace preparation

- Validate URL scheme and hostname before network access.
- Use configured host allowlist; reject localhost, private, link-local, metadata-service, and arbitrary redirect destinations.
- Use Git with argument arrays and controlled environment; disable interactive prompts and unsafe protocol helpers.
- Record exact resolved commit SHA before agent actions.
- Use a local fixture workspace for deterministic tests.
- Never run repository lifecycle scripts during clone or inspection.

### ReconAdapter

- Read actual files and supported project metadata.
- Generate a deterministic report from observed paths and file content.
- Persist actual report bytes and include digest/size in artifact manifest.
- A report without stored bytes is invalid.

### CodeAdapter

- Provide a deterministic local edit-plan path required for offline acceptance.
- Optionally support ACP behind the same adapter contract.
- ACP unavailability must fail or select an explicitly configured adapter; never produce placeholder success.
- Capture actual Git diff and resulting file digests.
- Reject traversal, symlink escapes, writes outside workspace, and protected paths.

### SecurityAdapter

- Define scanner profiles with executable, argv template, timeout, output cap, parser, and severity policy.
- Do not auto-install dependencies or fetch scanner binaries.
- If no scanner is configured, return UNAVAILABLE and block production sealing by default.
- Preserve raw output digest and normalized findings.
- A clean scan means a completed scanner run with zero parsed findings, not a missing scanner.

### VerifierAdapter

- Run a named operator-configured verification profile.
- Never infer a command by evaluating repository-provided scripts without explicit policy.
- Use argv arrays, cwd containment, controlled environment, timeout, output cap, and kill/reap behavior.
- A trusted reporter may provide counts; otherwise pass/fail comes from process exit status and counts remain unknown.
- Record profile ID/version. Never expose receipt-signing keys to the verifier process.

## 7. Approval model

Freeze an immutable request at the approval boundary:

```json
{
  "schemaVersion": "kiro.approval.v1",
  "approvalRequestId": "approval_unique",
  "taskId": "task-id",
  "workspaceId": "workspace-id",
  "baseCommit": "git-sha",
  "diffDigest": "sha256",
  "artifactManifestDigest": "sha256",
  "securityEvidenceDigest": "sha256",
  "requestedAction": "SEAL_RECEIPT",
  "requestedAt": "ISO-8601",
  "status": "PENDING"
}
```

Decision record:

```json
{
  "approvalRequestId": "approval-id",
  "approvalRequestDigest": "sha256",
  "approved": true,
  "operatorId": "authenticated-operator",
  "decidedAt": "ISO-8601",
  "reason": "optional"
}
```

Store request and decision separately; never null out the request. Approval remains valid only while current workspace, diff, and manifest digests match the frozen values. A changed snapshot requires a new approval.

Do not trust an arbitrary operator string from the request body as authentication. For local v1.8, use explicit local operator configuration and keep the server loopback-bound. Remote exposure requires a separately reviewed authentication design.

## 8. Pipeline ordering

Recommended order:

```text
INTAKE / PREPARE WORKSPACE
        |
       RECON
        |
       CODE
        |
     SECURITY
        |
      VERIFY
        |
 FREEZE EVIDENCE SNAPSHOT
        |
  HUMAN APPROVAL
        |
       SEAL
        |
 VERIFIED_COMPLETE
```

This differs from the current demo pipeline, which asks for approval before verification. v1.8 should ask the operator to approve a tested, immutable change set. Any mutation after approval invalidates it. A failed stage transitions to FAILED; operator rejection transitions to REJECTED.

## 9. Receipt v2 and trust model

Receipt envelope:

```json
{
  "schemaVersion": "kiro.receipt.v2",
  "receiptId": "receipt_unique",
  "createdAt": "ISO-8601",
  "task": {
    "taskId": "task-id",
    "repoUrl": "https-url",
    "baseCommit": "git-sha",
    "workspaceId": "workspace-id"
  },
  "executions": [
    { "executionId": "exec-id", "stage": "RECON", "resultDigest": "sha256" }
  ],
  "evidence": {
    "artifactManifestDigest": "sha256",
    "diffDigest": "sha256",
    "securityEvidenceDigest": "sha256",
    "verifierEvidenceDigest": "sha256"
  },
  "approval": {
    "requestId": "approval-id",
    "requestDigest": "sha256",
    "decisionDigest": "sha256"
  },
  "previousReceiptHash": "64-hex-or-genesis",
  "trust": {
    "level": "LOCAL_SIGNED_ATTESTATION",
    "algorithm": "Ed25519",
    "keyId": "public-key-id"
  },
  "receiptHash": "sha256",
  "signature": "base64"
}
```

The signed payload excludes receiptHash and signature to avoid circularity. Hash canonical payload bytes with SHA-256. Sign a domain-separated message containing schema version and receipt hash using Ed25519.

Canonical JSON must sort object keys recursively, preserve array order, reject unsupported values and non-finite numbers, use UTF-8, and version its algorithm.

### Signing key lifecycle

- Load a key from a protected configured file or secret provider.
- Never generate a new production identity silently on every restart.
- Never commit private keys.
- Record public-key fingerprint/key ID.
- Support public-key-only verification.
- Without a configured signing key, execution tests may run but no signed receipt may be created.
- Retain old public keys for historical verification and document backup/rotation.

### Verification checks

1. Schema and required fields.
2. Canonical payload hash.
3. Ed25519 signature against trusted public key.
4. Previous receipt hash and ledger order.
5. Artifact manifest and evidence digests.
6. Diff digest and repository base revision.
7. Verifier execution exists, exit code is zero, and evidence digest matches.
8. Security scan completed and no unapproved blocking findings exist.
9. Approval request and decision match the same diff and manifest.
10. Trust label matches actual proof material.

A local signature does not prove the host, adapter, scanner, or operator was uncompromised.

### Legacy v1.7 receipts

- Preserve existing behavior in a separately named legacy verifier.
- Label legacy trust as LEGACY_HASH_CHAIN_ONLY.
- Do not reinterpret the zkVM stub seal as a proof.
- Do not silently migrate legacy assertions into v2 evidence.

## 10. Ledger persistence

Use an append-only local ledger abstraction. A JSON Lines journal is acceptable only if it:
- writes one complete canonical receipt per record;
- serializes concurrent appends;
- flushes before reporting success;
- validates the complete chain on startup;
- detects malformed/truncated records and corruption;
- fails closed instead of skipping invalid entries;
- stores data outside the static web root;
- uses restrictive file permissions;
- never exposes private keys or secrets through APIs.

If crash-safe append cannot be demonstrated, use a transactional store rather than claiming durability. In-flight task recovery remains v1.9 scope; sealed receipts must persist in v1.8.

## 11. API changes

- POST /api/shipos/intake: strict URL/profile validation; return task ID and schema version.
- POST /api/gatekeeper/:taskId: strict boolean, approval request ID, operator identity from trusted server context.
- GET /api/task/:taskId: include stage results and evidence references; omit secrets and raw process environment.
- GET /api/ledger: metadata, trust labels, pagination, and limits.
- GET /api/ledger/:hash/verify: use v2 or explicit legacy verifier.
- GET /api/health: build, adapter availability, ledger integrity, and signing-key availability metadata only.

Use stable errors such as INVALID_APPROVAL and INVALID_REPOSITORY_URL. Do not return unbounded stdout/stderr from task endpoints.

## 12. Security and failure handling

- No shell interpolation; subprocesses use executable plus argv.
- Reject traversal and symlink escapes.
- Bound command duration, output bytes, process count, and concurrency.
- Allowlist environment variables; strip inherited secrets by default.
- Disable Git credential prompts and unsafe protocols.
- Validate remote hosts and redirects to reduce SSRF.
- Treat repository content and model-generated output as untrusted.
- Never expose signing keys to adapters, prompts, child processes, or browser code.
- Terminate and reap timed-out process groups.
- Persistence or signature failure blocks completion.

## 13. Testing strategy

Unit: canonicalization, hashing, Ed25519, receipt schemas, legacy verification, approval immutability, manifest, path containment, API validation, ProcessRunner.

Integration: fixture preparation, commit capture, recon artifact, actual code diff, scanner parser, real local test command, approval binding, receipt signing, ledger append.

Negative/adversarial: non-boolean approval, changed diff, tampered artifact/output/receipt/signature, missing scanner, failing/timed-out test, output cap, path traversal, symlink escape, disallowed remote/redirect, missing key, corrupted ledger, mock adapter in production.

End-to-end: offline fixture repository with actual file reads, file modifications, subprocess execution, approval, signature, persistence, restart, and verification. A negative fixture must fail without producing a receipt.

## 14. Rollout

1. Add v2 contracts and tests while retaining v1.7 verification.
2. Add adapters and fixture runner; mock/demo mode is visibly marked and non-sealable.
3. Switch ShipOS to execution-backed adapters after end-to-end tests pass.
4. Add signing and durable ledger.
5. Update UI, API, README, and steering docs to remove unsupported proof claims.
6. Enable v2 sealing only when required profiles and signing configuration exist.
7. Keep legacy receipts readable and visibly legacy.

## 15. Decisions to settle during implementation

- Which scanner is installed in the supported local environment? Do not assume one.
- Which test profile is safe for arbitrary repositories? Default to fixture-only until an operator explicitly configures repository commands.
- Where does the local signing key live? Prefer OS keychain/secret provider; protected file is acceptable for local-only first release with warnings.
- Is ACP the default CodeAgent adapter? Deterministic local patch adapter is required for acceptance; ACP remains optional until tested against the same contract.
