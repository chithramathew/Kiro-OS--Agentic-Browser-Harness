# KIRO OS v3 — Architecture Decision Records

## ADR-001: Modular monolith before microservices
**Decision:** Keep domain modules in one API application, with separate worker processes.  
**Why:** Reduce operational overhead while preserving testable boundaries and independent worker scaling.  
**Revisit when:** team ownership, throughput, availability or blast-radius requirements justify extraction.

## ADR-002: PostgreSQL is authoritative
**Decision:** Persist run state, approvals, leases, event index and receipt metadata in PostgreSQL.  
**Why:** Transactions and compare-and-swap transitions simplify correctness. Use object storage for large immutable artifacts.  
**Revisit when:** measured event throughput or retention needs require partitioning or a separate event store.

## ADR-003: Transactional outbox and at-least-once jobs
**Decision:** Commit state changes and outbox events in one transaction; workers consume jobs at least once with idempotency.  
**Why:** Avoid dual-write loss and tolerate worker crashes.  
**Consequence:** Every handler and external side effect must be idempotent or reconcilable.

## ADR-004: Capability broker over raw credentials
**Decision:** Workers receive short-lived, resource-scoped capabilities; provider adapters resolve credentials just in time.  
**Why:** Limit blast radius and prevent secrets entering prompts or logs.

## ADR-005: Browser WebVM is a provider, not a security guarantee
**Decision:** v86 WebVM remains useful for local interactive execution and demos but is not equivalent to a remote microVM or hostile multi-tenant isolation.  
**Why:** Browser emulation has different host and threat boundaries.

## ADR-006: Evidence service owns digests and receipt signer
**Decision:** Evidence service hashes stored bytes; signer is inaccessible to agents/workers.  
**Why:** Prevent agent-authored digests and arbitrary worker signing. Hash, chain, signature, test execution and zkVM proof are separate statuses.

## ADR-007: Human approval binds exact side effects
**Decision:** Approval snapshot binds repository identity, base commit, diff, evidence, policy and requested effects.  
**Why:** Generic approval is too broad and vulnerable to stale or substituted changes.

## ADR-008: No dedicated queue/cache until measured
**Decision:** Begin with PostgreSQL outbox/queue abstraction and database-backed read models.  
**Why:** Avoid unnecessary infrastructure. Add Redis or a broker only when measurements show a need.

## ADR-009: UI and CLI share one API and policy model
**Decision:** All clients use the same versioned API and authorization checks.  
**Why:** Prevent permission drift and duplicated business logic.