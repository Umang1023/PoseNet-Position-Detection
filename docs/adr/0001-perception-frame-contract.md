# ADR-0001: Project-Owned Perception Frame Contract

**Status:** Accepted · **Date:** 2026-07-14 · **Normative artifact:** [Perception Frame Schema v1.0.0](../specifications/perception-frame-schema.md)

## Context

Pose data currently flows through the application in the shape emitted by ml5 0.2.3's PoseNet API (`keypoint.position.x`, `keypoint.score`). ADR-0002 commits the project to BlazePose via ml5 1.x, whose output shape differs (`keypoint.x`, `keypoint.confidence`, plus `keypoints3D`) — a provider transition with a breaking shape change is therefore already scheduled, not hypothetical. Independently, the modularization roadmap introduces a shared state module whose data shape every future consumer (renderer, gesture recognition, recording) will read; whatever shape that module holds becomes a de facto contract the moment it exists. The real choice is between defining that contract deliberately or inheriting one accidentally from whichever wrapper library the project happens to use — and ml5's own output is itself a lossy adaptation of MediaPipe's richer output (it collapses visibility/presence into a single score and leaves its coordinate space undocumented).

## Decision

The project defines and owns a **perception frame contract**. All pose data crosses module and persistence boundaries only as perception frames. The normative definition is delegated to the Perception Frame Schema, pinned at v1.0.0; this record deliberately contains no field definitions.

Ownership scope, stated precisely: the project owns the frame structure, its invariants, and the right to version them. Landmark-level semantics (confidence meaning, world-landmark origin, depth definition) remain the provider's semantics, hosted inside the frame with attribution — the contract declares them; it does not translate them.

## Alternatives considered

- **Raw provider output as the contract.** Rejected: couples every consumer and every future recording to one vendor's shape, and guarantees renderer rework at the already-scheduled provider swap.
- **A fuller abstraction layer** (topology registry, generic track container, persistence/encoding framework). Rejected in a dedicated falsification review: each element duplicated either vendor-provided data or the schema's own versioning rule, at real cognitive cost.
- **Defer any contract until recording exists.** Rejected on timing: the state module's shape must be designed during modularization regardless; deferring produces an accidental contract now plus a migration later.

## Consequences

- The scheduled PoseNet→BlazePose swap is contained to one adapter; the renderer and later consumers are written once, against the contract.
- Temporal consumers (gesture windows) get capture-time timestamps; recordings, when they exist, serialize frames that remain interpretable independently of any provider.
- Costs accepted: a thin permanent translation layer; hosted vendor semantics rather than vendor independence at the landmark level; newcomers meet the project's frame before the vendor's API.
- The contract partitions migration blast radius; it does not eliminate it. A consumer whose logic depends on a specific topology (e.g., a classifier trained on `blazepose-33` features) still breaks if the topology changes — the contract makes that dependency explicit and checkable rather than silent.

## Revisit conditions

- Additive versioning proves structurally insufficient to express a needed capability; or
- the project formally abandons the multi-consumer trajectory (gesture and sign-language work), at which point the contract may be collapsed into its sole remaining consumer.
