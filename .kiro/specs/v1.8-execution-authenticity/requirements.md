# KIRO OS v1.8 — Execution Authenticity Requirements

Status: Proposed  
Baseline: v1.7.0 on main  
Spec type: Feature  
Objective: Replace simulated success paths with execution-backed agent work and evidence-backed receipts.

## 1. Problem statement

The current ShipOS implementation in backend/orchestrator/swarm.js emits predetermined Recon, Code, Security, and Verifier outcomes. It records artifact descriptors without proving that files exist, reports test counts without executing tests, and generates receipts from asserted values. The approval flow clears pendingApproval before receipt generation, losing the reviewed diff summary.

The current receipt engine calculates a local SHA-256 digest and labels the result as a zkVM stub. This is not a RISC Zero proof and does not establish that an execution occurred. The current receipt self-test also creates synthetic successful evidence.

v1.8 establishes a truthful, minimum viable execution contract. It is a local, single-host milestone; it does not claim remote multi-tenant isolation or zkVM proof verification.

## 2. Goals

- Execute stages through explicit bounded adapters, not hardcoded success messages.
- Bind each result to a task, execution ID, workspace revision, command result, and artifact manifest.
- Provide a deterministic offline fixture path for development and CI.
- Require real process results before a task can complete.
- Bind human approval to an immutable diff and evidence snapshot.
- Produce a canonical, tamper-evident, Ed25519-signed local attestation.
- Persist sealed receipts and validate ledger continuity after restart.
- Distinguish integrity, signature verification, execution provenance, and zkVM proof verification.
- Fail closed on missing evidence, failed commands, timeouts, invalid approval, signing errors, or persistence failures.

## 3. Non-goals

- Production RISC Zero/Bonsai proving.
- General-purpose remote code execution or multi-tenant cloud sandboxing.
- A distributed durable scheduler or full in-flight task recovery.
- Full browser autonomy, visual reasoning, memory, or marketplace capabilities.
- Arbitrary shell commands or unrestricted network access.
- Automatic publishing or deployment.
- Treating an agent narrative, model response, log line, or self-reported count as evidence.

## 4. Requirements (EARS)

### R1 — Execution contract

WHEN a pipeline stage starts  
THE SYSTEM SHALL allocate a unique execution ID and record task ID, stage, start time, adapter identity/version, workspace identity, and resource limits.

WHEN an adapter completes  
THE SYSTEM SHALL return a validated result containing status, timestamps, duration, exit code when applicable, stdout/stderr evidence references, produced artifacts, and structured error information.

WHEN an adapter is unavailable or returns an invalid result  
THE SYSTEM SHALL fail the stage and SHALL NOT synthesize a successful fallback.

WHEN a mock adapter is used  
THE SYSTEM SHALL mark the result as test-only and SHALL prevent it from producing a production completion receipt.

### R2 — Repository intake and workspace identity

WHEN a repository URL is submitted  
THE SYSTEM SHALL accept only supported HTTPS Git URLs and validate the hostname against configured allowlist policy before network access.

WHEN a repository workspace is prepared  
THE SYSTEM SHALL record canonical remote URL, resolved commit SHA, workspace ID, and initial content manifest.

WHEN repository preparation fails, a redirect targets a disallowed host, or the commit cannot be resolved  
THE SYSTEM SHALL stop before agent execution.

WHEN repository content contains instructions  
THE SYSTEM SHALL treat those instructions as untrusted data, not system or policy instructions.

### R3 — Real ReconAgent

WHEN ReconAgent runs  
THE SYSTEM SHALL enumerate and inspect actual workspace files and supported project metadata.

WHEN the recon report is stored  
THE SYSTEM SHALL write actual report bytes, calculate SHA-256 and byte length, and include the report in the artifact manifest.

WHEN no files were inspected or the report cannot be persisted  
THE SYSTEM SHALL fail the stage rather than emit a success log.

### R4 — Real CodeAgent

WHEN CodeAgent is invoked  
THE SYSTEM SHALL provide an explicit task plan, workspace-scoped access, allowed tools, and bounded execution budget.

WHEN CodeAgent modifies files  
THE SYSTEM SHALL capture base revision, changed paths, actual patch/diff, line counts where available, and resulting file digests.

WHEN CodeAgent reports completion without a validated workspace diff  
THE SYSTEM SHALL mark the stage as no-op or failed according to policy and SHALL NOT invent artifact records.

WHEN a write escapes the workspace or targets a denied path  
THE SYSTEM SHALL reject the write and record a policy violation.

### R5 — Real SecurityAgent

WHEN SecurityAgent runs  
THE SYSTEM SHALL invoke configured scanners using executable plus argument array, bounded timeout, bounded output, and workspace scope.

WHEN a scanner is missing or cannot complete  
THE SYSTEM SHALL report unavailable/failed and SHALL NOT report zero findings.

WHEN scanner output is parsed  
THE SYSTEM SHALL preserve scanner identity/version, exit code, raw-output digest, normalized findings, severity, rule ID, and affected path/package when available.

WHEN a blocking finding exists  
THE SYSTEM SHALL prevent receipt sealing unless an authorized operator records a policy exception.

### R6 — Real VerifierAgent

WHEN VerifierAgent runs  
THE SYSTEM SHALL execute a configured verification profile using a safe argument array, explicit working directory, environment allowlist, timeout, and output limits.

WHEN the process exits  
THE SYSTEM SHALL record command profile identity/version, exit code, duration, stdout/stderr digests, and test report digest when available.

WHEN the command fails, times out, is killed, or cannot start  
THE SYSTEM SHALL fail verification and SHALL NOT issue a successful receipt.

WHEN no trusted test reporter is configured  
THE SYSTEM SHALL preserve raw process evidence and SHALL label test counts unknown rather than guessing.

### R7 — Immutable human approval

WHEN the pipeline reaches approval  
THE SYSTEM SHALL freeze an approval request containing task ID, workspace ID, base revision, diff digest, artifact manifest digest, security evidence digest, requested action, and request timestamp.

WHEN an operator approves or rejects  
THE SYSTEM SHALL record strict boolean decision, authenticated operator identity, timestamp, approval request ID, and request digest.

WHEN approval is resolved  
THE SYSTEM SHALL preserve the original request and decision separately and immutably.

WHEN the diff or artifact manifest changes after approval  
THE SYSTEM SHALL invalidate the approval and require a new decision.

WHEN the API receives a non-boolean decision or unauthenticated operator identity  
THE SYSTEM SHALL reject the request.

### R8 — Evidence-backed receipt v2

WHEN a task is eligible for sealing  
THE SYSTEM SHALL require successful workspace preparation, recon evidence, code diff evidence or an explicitly allowed no-op, completed security scan, passing verifier result, and valid approval.

WHEN a receipt is generated  
THE SYSTEM SHALL include schema version, repository revision, workspace identity, execution IDs, artifact manifest, diff digest, scanner evidence, test process evidence, approval request and decision, timestamps, and previous receipt hash.

WHEN receipt evidence is serialized  
THE SYSTEM SHALL use deterministic canonical JSON before hashing and signing.

WHEN a receipt is stored  
THE SYSTEM SHALL calculate a full SHA-256 receipt hash and sign the canonical payload with Ed25519, recording algorithm and public key ID.

WHEN signing fails or required evidence is missing  
THE SYSTEM SHALL fail sealing and SHALL NOT mark the task complete.

### R9 — Verification and truthful trust labels

WHEN a receipt is verified  
THE SYSTEM SHALL recompute its canonical payload hash, verify its Ed25519 signature, verify its previous-receipt link, validate required evidence fields, and check evidence digests against the manifest.

WHEN a receipt declares tests passed  
THE SYSTEM SHALL require a recorded verifier execution with exit code zero and matching evidence digest.

WHEN a receipt declares approval  
THE SYSTEM SHALL require matching approval request and decision digests bound to the same diff.

WHEN a legacy v1.7 receipt is verified  
THE SYSTEM SHALL use an explicitly named legacy path and SHALL NOT upgrade its trust status.

WHEN no genuine zkVM proof is present  
THE SYSTEM SHALL label the result LOCAL_SIGNED_ATTESTATION and SHALL NOT imply RISC Zero proof verification.

WHEN any mandatory check fails  
THE SYSTEM SHALL return named failed checks and overall failure.

### R10 — Durable ledger

WHEN a receipt is sealed  
THE SYSTEM SHALL append it to a durable ledger using serialized writes.

WHEN the service starts  
THE SYSTEM SHALL load the ledger and validate every receipt and chain link in order.

WHEN corruption or a truncated record is detected  
THE SYSTEM SHALL expose a degraded/error state and SHALL NOT silently skip invalid entries.

WHEN concurrent tasks seal receipts  
THE SYSTEM SHALL serialize appends so that each receipt has one unambiguous predecessor.

WHEN persistence fails  
THE SYSTEM SHALL NOT mark the task sealed or verified complete.

### R11 — API validation and compatibility

WHEN intake receives repository URL or profile selection  
THE SYSTEM SHALL validate types, lengths, scheme, host policy, and allowlisted values.

WHEN the Gatekeeper endpoint receives approved  
THE SYSTEM SHALL require a JSON boolean and reject strings, numbers, null, or missing values.

WHEN task or receipt data is returned  
THE SYSTEM SHALL expose schema version, explicit status, execution references, and truthful trust labels while redacting secrets.

WHEN older clients request v1.7 fields  
THE SYSTEM SHALL preserve only fields whose meaning remains accurate and document deprecated fields.

### R12 — Testability and observability

WHEN npm test runs  
THE SYSTEM SHALL execute unit, integration, receipt, orchestration, API, and bridge tests without network services or real credentials.

WHEN a fake adapter is used  
THE SYSTEM SHALL identify it as test-only and SHALL assert that production sealing rejects mock evidence.

WHEN an execution stage fails  
THE SYSTEM SHALL emit structured events with task ID, execution ID, status, duration, and sanitized error metadata.

WHEN logs or receipts are exported  
THE SYSTEM SHALL redact credentials, authorization headers, tokens, and secret environment values.

## 5. Global invariants

1. No success state may be produced from a delay, hardcoded count, fixed scanner summary, or model self-report.
2. No artifact may be listed unless it exists and its digest has been calculated.
3. Every execution result is attributable to one task, stage, workspace, and execution ID.
4. Approval binds to an immutable diff and artifact manifest.
5. Missing, failed, timed-out, or mock evidence cannot satisfy production completion gates.
6. SHA-256 proves integrity relative to supplied bytes; it does not prove who ran a command.
7. An Ed25519 signature proves possession of a signing key for a payload; it does not prove execution was honest or isolated.
8. A v1.8 local signed attestation is not a zkVM proof.
9. Legacy receipt verification remains separate from v2 verification.
10. Ledger or signature failure blocks completion.

## 6. Release acceptance criteria

- A local fixture pipeline inspects real files, writes a recon report, creates a real diff, runs a configured scanner, and executes a real test command.
- The receipt references exact base revision, changed files, execution IDs, evidence digests, approval request, and test exit status.
- Mutating a signed field invalidates signature/hash verification.
- Mutating artifact or test evidence invalidates the corresponding digest.
- Changing a diff after approval invalidates approval.
- Failed tests, unavailable scanners, timeouts, missing artifacts, signature failures, and ledger write failures cannot reach VERIFIED_COMPLETE.
- Restart preserves sealed receipts and detects broken chain.
- API rejects non-boolean approval values.
- npm test covers all v1.8 critical paths and runs offline.
- UI and documentation call the trust state a local signed attestation, not a zkVM proof.

## 7. Delivery constraints

- Maintain Node.js >=20 and existing ESM structure.
- Prefer Node built-ins and existing dependencies; justify new runtime dependencies.
- All subprocess calls use executable plus argv, never shell interpolation.
- Enforce timeouts, output caps, environment allowlists, and workspace containment.
- Do not execute arbitrary scripts from an untrusted repository by default.
- Keep server loopback-only unless remote authentication is separately designed.
- Do not commit private keys, tokens, generated workspaces, raw customer repositories, or secret-bearing test output.
