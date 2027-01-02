# Engineering Standards

This document defines how this project is built. Every recommendation below is justified for this specific codebase — a small, framework-free, browser-based project meant to teach modern JavaScript, read as a portfolio piece, and grow toward gesture recognition without a rewrite. Where a recommendation departs from common practice, the trade-off is stated explicitly.

## Project Philosophy

- **Simplicity.** Adopt a tool or abstraction only when this codebase has a concrete problem it solves, not because it is standard elsewhere. The project should remain understandable without first learning a framework or build system.
- **Explicitness.** Prefer code that states its behavior directly over code that is clever or terse. Without TypeScript, naming and structure are the only signal a reader has about what a function does across a file boundary.
- **Separation of concerns.** Camera, model integration, rendering, and UI stay in files with one job each, so a new capability is a new file, not edits scattered through unrelated code.
- **Progressive enhancement.** The app degrades to a clear message, never a silent failure or crash — a principle informed by a real, shipped bug (an uninitialized capture crashing `setup()`).
- **Accessibility.** Anything the user needs to know must exist in the DOM, not only as canvas pixels.
- **Incremental development.** Grow in small, reviewable steps; introduce an abstraction only when a second concrete case justifies it.
- **Maintainability over cleverness.** Optimize for being modified later by someone who wasn't the original author.

## JavaScript Standards

- **Modules:** one file, one responsibility, describable in a single sentence. If describing a file's purpose needs "and," it should be two files.
- **Exports:** named exports only, no default exports. This departs from common practice, so the trade-off: a default export lets every importer choose its own local name for the same thing, so the same function can end up called differently in different files — actively harmful in a codebase meant to be read and searched by a learner. Named exports force one canonical name project-wide and nudge toward small, individually-importable functions rather than one large object per file.
- **Function design:** small functions with one nameable purpose. Prefer pure functions (input → output, no hidden side effect) wherever the job doesn't specifically require touching shared state, the DOM, or the canvas. Side-effecting functions get verb names that state the effect (e.g., a function that records a camera error should read as doing exactly that).
- **Immutability:** `const` by default; `let` only for genuinely reassigned bindings. Prefer `for...of` and array methods over indexed loops so loop bindings can stay `const`.
- **Asynchronous code:** consistent style within a function — don't mix `.then()/.catch()` with `async`/`await` in the same function. Prefer `async`/`await` for new code, since it pairs naturally with `try`/`catch` (see Error Handling). Don't rewrite working `.then()` chains for style alone.
- **Code organization within a file:** imports/constants at top, the primary exported function(s) next, private helpers last.
- **Avoiding global state:** no bare module-level variable shared across files by import side effect. All cross-module shared data goes through `state.js`'s explicit getter/setter functions. One documented, deliberate exception: the `window.setup`/`window.draw` bridge required by p5's global-mode contract — a narrow exception for a specific technical reason, not a precedent for reaching for `window` elsewhere.

## HTML Standards

- Semantic elements (`<header>`, `<main>`, `<footer>`); one `<h1>` per page, no skipped heading levels.
- Every non-decorative piece of information the user needs exists in the DOM, not only as canvas pixels.
- One `<script type="module">` entry point; the p5 library tag in `<head>`, with `defer` so the page shows while it downloads and it still runs before the app; no inline `<script>` logic.
- Metadata (`charset`, `viewport`, `description`) kept current; `<title>` updated if project scope changes materially.
- Canvas explicitly parented to a named container (`.parent(...)`), never left to implicitly append to `<body>`.
- ARIA used only where semantic HTML has no equivalent (`aria-live` qualifies; a `role="button"` on a `<div>` where a real `<button>` would work does not). Wrong ARIA is worse than none.
- The page shows something meaningful before JS finishes executing (static header text at minimum; a `<noscript>` message is a cheap addition worth having).

## CSS Standards

- One stylesheet (`css/styles.css`) until it exceeds roughly 150–200 lines or covers more than about three unrelated concerns — a concrete trigger to split, not a vague one.
- A small custom-property token set at `:root`: background/foreground/muted/error colors, a 3–4 step spacing scale, one font stack. This keeps a future palette or spacing change a one-line edit instead of a file-wide search.
- Plain descriptive class names; a lightweight `block--modifier` convention only where a real state variant exists (e.g., an error style on the status element) — not a full BEM system, which is more ceremony than this page's element count needs.
- Spacing values come exclusively from the custom-property scale, never ad hoc pixels.
- System font stack (no external font — avoids a network dependency); 2–3 type sizes total.
- Canvas scales to fit the screen via `max-width` and `max-height`, with `width` and `height` set to `auto !important` (p5 sets inline pixel sizes that plain rules can't override); layout uses flexbox/grid with a max-width container. One `max-height` media query tightens the spacing for phones held sideways; a full breakpoint system isn't justified by this page's content complexity.
- `prefers-color-scheme: dark` overrides the same custom properties. No theme-switcher UI/JS — that belongs to a future configuration-UI feature.
- No CSS-in-JS, no preprocessor. Native custom properties already provide the one feature (variables) those tools are usually reached for, and a preprocessor reintroduces the build step this project has rejected.

## Module Design Guidelines

- A new module is justified when it has one sentence-describable job that doesn't overlap an existing file's.
- Dependency direction is strict and one-way: `constants.js` and `state.js` depend on nothing; `camera.js`/`blazePose.js` depend on `constants.js`/`state.js` but never on `renderer.js`/`ui.js`; `renderer.js`/`ui.js` depend on `constants.js`/`state.js` but never directly on `camera.js`/`blazePose.js`. `main.js` alone imports from every layer, since wiring is its job.
- Module size is a soft signal, not a tool-enforced rule (no linter is introduced for this): roughly 150 lines, or covering more than one responsibility, is the trigger for the author/reviewer to consider a split.
- Anything tunable belongs in `constants.js`, never hardcoded in a logic file.
- Rendering decides nothing about what counts as "detected" beyond the confidence score it's handed — that's the detection module's job. This is the seam gesture recognition will use.
- New modules are introduced only when an actual second concern needs the same kind of data or behavior an existing module provides — never speculatively — and must fit the existing one-directional dependency graph rather than create a new cross-cutting shortcut.
- Perception data crosses module and persistence boundaries only as perception frames, as defined in the [Perception Frame Schema](specifications/perception-frame-schema.md). Provider objects never leave the provider adapter.

## Naming Conventions

- **Variables/functions:** descriptive, unabbreviated (`videoCapture`, not `vc`); booleans read as predicates (`modelReady`, not `modelStatus`). Single-letter names only for conventional short-lived loop variables.
- **Files:** `camelCase.js`, named after what the module wraps or does (`blazePose.js` wraps BlazePose). This matters more than usual here: the development environment is case-insensitive (Windows), but if the project is ever served from a case-sensitive host (e.g., a Linux-based static host), a casing mismatch between an import and a filename works locally and breaks silently on deploy. Consistent casing removes that failure class entirely.
- **Constants:** `SCREAMING_SNAKE_CASE`, grouped by concern with blank-line separation.
- **CSS classes:** plain lowercase, hyphenated, with `--modifier` suffixes for state variants.
- **Branches and commits:** see Git Workflow below.

## Documentation Standards

- JSDoc is required on every exported function: a one-line summary, `@param`/`@returns` when not obvious from the name. Not required on private helpers used only within their own file — the cost of documenting code whose entire implementation is one scroll away outweighs the benefit. JSDoc at a module boundary substitutes for the type information a compiler would otherwise provide; that's exactly where it earns its cost.
- Shared data shapes are typed once, in `js/state.js`. `jsconfig.json` makes editors such as VS Code check the JSDoc types while you work, and `js/globals.d.ts` tells them what the app uses from p5 and MediaPipe. Nothing is compiled, and the page loads neither file.
- Comments explain *why*, never *what* — a comment is justified only when the reasoning isn't recoverable by reading the code (a workaround, a browser quirk, a deliberate trade-off).
- A comment is deleted the moment the code it describes changes underneath it. A stale comment is worse than no comment.
- `docs/ARCHITECTURE.md` is updated whenever a PR changes the module structure or dependency graph it describes.

## Error Handling

- Every failure crossing a boundary outside the app's control (camera permission, missing browser API, model load failure, a CDN library that didn't load) produces a specific, distinguishable message — never a generic "something went wrong."
- Errors are caught at the point of origin (`camera.js`, `blazePose.js`), not deep inside rendering.
- No silent empty `catch {}` blocks. At minimum, an error is logged and a state field is set that the UI can react to.
- A caught error always results in a state change the user can observe (via `ui.js`) — catching an error and doing nothing with it is treated as a bug, not a lesser version of handling it.

## Accessibility Standards

- Any information the user needs (loading state, errors) exists in the DOM, not only as canvas pixels.
- The status region uses `aria-live="polite"` so screen readers announce changes without needing focus.
- Canvas gets a concise `aria-label`, or is marked decorative once the DOM already conveys the same information — never both narrating the same content twice.
- Text-against-background contrast meets WCAG AA at minimum, checked, not assumed.
- Error state is distinguishable by more than color alone — pair color with wording (already the practice).
- ARIA is added only where semantic HTML has no equivalent; unnecessary ARIA is treated as a defect, not a safety margin.

## Performance Considerations

- Nothing runs inside `draw()` that doesn't need to run every frame — confidence filtering already established this discipline; new rendering work should follow it.
- No logging at animation-frame or per-detection frequency — a past regression this project has already fixed once and should not reintroduce.
- Expensive operations (object creation, DOM queries) stay out of the render loop; `ui.js` updates the DOM only in response to actual state changes, not every frame.
- No profiling infrastructure is introduced at this project's current scale — this section governs avoiding obviously wasteful patterns, not premature optimization.

## Git Workflow

- All work happens on a branch; nothing is committed directly to `main`.
- One PR, one objective. A PR mixing a bug fix with a rename is a signal to split it, not a convenience.
- Every PR description states what was deliberately *not* changed, as explicitly as what was — for a solo/small-team project, this substitutes for a second reviewer's scrutiny by forcing the author to state their own boundaries in writing.

## Branch Naming

`type/short-description`, using the same type vocabulary as commits (`feat`, `fix`, `refactor`, `docs`, `style`, `perf`, `test`, `chore`), so branch names and commit types stay aligned rather than drifting into two naming systems.

## Conventional Commit Standards

- Format: `type(scope): subject`, imperative mood, scope naming the module most affected (`camera`, `blazePose`, `renderer`, `state`, `ui`, `html`, `readme`, `architecture`).
- One logical, independently revertible change per commit.
- A commit within a PR should still make sense in isolation, even if the PR as a whole tells a larger story.

## Pull Request Expectations

- One objective per PR, stated in the description.
- The description states what was *not* changed, not only what was.
- The automated tests pass, and a change in behavior comes with a test for it.
- A manual testing checklist is included and actually run before the PR is considered ready, not copy-pasted unchecked.
- Merge strategy is a per-PR judgment call: squash when a PR's commits are just in-progress steps that don't need to survive individually in `main`'s history; regular merge when each commit is independently meaningful.

## Code Review Checklist

**Correctness**
- Does the change do exactly what the PR description says?
- Are the edge cases named in "expected behavioral impact" actually handled?

**Readability**
- Can a new contributor understand this file's purpose from its name and first few lines alone?
- Are names specific enough that a "what this does" comment would be redundant?

**Maintainability**
- Does the change stay inside its module's stated responsibility?
- Does it introduce a dependency running the wrong direction?

**Accessibility**
- Is any new user-facing information available in the DOM, not just on canvas?
- Are new colors checked against the contrast standard?

**Performance**
- Does anything run inside `draw()` that doesn't need to run every frame?
- Any new logging that could fire at animation-frame frequency?

**Documentation**
- Are JSDoc comments on exported functions present and accurate?
- Does `docs/ARCHITECTURE.md` or `README.md` still match reality after this change?

**Scope discipline**
- Does the diff match exactly what the PR promises — no drive-by renames, formatting, or unrelated cleanup?

**Regression risk**
- Do the automated tests pass, and does a test cover any new behavior?
- Was the manual testing checklist actually run?
- Does the change alter the timing/ordering of async operations in a way that could reintroduce a race condition?

## Testing Strategy

### Automated tests

Run `node --test` in the project folder before every push. It needs Node 22.15 or newer and nothing else. The test runner is part of Node, so there is no dependency to install and no build step.

- **What the tests cover:** camera requests and their failures, the perception frames the provider adapter writes, the status messages, and what is drawn on the canvas.
- **How they work:** only the outside world is replaced: the page, the camera, p5, and MediaPipe (see `tests/fakes.js`). The app's own modules run for real, so the tests keep passing when code is reorganized and fail when behavior changes.
- **When to add one:** with every change in behavior and every bug fix.
- **What they can't show:** real cameras, real browsers, page layout, and detection quality. Manual testing covers those.

### Manual testing

Manual testing is deliberately scoped by risk:

- **Smoke testing** — non-negotiable for every PR regardless of what it touches: page loads, camera prompts, video appears, at least one keypoint renders. Should take under two minutes.
- **Regression testing** — when a PR touches a module a previous PR already established a checklist for, re-run that earlier checklist too, not only the new PR's own. Each PR's testing checklist should stay attached to its PR description in git history as a reusable reference.
- **Browser compatibility** — test in at least two engines (e.g., a Chromium browser plus Firefox) for anything touching `camera.js` or the ES-module loading mechanism, since `getUserMedia` behavior and module MIME-type strictness are the two areas with known cross-browser variance. Pure rendering/CSS changes can rely on a single-browser check plus occasional spot-checks.
- **Accessibility verification** — for any PR touching HTML/CSS/`ui.js`, check the status region's role/live-region with the browser's built-in accessibility inspector, and do a full screen-reader pass at least once per accessibility-focused PR.
