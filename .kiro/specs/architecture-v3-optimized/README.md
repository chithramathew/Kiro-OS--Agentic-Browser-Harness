# KIRO OS v3 — Optimized Architecture Pack

**Status:** Proposed architecture and implementation blueprint  
**Purpose:** Evolve KIRO OS into a Kiro-native-feeling, secure, reliable, evidence-first Agentic Development OS.

## Start here
The intended product journey is **terminal → KIRO OS boot → KIRO OS Workspace**. The project-owned launcher is `kiro-os`; it may optionally connect to the installed official Kiro CLI through ACP. It must not impersonate or overwrite `kiro-cli`.

## Documents
- architecture.md — system design, trust boundaries, contracts, data model and operations.
- kiro-native-experience.md — boot-to-workspace journey, first-run setup, shell navigation and offline behavior.
- cli-launcher-contract.md — launcher commands, preflight, boot sequence, exit codes and Kiro CLI integration.
- kiro-native-brand-system.md — unified KIRO OS naming, visible terminology and rename map.
- implementation-roadmap.md — sequenced delivery, milestones and acceptance gates.
- threat-model.md — trust boundaries, abuse cases and mitigations.
- decisions.md — architecture decisions and trade-offs.

## Core design choices
1. Modular monolith first, with independently scalable workers. Avoid premature microservices.
2. Separate control, execution and evidence planes.
3. PostgreSQL is the source of truth; large immutable artifacts use object storage.
4. Sandbox, Git, model, artifact and queue providers are replaceable behind contracts.
5. Default-deny capabilities, short-lived credentials and explicit network/filesystem grants.
6. UI status and receipts derive from measured provider output or are labelled estimated/unavailable.
7. Human approval binds exact intent and expires when bound inputs change.
8. One KIRO OS identity across launcher, boot screen, workspace, CLI output and documentation.

## Proposed boot experience
```text
Terminal
  $ kiro-os boot
       ↓
KIRO OS Launcher · Preflight
       ↓
KIRO OS Core + Worker + Event Stream
       ↓
Optional Kiro CLI ACP Bridge
       ↓
KIRO OS Workspace opens in browser
       ↓
New Session → KIRO Crew → Approvals → Kiro Evidence
```

## Relationship to existing roadmap
The architecture pack covers the current launcher and workspace as well as planned milestones. See [the implementation roadmap](implementation-roadmap.md) for status. Run `npm run boot` to start the local workspace or `npm start` to run the backend directly.

## Non-goals for the first release
- No Kubernetes requirement or microservice-per-agent design.
- No claim that browser v86 emulation equals a hardware-isolated cloud VM.
- No zkVM proof claim until a real guest/prover/verifier pipeline exists.
- No autonomous push, deploy, destructive action or credential access without explicit grants and required approval.
- No shadowing or impersonation of the official `kiro-cli` command.
