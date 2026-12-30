# Implementation Roadmap

**Status:** PR1 to PR8 are complete and merged. The items under [Deferred Work](#deferred-work) have not been started; of those, only the BlazePose provider move is already decided ([ADR-0002](adr/0002-initial-body-pose-provider.md)).

This document records how the project moved from a single-file `sketch.js` to the architecture described in `docs/ARCHITECTURE.md`, following the standards in `docs/ENGINEERING.md`. The milestones and PR scopes below are kept as they were planned, so the reasoning behind the sequence stays available. For the code as it is now, see `docs/ARCHITECTURE.md`.

## Vision

Move from one file conflating camera access, model integration, rendering, and application state into the module structure in `docs/ARCHITECTURE.md`, in small, independently reviewable steps, with the app remaining in a working state after every PR.

## Milestones

### Milestone 1 — Architecture Foundation

- **Goal:** Establish native ES modules as the loading mechanism, and the semantic/visual page shell, before any logic is moved.
- **Expected outcome:** The app loads via `type="module"`, with p5 global mode confirmed working under it; the page has real semantic structure and a stylesheet, with a DOM status element present but not yet wired to any logic.
- **Why this order:** Module-loading semantics (PR1) is the one change in this roadmap with a genuinely non-obvious failure mode — isolating it first, alone, means any problem is attributable to exactly one change. The HTML/CSS foundation (PR2) has no technical dependency on PR1, but is grouped here because both are foundational and non-behavioral in the sense that neither moves any application logic.

### Milestone 2 — Modularization

- **Goal:** Split the single sketch file into the modules described in `docs/ARCHITECTURE.md`, in strict dependency order.
- **Expected outcome:** `js/constants.js`, `js/camera.js`, `js/poseNet.js`, `js/state.js`, and `js/renderer.js` exist as separate modules; `js/main.js` is reduced to orchestration.
- **Why this order:** Constants have no dependents until something imports them, so they come first (PR3). Camera acquisition has no dependents among the new modules yet (PR4). PoseNet integration is the first point a shared state module is actually necessary — see `docs/ARCHITECTURE.md`'s Design Principles — so state is introduced there, not earlier (PR5). Rendering depends on both constants and state, so it comes last in this milestone (PR6).

### Milestone 3 — UI & Accessibility

- **Goal:** Move status, loading, and error messaging from canvas-drawn text to the accessible DOM element added in Milestone 1.
- **Expected outcome:** `js/ui.js` exists; `renderer.js` no longer draws any text; the canvas is purely the visualization surface.
- **Why this order:** This is the one deliberately visible behavior change in the roadmap. It's sequenced last in this group specifically because it depends on the DOM element already existing (PR2) and on `state.js`/`renderer.js` already being in their final shape (PR5/PR6) — so this PR's diff is small and isolated rather than entangled with the larger structural moves.

### Milestone 4 — Documentation Reconciliation

- **Goal:** Confirm the as-built code matches `docs/ARCHITECTURE.md`, and update `README.md` for the new setup requirements.
- **Expected outcome:** No drift between documentation and code; a new contributor can follow the README from a clean clone.
- **Why this order:** Written last, against the real end state, not a moving target.

## Pull Request Roadmap

### PR1 — Migrate to ES Modules (keep p5 global mode)

- **Objective:** Adopt native ES modules as the loading mechanism, without changing how p5 is used.
- **Scope:** Add `type="module"` to the script tag; rename/move `sketch.js` → `js/main.js`; add `window.setup = setup; window.draw = draw;` so p5's global-mode detection still finds them. No other logic changes.
- **Expected files:** `index.html`, `sketch.js` → `js/main.js`.
- **Risks:** The failure mode if the `window` bridge is wrong or misplaced is silent — no canvas, no thrown error. The page now requires serving; `file://` fails outright rather than unreliably.
- **Manual testing:** Serve via local HTTP server; confirm canvas renders and console shows the model-loaded message. Confirm `file://` now fails to load the script (expected). Confirm no module-related console errors. Confirm behavior is otherwise identical to pre-PR.
- **Dependencies:** None — first PR in the sequence.

### PR2 — HTML/CSS Foundation

- **Objective:** Introduce semantic HTML structure and a dedicated stylesheet, including an inert DOM status region, with zero JS behavior change.
- **Scope:** Add `<header>`, `<main>` with a canvas container and a `<p id="status" aria-live="polite">` (unused by JS for now), optional `<footer>`. Add `css/styles.css` per `docs/ENGINEERING.md`'s CSS Standards.
- **Expected files:** `index.html`, new `css/styles.css`.
- **Risks:** Purely additive; low risk. The canvas may not yet sit inside the new container visually, since `.parent(...)` isn't wired until PR6 — call this out in review so it isn't read as a bug.
- **Manual testing:** Header/title/subtitle render correctly; stylesheet applies correctly in light and dark OS theme; canvas still renders and functions; no console errors.
- **Dependencies:** PR1 (module loading must already work).

### PR3 — Extract `constants.js`

- **Objective:** Move all configuration values into `js/constants.js`.
- **Scope:** Move canvas dimensions, frame rate, confidence threshold, keypoint/skeleton sizing, and color values as named exports; update `js/main.js` imports.
- **Expected files:** new `js/constants.js`, `js/main.js`.
- **Risks:** Very low; the only realistic mistake is a typo'd literal during the move.
- **Manual testing:** Canvas size, frame rate, confidence filtering, and colors all unchanged; no console errors.
- **Dependencies:** PR1.

### PR4 — Extract `camera.js`

- **Objective:** Move camera permission handling, capture creation, and error classification into `js/camera.js`.
- **Scope:** Move the `getUserMedia` feature check, permission request, track-stopping, and capture creation/sizing into an exported function returning a promise. `main.js` handles the result in its own local variables — no `state.js` yet, per `docs/ARCHITECTURE.md`'s Design Principles.
- **Expected files:** new `js/camera.js`, `js/main.js`.
- **Risks:** The promise chain's ordering must be preserved exactly. The permission-denied path is awkward to re-test repeatedly (browsers remember a grant/denial per origin) — flag this for the reviewer.
- **Manual testing:** Camera access still prompts and succeeds; denying permission still shows the same error message; "not supported" path still triggers if `getUserMedia` is unavailable; no change in timing after granting permission.
- **Dependencies:** PR3.

### PR5 — Extract `poseNet.js` + introduce `state.js`

- **Objective:** Extract the provider adapter (`js/poseNet.js` at this stage) and introduce `js/state.js` holding the latest perception frame, per [ADR-0001](adr/0001-perception-frame-contract.md).
- **Scope:** The adapter wraps the existing PoseNet integration and converts its output into perception frames conforming to `docs/specifications/perception-frame-schema.md` (including a transitional `posenet-17` topology descriptor), writing them via `state.js`'s setters. `state.js` exports getter/setter functions for the latest frame, model-ready flag, and camera error (consolidated here from `main.js`). `draw()` reads frames from `state.js` instead of local variables, deriving skeleton segments from the topology descriptor's connections rather than the provider's skeleton array. The provider swap to BlazePose ([ADR-0002](adr/0002-initial-body-pose-provider.md)) is **not** part of this PR; it follows as its own PR once this seam exists, replacing the adapter's internals and name.
- **Expected files:** new `js/poseNet.js` (provider adapter + topology descriptor constant), new `js/state.js`, `js/main.js`, a small call-site change in `js/camera.js`.
- **Risks:** The largest file-count PR in this milestone, and the first to change how data flows even though what happens doesn't change — review should specifically verify read/write timing is unchanged. Confirm no generic detector abstraction was introduced (per Non-goals in `docs/ARCHITECTURE.md`).
- **Manual testing:** Loading state, model-ready transition, and pose/skeleton rendering identical to before; confidence filtering still works; no unused fields left in `state.js`; emitted frames spot-checked against the schema (capture-time timestamp, normalized coordinates, dense landmark array).
- **Dependencies:** PR4.

### PR6 — Extract `renderer.js`

- **Objective:** Move `setup`, `draw`, and all drawing helpers into `js/renderer.js`.
- **Scope:** Move the p5 lifecycle functions and drawing helpers into `renderer.js`, importing `constants.js`/`state.js`. `main.js` imports and binds `setup`/`draw` to `window`. Wire `createCanvas(...).parent(...)` to the PR2 container.
- **Expected files:** new `js/renderer.js`, `js/main.js`.
- **Risks:** Largest single file move; main risk is an omitted import, which should surface immediately as a runtime error, not a silent failure.
- **Manual testing:** Canvas correctly positioned inside the PR2 layout container; all rendering behavior identical; no console errors on load.
- **Dependencies:** PR5.

### PR7 — `ui.js` + move status messaging to the DOM

- **Objective:** Introduce `js/ui.js` to reflect `state.js` in the PR2 status element; remove canvas-drawn status/loading/error text from `renderer.js`.
- **Scope:** `ui.js` exports a function that updates the `#status` element's text/visibility/styling based on `state.js`. Remove the canvas-based status branches from `draw()` — during loading/error states the canvas renders nothing; all messaging comes from the DOM.
- **Expected files:** new `js/ui.js`, `js/renderer.js`, `js/main.js`, possibly a small CSS addition for error-state styling.
- **Risks:** The one deliberately visible UX change in the roadmap — status text moves from inside the canvas to the DOM. Flag this explicitly so it isn't mistaken for a regression. Needs verification that the `aria-live` region actually announces correctly, not just visually.
- **Manual testing:** Status/loading/error messages appear in the DOM, not on canvas; canvas renders no text during these states; `aria-live` region confirmed to announce changes; error styling visually distinct and passes a contrast check; status clears once tracking starts.
- **Dependencies:** PR2 and PR6.

### PR8 — Documentation reconciliation

- **Objective:** Confirm `docs/ARCHITECTURE.md` matches the as-built code, and update `README.md` for the new setup requirements.
- **Scope:** Correct any deviations between the documented target architecture and what was actually implemented across PR1–PR7. Update README's setup instructions — a local server is now required, not merely recommended, since plain `file://` no longer works at all once ES modules are in use.
- **Expected files:** `README.md`, `docs/ARCHITECTURE.md` (only if implementation deviated from the documented design).
- **Risks:** Very low; the only real risk is documentation drift, mitigated by writing this last, against the finished code.
- **Manual testing:** Follow the README's setup steps from a clean clone and confirm they work exactly as written; confirm the documented module list and dependency graph match the repository.
- **Dependencies:** PR1–PR7 (all prior work).

## Dependency Diagram

```
PR1  ES module migration
 ├── PR2  HTML/CSS foundation ───────────────────────┐
 └── PR3  Extract constants.js                       │
        └── PR4  Extract camera.js                   │
               └── PR5  Extract poseNet.js + state.js │
                      └── PR6  Extract renderer.js    │
                             └── PR7  ui.js + DOM status  ←──┘
                                    └── PR8  Documentation reconciliation
```

PR2 and PR3 both only depend on PR1 and could proceed in parallel; they're sequenced here for a single-track history. PR7 is the only PR with two real dependencies (PR2's markup and PR6's finished renderer).

## Deferred Work

Excluded from this roadmap, and why:

- **Gesture recognition / sign-language interpretation.** New feature work requiring a hand/finger-tracking model in addition to PoseNet — a separate scope, not a continuation of this modularization.
- **Generic detector abstraction.** Deferred until a second model actually exists; building it now would be exactly the premature generalization `docs/ENGINEERING.md` warns against. (The perception frame contract, [ADR-0001](adr/0001-perception-frame-contract.md), is a data contract, not this abstraction.)
- **p5 instance mode.** No concrete technical need identified for this project today; revisit only if a second concurrent sketch or an isolated-testing requirement arises.
- **Provider migration to BlazePose and the accompanying ml5 upgrade.** Decided in [ADR-0002](adr/0002-initial-body-pose-provider.md) — no longer an open question — but sequenced outside this roadmap's PRs: it lands as its own PR at the provider-adapter seam established by PR5/PR6. p5.js version bumps remain a separate, undecided item.
- **Multi-model composition (pose + hands + face).** Requires a compositor joining independently-timed landmarker outputs into coherent frames. Trigger: when hand/face tracking work begins for the sign-language milestone.
- **Shared frame-history buffer.** Temporal consumers own their own buffers until a second such consumer exists. Trigger: the second consumer needing frame history.
- **Session-file format specification.** Persisted recordings need a self-describing file format (see the schema's persistence principles). Trigger: when session recording is implemented.
- **Configuration controls / model selection UI.** No control exists yet to build a UI for; `ui.js` is structured so this becomes a small additive change later, not a redesign.
- **Runtime statistics / performance metrics.** An additive future module, not part of restructuring the current code.
- **Session recording / pose data export.** New feature work with its own data-format and UI decisions, out of scope for a structural roadmap.
- **Automated browser tests and CI.** The app's logic is covered by tests that run with `node --test` (see `docs/ENGINEERING.md`). Testing in real browsers, or running the tests on every push, would add a dependency or infrastructure. Trigger: when the provider migration to BlazePose begins.
