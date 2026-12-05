# KIRO OS — 100-Feature Requirements

**Status:** Proposed roadmap, not a statement of shipped functionality.  
**Horizon:** v1.9–v3.0.  
**Rule:** A feature is shipped only after implementation, acceptance tests, security review, and documentation.

## 1. Agent intelligence and orchestration
- **R-001 Dynamic Agent Factory:** Generate a proposed agent profile from a task; show tools and permissions; require approval before activation.
- **R-002 Agent Marketplace:** Install versioned agent packages with publisher, permissions, compatibility, and integrity metadata.
- **R-003 Agent DNA Profiles:** Define role, model, tools, filesystem scope, network policy, budgets, and memory policy.
- **R-004 Self-Healing Crew:** Classify failures and retry/reassign only within bounded retry and budget limits.
- **R-005 Agent Debate Mode:** Collect independent proposals, preserve disagreement, and require verifier or human decision for consequential actions.
- **R-006 Parallel Execution Engine:** Run dependency-independent tasks concurrently and preserve deterministic result ordering.
- **R-007 Agent Swarm Visualizer:** Display actual agent state, ownership, dependencies, and event timestamps.
- **R-008 Dynamic Crew Scaling:** Scale workers within configured concurrency and resource limits.
- **R-009 Agent Memory Sharing:** Share only permitted memory with provenance and access controls.
- **R-010 Agent Performance Scorecards:** Calculate metrics from recorded runs and disclose measurement window and denominator.

## 2. Kiro Browser and web automation
- **R-011 Kiro Browser:** Provide an isolated browser workspace for agent-assisted browsing.
- **R-012 Visual Browser Agent:** Interpret screenshots while treating page content as untrusted input.
- **R-013 DOM Intelligence:** Inspect and interact with DOM through a permissioned adapter.
- **R-014 Multi-Tab Agent Sessions:** Scope tabs to sessions and show agent ownership.
- **R-015 Browser Task Recorder:** Record user-approved actions and allow review before replay.
- **R-016 Smart Form Completion:** Preview field values and require confirmation before submission.
- **R-017 Website Change Monitor:** Compare captured page states and report changed regions with timestamps.
- **R-018 Local Browser Vault:** Encrypt locally stored secrets; never expose them to model context.
- **R-019 Web Research Evidence:** Attach source URL, retrieval time, and excerpt or snapshot digest to research claims.
- **R-020 Browser Sandbox:** Isolate untrusted pages and deny local-file or privileged network access by default.

## 3. WebVM and operating system
- **R-021 Linux Snapshot Manager:** Create, label, restore, and delete supported snapshots with storage accounting.
- **R-022 Multi-Distro Boot:** Support tested images and disclose provenance and compatibility.
- **R-023 Persistent Linux Filesystem:** Persist selected VM files with quotas and reset controls.
- **R-024 WebVM Terminal Multiplexer:** Manage terminal sessions without mixing input or output.
- **R-025 Visual Linux Desktop:** Offer an optional desktop where supported by image and device.
- **R-026 Package Manager UI:** Preview package source, version, and changes before installation.
- **R-027 VM Resource Monitor:** Report available resource metrics and label estimates.
- **R-028 VM Networking Controls:** Expose per-VM network policy and default to restricted networking.
- **R-029 One-Click Dev Environments:** Launch versioned environment templates with declared resources and permissions.
- **R-030 VM Export and Import:** Validate archive format, size, and integrity before transfer.

## 4. Coding and development
- **R-031 AI Code Editor:** Provide editable source views with explicit file scope and save state.
- **R-032 Multi-Agent Code Review:** Collect independent findings with file and line references.
- **R-033 Visual Git Graph:** Render repository history from actual Git data.
- **R-034 Smart Conflict Resolver:** Present proposed resolutions as diffs and require user acceptance.
- **R-035 Automatic Documentation Agent:** Generate docs from inspected repository content and label inferred statements.
- **R-036 Codebase Knowledge Graph:** Derive symbol/dependency relationships and disclose unsupported languages.
- **R-037 Refactoring Agent:** Propose reviewable patches and run configured validation.
- **R-038 Bug Reproduction Agent:** Produce reproducible tests/commands where feasible and record assumptions.
- **R-039 Interactive API Explorer:** Call configured endpoints and redact secrets from request/response displays.
- **R-040 One-Click Project Templates:** Instantiate versioned templates and report generated files and dependencies.

## 5. Security and trust
- **R-041 Policy-Based Tool Permissions:** Enforce per-agent, per-tool allowlists; deny ungranted capabilities.
- **R-042 Approval Risk Scoring:** Explain risk factors; never substitute a score for required approval.
- **R-043 Immutable Approval Snapshots:** Bind approval to canonical digests of exact diff, tests, security evidence, and policy.
- **R-044 Signed Execution Receipts:** Sign canonical receipt payloads and support offline signature verification.
- **R-045 Receipt Verification Dashboard:** Distinguish valid, invalid, unverifiable, and legacy receipts.
- **R-046 Secret Leak Detection:** Scan configured artifacts and never print detected secret values.
- **R-047 Dependency Risk Scanner:** Report advisories with package, version, source, and scan timestamp.
- **R-048 Software Bill of Materials:** Generate a machine-readable SBOM for a specified build artifact.
- **R-049 Supply Chain Evidence:** Associate source revision, lockfiles, build metadata, and artifact digests.
- **R-050 Security Policy Simulator:** Evaluate policy changes against recorded actions without applying them.

## 6. Evidence and verification
- **R-051 Evidence Graph:** Link runs, agents, actions, artifacts, approvals, tests, and receipts by stable IDs.
- **R-052 Artifact Content Addressing:** Identify stored artifacts by digest computed from actual bytes.
- **R-053 Execution Timeline:** Reconstruct ordered events from durable timestamps and sequence identifiers.
- **R-054 Test Evidence Attachments:** Retain test command, environment, exit status, and output digest.
- **R-055 Diff Verification:** Compare approved diff digest with applied or released diff.
- **R-056 Evidence Completeness Score:** Evaluate completeness against a declared policy and show missing items.
- **R-057 Offline Receipt Verification:** Verify supported receipt formats without network access.
- **R-058 Receipt Export Formats:** Export versioned JSON and human-readable reports from one canonical receipt.
- **R-059 Evidence Retention Policies:** Apply retention/deletion rules and preserve deletion audit events.
- **R-060 External Audit Mode:** Provide read-only evidence access with scoped, revocable permissions.

## 7. Offline AI and performance
- **R-061 Local Model Manager:** Discover, install, configure, and remove supported local models.
- **R-062 Ollama Model Switcher:** Select configured Ollama models and validate endpoint availability.
- **R-063 Model Benchmark Lab:** Benchmark repeatable tasks and record model, hardware, and settings.
- **R-064 WebGPU Runtime Manager:** Detect WebGPU capability without promising unsupported acceleration.
- **R-065 Automatic Model Routing:** Route by capability, privacy, latency, and budget policies.
- **R-066 Token Budget Forecasting:** Estimate token use and distinguish forecasts from actual usage.
- **R-067 Per-Agent Budget Controls:** Enforce token, time, and tool-call limits per agent.
- **R-068 Offline Queue:** Persist queued work locally and require explicit policy for later network execution.
- **R-069 Local Embedding Search:** Index selected local content and support deletion/re-indexing.
- **R-070 Adaptive Context Compression:** Compress context while preserving source references and inspection.

## 8. User experience and collaboration
- **R-071 Command Center Dashboard:** Summarize projects, runs, approvals, budgets, and failures from live state.
- **R-072 Visual Workflow Builder:** Create validated workflows with visible dependencies and permissions.
- **R-073 Drag-and-Drop Agent Canvas:** Edit agent graphs and validate cycles and missing dependencies.
- **R-074 Live Collaboration:** Synchronize authorized actions and prevent silent concurrent-edit loss.
- **R-075 Role-Based Workspaces:** Enforce role-based access to projects, actions, and evidence.
- **R-076 Custom Keyboard Commands:** Support configurable shortcuts with conflict detection.
- **R-077 Natural Language Command Bar:** Translate requests into previewable actions; confirm consequential operations.
- **R-078 Activity Notifications:** Notify on configured state changes and link to relevant runs.
- **R-079 Custom Themes:** Support themes without reducing contrast or accessibility.
- **R-080 Accessibility Mode:** Support keyboard navigation, labels, focus management, and contrast settings.

## 9. Integrations and deployment
- **R-081 GitHub Pull Request Agent:** Prepare PRs from reviewed branches; require approval before create/merge.
- **R-082 GitHub Actions Integration:** Trigger and inspect authorized workflows and associate results with runs.
- **R-083 GitLab Integration:** Use scoped credentials for repository and pipeline operations.
- **R-084 VS Code Integration:** Open supported paths or export workspace metadata without exposing credentials.
- **R-085 MCP Tool Registry:** Register MCP servers with trust, permission, and connection metadata.
- **R-086 Webhook Automation:** Authenticate events, validate payloads, and prevent replay where supported.
- **R-087 Docker Compatibility Bridge:** Integrate with configured Docker endpoint and disclose Docker is external to WebVM.
- **R-088 Cloud Deployment Agent:** Prepare deployment plans and require approval before production changes.
- **R-089 Preview Environment Manager:** Create isolated previews and associate them with source revisions.
- **R-090 Deployment Rollback Agent:** Propose rollback from deployment metadata and require approval.

## 10. Advanced and experimental
- **R-091 Autonomous Project Manager:** Decompose goals into reviewable tasks with dependencies, budgets, and approval gates.
- **R-092 Self-Improving Workflow Engine:** Recommend workflow changes from history; never silently mutate production workflows.
- **R-093 Digital Twin Workspace:** Simulate supported changes in isolation and label simulation results.
- **R-094 AI Architecture Simulator:** Compare proposals against declared constraints and evidence.
- **R-095 Property-Based Test Generator:** Generate tests from explicit invariants and record seeds/reproducibility details.
- **R-096 Chaos Testing Agent:** Inject allowlisted failures only in disposable test environments.
- **R-097 Multi-Model Consensus:** Compare outputs, preserve disagreement, and never present consensus as proof.
- **R-098 Privacy-Preserving Analytics:** Aggregate opt-in telemetry while minimizing source content and secrets.
- **R-099 Verifiable Build Pipeline:** Bind source, build environment, tests, artifact digest, and release record.
- **R-100 KIRO OS Plugin SDK:** Expose versioned extension APIs with permission manifests, compatibility checks, and sandboxing.

## Cross-cutting acceptance criteria
1. Every feature declares trust boundary, permissions, secrets handling, and failure behavior.
2. Completion claims are backed by actual events, artifacts, test results, or explicitly labelled estimates.
3. Destructive, external, financial, publishing, and production actions require explicit approval.
4. Offline claims pass tests with network access disabled.
5. Receipt/API schema changes are versioned and migration-tested.
6. Security-sensitive failures never silently fall back.
7. UI controls have labels, keyboard support, and focus behavior.
8. Data collection is minimized, disclosed, and controllable.
9. CPU, memory, storage, token, and concurrency limits are explicit.
10. Shipped features document setup, limitations, permissions, and verification.
