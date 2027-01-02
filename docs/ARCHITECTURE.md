# Architecture

This document describes the technical architecture of the pose detection demo as built. Anything planned but not yet implemented is labelled as planned and links to the decision behind it.

## Project Vision

The project is a browser-based, real-time human pose detection and visualization tool built on p5.js and MediaPipe. Its long-term purpose is threefold:

- A vehicle for learning modern JavaScript practices without the abstraction of a framework or build system.
- A portfolio-quality codebase: small, readable, and deliberately structured rather than accreted.
- A foundation for future gesture-recognition and sign-language-interpretation work, without requiring an architectural rewrite when that work begins.

The current implementation is pose detection and visualization only. Gesture recognition and sign-language interpretation are not implemented; this document describes how the architecture accommodates them later, not how they work now.

## Architecture Overview

The application has five responsibilities, each owned by one module:

1. **Acquire a video stream** from the user's webcam, handling permission and support failures explicitly.
2. **Run pose estimation** against that stream using the current provider (MediaPipe BlazePose, chosen in [ADR-0002](adr/0002-initial-body-pose-provider.md)), emitting a perception frame for each video frame it processes.
3. **Hold current application state** — the latest perception frame and initialization status — as the single surface other modules read and write through.
4. **Render** the video and pose overlay to a canvas, driven entirely by current state.
5. **Reflect status to the user** through accessible DOM elements, independent of canvas rendering.

Three more modules complete the app. `poseWorker.js` runs the model for the second responsibility, away from the page. `main.js` exists purely to wire these five together in the correct order; it contains no detection, rendering, or state logic of its own. `constants.js` holds the fixed values they share.

The project uses native ES modules (no bundler) and p5.js in global mode. Global mode is retained deliberately — see Design Principles.

## Module Responsibilities

### `main.js`

- **Purpose:** Composition root and application bootstrap.
- **Responsibilities:** Sequence initialization (canvas → model → camera → detection), so the camera is only on while its picture is in use; turn the camera off when anything fails; bind `setup`/`draw` to `window` so p5's global-mode detection finds them; record in shared state when the camera is ready, and when the camera, the model, or a library fails.
- **Dependencies:** `state.js`, `camera.js`, `blazePose.js`, `renderer.js`, `ui.js`. It is the only module permitted to depend on all others.
- **Public interface:** None. It is the entry point; nothing imports it.

### `constants.js`

- **Purpose:** Single source of truth for tunable values.
- **Responsibilities:** Camera and canvas sizes, target frame rate, perception frame version, model-load timeout, confidence threshold, keypoint/skeleton sizing, color values.
- **Dependencies:** None.
- **Public interface:** Named constant exports, grouped by concern (dimensions/timing, sizing/thresholds, colors).

### `state.js`

- **Purpose:** The one shared, mutable surface every other module reads or writes through.
- **Responsibilities:** Hold the latest perception frame (an immutable snapshot, reference-swapped on update — see the [Perception Frame Schema](specifications/perception-frame-schema.md)) and what decides the app's status (the current error message, and whether the model and camera are ready). Turn those into one app status, so that every consumer agrees on it. Derived results (e.g., a future gesture classification) are added as further named fields by their producing modules. Expose explicit named functions for reading and updating each, rather than raw mutable exports.
- **Dependencies:** None.
- **Public interface:** A getter and setter for the latest frame and for the error message; a setter each for model and camera readiness; and `getAppStatus()`, which returns whether the app has failed, is loading the model, is waiting for the camera, or is running.

Frame *history* deliberately does not live here: temporal consumers own their own buffers until a second such consumer justifies a shared one.

### `camera.js`

- **Purpose:** Acquire a usable webcam video stream.
- **Responsibilities:** Feature-detect `getUserMedia` support; open the camera once; classify failure (unsupported, denied, not found, in use, or lost while running) with a specific message; play the stream in a video element.
- **Dependencies:** `constants.js` (preferred camera size).
- **Public interface:** A function that requests camera access, resolving with a playing video element or rejecting with an error whose message can be shown to the user; a function that rejects when the camera is lost; and a function that turns the camera off.

### `blazePose.js` (provider adapter)

- **Purpose:** The provider adapter. Together with `poseWorker.js`, it is the only code coupled to the provider SDK (MediaPipe).
- **Responsibilities:** Check that the browser has what MediaPipe needs; start the worker, and report a slow or failed load; run detection on successive video frames at the camera's current frame size; convert provider output into perception frames conforming to the schema, with no poses when nobody is visible; write frames into shared state. Provider objects never cross this module's boundary ([ADR-0001](adr/0001-perception-frame-contract.md)).
- **Dependencies:** `constants.js` (model-load timeout, perception frame version) and `state.js`, plus its own topology descriptor constant. It starts `poseWorker.js`, and talks to it only through messages.
- **Public interface:** A function that loads the model, a function that detects on a given video element, and the topology descriptor `main.js` hands to the renderer.

Named for the provider it wraps, not `detector.js` or a generic abstraction; see Non-goals. A second concurrent provider, if ever added, would be a sibling adapter.

### `poseWorker.js` (provider adapter, worker side)

- **Purpose:** Run the model in a Web Worker. A detection holds up whatever thread it runs on, and the page would stutter if it ran there.
- **Responsibilities:** Download MediaPipe and the model; detect the landmarks in one picture at a time; answer every message with a result or an error.
- **Dependencies:** MediaPipe, downloaded from a pinned version on a CDN. It imports nothing else from the app.
- **Public interface:** The two messages described at the top of the file, used only by `blazePose.js`.

### `renderer.js`

- **Purpose:** The only module coupled to p5's drawing API; turns current state into pixels.
- **Responsibilities:** p5 `setup`/`draw`; keep the canvas in the camera's shape; draw the mirrored video; draw keypoints and skeleton segments that meet the confidence threshold. No status/error text — that is DOM-rendered by `ui.js`.
- **Dependencies:** `constants.js`, `state.js`.
- **Public interface:** Exports `setup` and `draw`, which `main.js` calls from the `window` functions p5 looks for.

### `ui.js`

- **Purpose:** Reflect application state in the accessible DOM, independent of canvas rendering.
- **Responsibilities:** Update the status/error DOM element's text and visibility based on the app status and error message in shared state.
- **Dependencies:** `state.js`.
- **Public interface:** A function that synchronizes the DOM status element with current state.

## Dependency Graph

```
main.js
│
├── state.js
│
├── camera.js
│     └── constants.js
│
├── blazePose.js (provider adapter)
│     ├── constants.js
│     ├── state.js
│     └── poseWorker.js (by messages only)
│
├── renderer.js
│     ├── constants.js
│     └── state.js
│
└── ui.js
      └── state.js
```

`constants.js` and `state.js` have no dependencies. No module outside `main.js` imports more than one layer away from its own concern — `renderer.js` and `ui.js` never import `camera.js` or the provider adapter directly, and `camera.js`/the adapter never import `renderer.js` or `ui.js`.

## Data Flow

```
Camera
  ↓
Provider adapter (BlazePose, in a worker)
  ↓
Shared State (perception frames)
  ↓
Renderer
  ↓
DOM UI
```

This diagram simplifies one detail: Renderer and DOM UI are independent, parallel consumers of Shared State, not a sequential pipeline. `main.js` runs both from the p5 draw loop, where Renderer redraws every time and DOM UI changes the page only when its message changes. Neither depends on the other. Camera and the provider adapter are producers; Renderer and DOM UI are consumers; Shared State is the only channel between them. No producer calls a consumer directly, and no consumer calls a producer.

## Design Principles

**Single responsibility per module**
- *Why it exists:* The original single-file sketch conflated permission handling, ML integration, rendering, and state into one file, making it hard to extend safely.
- *Benefits:* Each file can be understood, reviewed, and changed in isolation; adding a capability means adding a file, not editing an unrelated one.
- *Trade-offs:* More files to navigate for a project this small; understanding the full request lifecycle means reading several files instead of one.

**One-directional dependency graph**
- *Why it exists:* Prevents circular imports and hidden coupling between concerns meant to stay independent.
- *Benefits:* Any module can be reasoned about — and eventually tested — without loading the whole app; a change in `camera.js` cannot silently break `renderer.js`.
- *Trade-offs:* Occasionally requires routing data through `state.js` where a direct call would be shorter to write.

**Shared state introduced only when justified**
- *Why it exists:* `state.js` exists because pose data arrives asynchronously from the provider adapter's detection loop while `draw()` runs on its own independent per-frame timing — two independently-timed flows that can only communicate through persisted memory, not a direct function call.
- *Benefits:* Avoids a state-management abstraction before there is a concrete problem it solves; keeps the shared surface small and auditable.
- *Trade-offs:* The pattern isn't applied uniformly — some data could theoretically flow through direct calls instead — which is a deliberate inconsistency, not an oversight.

**Rendering and detection logic kept separate**
- *Why it exists:* What counts as "detected" (confidence filtering, future gesture classification) is a modeling decision; how it's drawn is a presentation decision. Conflating them was already a smell in the original sketch.
- *Benefits:* A future gesture classifier can consume the same state `renderer.js` reads today, without either module changing.
- *Trade-offs:* Requires an extra hop through shared state instead of computing a decision inline inside a drawing loop.

**Progressive modularization over a single rewrite**
- *Why it exists:* A wholesale rewrite risks a long-lived, hard-to-review branch and a period where the app doesn't run.
- *Benefits:* Every step keeps the app in a working, reviewable state; risk is distributed across many small changes instead of concentrated in one.
- *Trade-offs:* The end-state architecture takes longer to reach than a single rewrite would; intermediate states are architecturally incomplete by design (e.g., `camera.js` extracted before `state.js` exists).

## Future Expansion

- **Gesture recognition:** A new module reads the latest perception frame from `state.js` the same way `renderer.js` does (owning its own history buffer for temporal windows), and writes a derived result back as a new field. No existing module changes.
- **Multiple ML models:** each provider is its own adapter emitting perception frames. A shared behavioral abstraction over providers is extracted only if two real adapters ever justify it — generalized from real cases, not designed in the abstract now.
- **Session recording:** A new module subscribes to `state.js` and buffers frames over time. It never needs to touch `camera.js`, the provider adapter, or `renderer.js`.
- **Runtime statistics:** A new module reads p5's frame timing and renders via `ui.js`'s existing DOM-update pattern — an additive UI element, not a rendering-logic change.
- **Configuration UI:** New controls (in `ui.js`, or a new module once `ui.js` grows past a reasonable size) write into a settings section of `state.js`. `renderer.js` and the provider adapter read those settings the same way they read `constants.js` today.

Every item above is additive at the `state.js` boundary. That boundary exists specifically so future growth doesn't require restructuring what's already built.

## Non-goals

This architecture intentionally avoids:

- React, Vue, Angular, or any other UI framework.
- TypeScript.
- Bundlers or a build step of any kind.
- Bootstrap, Tailwind, or any CSS framework.
- p5 instance mode, absent a concrete technical need (multiple concurrent sketches, or an isolated-testing requirement) — global mode plus an explicit `window` bridge is sufficient today.
- A generic "detector" or "model" interface before a second model actually exists. (The perception frame contract, [ADR-0001](adr/0001-perception-frame-contract.md), is not such an interface: it standardizes the *data* consumers read, not a behavioral abstraction over providers.)
- Speculative modules or configuration for features not yet built (recording, stats, gesture recognition).
- A dedicated state-management library — a plain object behind named functions is sufficient at this scale.

## Documentation Ownership

Every engineering concern has exactly one authoritative document. Everything else may reference it, never restate it.

| Concern | Canonical document |
|---|---|
| Overall module architecture, dependency direction, data flow, state responsibilities | This document |
| Engineering standards, Git workflow, review checklist, testing strategy | `ENGINEERING.md` |
| Implementation sequencing, PR scopes, deferred work and its triggers | `ROADMAP.md` |
| The decision to own a pose data contract (rationale, alternatives, revisit conditions) | [ADR-0001](adr/0001-perception-frame-contract.md) |
| Normative frame schema: fields, semantics, invariants, versioning, topology descriptor format | [Perception Frame Schema](specifications/perception-frame-schema.md) |
| Provider selection, evidence, runner-up record, revisit conditions | [ADR-0002](adr/0002-initial-body-pose-provider.md) |
| Confidence threshold *values* (provider-scoped) | Implementation configuration (`constants.js`), not documentation |
| Session-file format | Reserved — a future specification, authored when recording is implemented |

Reference direction is one-way and acyclic: the schema references nothing; ADRs reference only the schema (and each other, downstream); this document references ADRs and the schema; `ENGINEERING.md` references the schema and this document; `ROADMAP.md` may reference everything. Nothing references `ROADMAP.md`.
