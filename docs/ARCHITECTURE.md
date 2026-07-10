# Architecture

This document describes the target technical architecture for the PoseNet demo project. It reflects decisions made during the planning phase, ahead of the implementation roadmap in `ROADMAP.md`. As modules land, this document should be kept in sync with the as-built code — see `ROADMAP.md`'s final milestone.

## Project Vision

The project is a browser-based, real-time human pose detection and visualization tool built on p5.js and ml5.js/PoseNet. Its long-term purpose is threefold:

- A vehicle for learning modern JavaScript practices without the abstraction of a framework or build system.
- A portfolio-quality codebase: small, readable, and deliberately structured rather than accreted.
- A foundation for future gesture-recognition and sign-language-interpretation work, without requiring an architectural rewrite when that work begins.

The current implementation is pose detection and visualization only. Gesture recognition and sign-language interpretation are not implemented; this document describes how the architecture accommodates them later, not how they work now.

## Architecture Overview

The application has five responsibilities, each owned by exactly one module:

1. **Acquire a video stream** from the user's webcam, handling permission and support failures explicitly.
2. **Run pose estimation** against that stream using PoseNet, forwarding results as they arrive.
3. **Hold current application state** — the latest pose/skeleton data and initialization status — as the single surface other modules read and write through.
4. **Render** the video and pose overlay to a canvas, driven entirely by current state.
5. **Reflect status to the user** through accessible DOM elements, independent of canvas rendering.

A sixth file, `main.js`, exists purely to wire these five together in the correct order; it contains no detection, rendering, or state logic of its own.

The project uses native ES modules (no bundler) and p5.js in global mode. Global mode is retained deliberately — see Design Principles.

## Module Responsibilities

### `main.js`

- **Purpose:** Composition root and application bootstrap.
- **Responsibilities:** Sequence initialization (camera → PoseNet → state → rendering/UI); bind `setup`/`draw` to `window` so p5's global-mode detection finds them; route camera/model failures into shared state.
- **Dependencies:** `constants.js`, `state.js`, `camera.js`, `poseNet.js`, `renderer.js`, `ui.js`. It is the only module permitted to depend on all others.
- **Public interface:** None. It is the entry point; nothing imports it.

### `constants.js`

- **Purpose:** Single source of truth for tunable values.
- **Responsibilities:** Canvas dimensions, target frame rate, confidence threshold, keypoint/skeleton sizing, color values.
- **Dependencies:** None.
- **Public interface:** Named constant exports, grouped by concern (dimensions/timing, sizing/thresholds, colors).

### `state.js`

- **Purpose:** The one shared, mutable surface every other module reads or writes through.
- **Responsibilities:** Hold current pose, current skeleton, model-ready flag, and camera error message. Expose explicit named functions for reading and updating each, rather than raw mutable exports.
- **Dependencies:** None.
- **Public interface:** A getter and setter per piece of state (current pose, current skeleton, model-ready flag, camera error).

### `camera.js`

- **Purpose:** Acquire a usable webcam video stream.
- **Responsibilities:** Feature-detect `getUserMedia` support; request permission; classify failure (unsupported vs. denied) with a specific message; create and size the p5 video capture on success.
- **Dependencies:** `constants.js` (capture dimensions).
- **Public interface:** A single function that requests camera access, resolving with a ready video capture or rejecting with a specific failure reason.

### `poseNet.js`

- **Purpose:** The only module coupled to `ml5.poseNet`.
- **Responsibilities:** Initialize PoseNet against a given video capture; handle the model-loaded callback; handle pose-detection events; write results into shared state.
- **Dependencies:** `state.js`.
- **Public interface:** A single function that starts PoseNet against a given video capture.

Named `poseNet.js`, not `poseDetector.js` or a generic `detector.js` — see Non-goals. It will only grow a generic shape once a second model actually exists.

### `renderer.js`

- **Purpose:** The only module coupled to p5's drawing API; turns current state into pixels.
- **Responsibilities:** p5 `setup`/`draw`; draw the mirrored video; draw keypoints and skeleton segments that meet the confidence threshold. No status/error text — that is DOM-rendered by `ui.js`.
- **Dependencies:** `constants.js`, `state.js`.
- **Public interface:** Exports `setup` and `draw`, which `main.js` binds to `window`.

### `ui.js`

- **Purpose:** Reflect application state in the accessible DOM, independent of canvas rendering.
- **Responsibilities:** Update the status/error DOM element's text and visibility based on shared state (camera error, model-ready).
- **Dependencies:** `state.js`.
- **Public interface:** A function that synchronizes the DOM status element with current state.

## Dependency Graph

```
main.js
│
├── constants.js
├── state.js
│
├── camera.js
│     └── constants.js
│
├── poseNet.js
│     └── state.js
│
├── renderer.js
│     ├── constants.js
│     └── state.js
│
└── ui.js
      └── state.js
```

`constants.js` and `state.js` have no dependencies. No module outside `main.js` imports more than one layer away from its own concern — `renderer.js` and `ui.js` never import `camera.js` or `poseNet.js` directly, and `camera.js`/`poseNet.js` never import `renderer.js` or `ui.js`.

## Data Flow

```
Camera
  ↓
PoseNet
  ↓
Shared State
  ↓
Renderer
  ↓
DOM UI
```

This diagram simplifies one detail: Renderer and DOM UI are independent, parallel consumers of Shared State, not a sequential pipeline — both read the same state on their own schedule (the p5 draw loop for Renderer, state-change handling for DOM UI) and neither depends on the other. Camera and PoseNet are producers; Renderer and DOM UI are consumers; Shared State is the only channel between them. No producer calls a consumer directly, and no consumer calls a producer.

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
- *Why it exists:* `state.js` exists because pose data arrives asynchronously via a PoseNet callback while `draw()` runs on its own independent per-frame timing — two independently-timed flows that can only communicate through persisted memory, not a direct function call.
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

- **Gesture recognition:** A new module reads `currentPose`/`currentSkeleton` from `state.js` the same way `renderer.js` does, and writes a new field (e.g., current gesture) back. No existing module changes.
- **Multiple ML models:** `poseNet.js` remains PoseNet-specific until a second model exists. Only then is a shared "model integration" shape extracted — generalized from two real cases, not designed in the abstract now.
- **Session recording:** A new module subscribes to `state.js` and buffers it over time. It never needs to touch `camera.js`, `poseNet.js`, or `renderer.js`.
- **Runtime statistics:** A new module reads p5's frame timing and renders via `ui.js`'s existing DOM-update pattern — an additive UI element, not a rendering-logic change.
- **Configuration UI:** New controls (in `ui.js`, or a new module once `ui.js` grows past a reasonable size) write into a settings section of `state.js`. `renderer.js`/`poseNet.js` read those settings the same way they read `constants.js` today.

Every item above is additive at the `state.js` boundary. That boundary exists specifically so future growth doesn't require restructuring what's already built.

## Non-goals

This architecture intentionally avoids:

- React, Vue, Angular, or any other UI framework.
- TypeScript.
- Bundlers or a build step of any kind.
- Bootstrap, Tailwind, or any CSS framework.
- p5 instance mode, absent a concrete technical need (multiple concurrent sketches, or an isolated-testing requirement) — global mode plus an explicit `window` bridge is sufficient today.
- A generic "detector" or "model" interface before a second model actually exists.
- Speculative modules or configuration for features not yet built (recording, stats, gesture recognition).
- A dedicated state-management library — a plain object behind named functions is sufficient at this scale.
