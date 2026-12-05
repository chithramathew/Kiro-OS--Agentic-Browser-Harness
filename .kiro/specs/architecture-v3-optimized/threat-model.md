# KIRO OS v3 — Threat Model

**Scope:** browser/CLI control plane, agent orchestration, repository intake, workers, sandboxes, Git operations, model providers, evidence and receipts.

## Assets
- User sessions, workspace membership and repository grants.
- Git and model provider credentials.
- Source code, artifacts, test output and repository secrets.
- Sandbox resources and network access.
- Approval decisions and external side effects.
- Event journal, receipts, signing keys and audit history.

## Adversaries
- Malicious repository content, dependencies, build scripts and tests.
- Prompt-injected web pages, issue descriptions, code comments and documents.
- Compromised or malicious model output.
- Unauthorized users or cross-workspace attackers.
- Malicious dependency or compromised provider.
- Accidental operator error and stale/replayed requests.

## Trust boundaries and abuse cases

| Boundary | Threat | Required controls |
|---|---|---|
| Client → API | forged actor/workspace, CSRF, replay, oversized payload | auth, server-derived identity, authorization, CSRF, schema/size limits, idempotency |
| API → repository intake | SSRF, redirect to metadata/private IP, credential URL | HTTPS, host grants, DNS/IP checks, redirect revalidation, no URL credentials |
| Model → tool broker | prompt injection, arbitrary command, secret exfiltration | untrusted model output, typed tools, capability broker, approval tiers, redaction |
| Worker → sandbox | escape, resource exhaustion, persistence | isolation boundary, quotas, deadlines, ephemeral FS, egress deny, cleanup |
| Sandbox → network | data exfiltration, malware download, internal scan | deny-by-default egress, approved domains, DNS controls, proxy enforcement |
| Worker → Git | unauthorized push, protected branch overwrite | scoped tokens, isolated worktree, exact diff approval, base SHA check, idempotency |
| Agent → approval | self-approval, mutable diff, replay | separation of duties, immutable snapshot, expiry, nonce, server revalidation |
| Worker → evidence | fabricated artifact/digest/test claim | evidence service hashes bytes, runner provenance, independent verifier |
| API → event stream | cross-workspace data leakage | authenticated socket, workspace authorization, sequence-scoped subscriptions |
| Receipt signer → worker | signing-key theft or forged provenance | signer isolated from worker, KMS/protected secret store, key rotation |

## High-priority security requirements
1. No public deployment without authentication and workspace authorization on every route and socket.
2. No agent/model receives raw Git credentials, signing keys, unrestricted filesystem access or unrestricted network access.
3. No untrusted code executes inside the API/control-plane process.
4. No arbitrary model-generated shell command executes without capability and command policy evaluation.
5. No Git push, deployment or destructive action occurs without explicit policy authorization and required human approval.
6. Approval expires or becomes stale when any bound input changes.
7. No artifact digest is trusted until the evidence service hashes stored bytes.
8. Hashes and signatures are not represented as proof that code ran correctly.
9. Every sandbox has enforced limits, egress policy, expiry and cleanup.
10. Sensitive values are redacted from model context, logs, events and receipts.

## Operational controls
- Rotate/revoke credentials and signing keys.
- Alert on repeated auth failures, SSRF blocks, capability denials, sandbox anomalies and unexpected egress.
- Maintain incident response and audit export procedures.
- Back up databases and artifact stores; regularly test restoration.
- Define retention and deletion rules for source, logs and artifacts.
- Record security exceptions with owner, scope, expiry and compensating controls.

## Residual risks
Browser v86 emulation is not equivalent to a hardware-isolated remote microVM. A signature authenticates a signer but does not establish that the signer observed a correct execution. Provider-reported metrics and test reports remain dependent on provider/runner integrity. These limits must be visible in product trust labels.