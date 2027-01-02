# ADR-0002: Initial Body-Pose Provider — MediaPipe BlazePose

**Status:** Accepted · **Date:** 2026-07-14 · **Depends on:** [ADR-0001](0001-perception-frame-contract.md)

## Context

The application runs PoseNet via ml5 0.2.3, a 2019-era stack that no longer receives fixes. Manual validation of the modernization branch confirmed the app works but shows low, noisy confidence values and keypoint flicker — known characteristics of PoseNet rather than implementation defects. A model and ecosystem evaluation was performed across PoseNet, MoveNet, MediaPipe BlazePose, and YOLO-Pose, with primary-source verification and an adversarial review of the initial conclusion.

## Decision

Adopt **MediaPipe BlazePose** as the initial provider implementing the perception frame contract, emitting the `blazepose-33` topology defined in the [Perception Frame Schema](../specifications/perception-frame-schema.md). The integration path — ml5 1.x `bodyPose` first, with direct `@mediapipe/tasks-vision` permitted later — is an implementation detail behind the adapter boundary established by ADR-0001, not a commitment of this record.

## Evidence

Verified July 2026 against the npm registry and vendor documentation:

- `@tensorflow-models/pose-detection` (hosts MoveNet): latest 2.1.3, published 2023-08-29 — dormant. MoveNet (2021) has no announced successor.
- `@mediapipe/tasks-vision`: 0.10.35, published 2026-04-27 — actively maintained. Pose, Hand, and Face Landmarkers plus the Gesture Recognizer all ship for web.
- Sign-language recognition research uses MediaPipe landmark streams as its standard input representation (Google's 2023 Kaggle Isolated Sign Language Recognition corpus / PopSign).
- Licensing: the MediaPipe framework and models are Apache-2.0.

Corrections recorded during verification:

- The unified **Holistic Landmarker is not shipped** (overview page only, "coming soon"); the available path for future multi-model work is composing the three individually shipped landmarkers.
- ml5's documentation claims multi-person support broadly, but the underlying TensorFlow.js BlazePose path is single-person; multi-person via ml5 BlazePose is treated as unavailable. (The application consumes only the first pose today.)
- BlazePose-vs-MoveNet latency on low-end hardware was **not measured**; it is an assumption to verify at implementation time.

## Alternatives

- **MoveNet** — the serious runner-up: fastest, same 17-keypoint schema as the current code, ml5's own default. Rejected narrowly: 2D-only, no path to hands/face/3D, dormant host ecosystem — every stated future milestone eventually collides with one of these ceilings, forcing a second migration.
- **Remain on PoseNet** — rejected: model-inherent jitter confirmed in validation; frozen 2019 stack.
- **YOLO11/v8-Pose** — rejected: no official browser deployment path; AGPL-3.0 default licensing.
- **Vendor-neutral runtimes** (ONNX Runtime Web and similar) — rejected as a foundation: the tooling burden conflicts with the no-build-tools constraint. They remain available later for experimentation on recorded frames.

## Integration path review (January 2027)

`@mediapipe/tasks-vision` reached 1.0 in July 2026, one of the conditions below for reviewing how the app reaches BlazePose. The provider decision stands. The app uses **`@mediapipe/tasks-vision` 0.10.35 directly, in a Web Worker, on the processor**, instead of going through ml5 first.

- **Not ml5 1.5.1.** Its BlazePose runs on `@tensorflow-models/pose-detection`, or optionally on `@mediapipe/pose`, and neither has changed since 2023. It took about 14 seconds to start, against about 3 for the path chosen here.
- **Not version 1.0 or later.** Those versions send performance and usage metrics to Google, make the app responsible for its visitors' consent, and document no way to turn this off. Version 0.10.35 is the last one before that, and sent nothing when its network traffic was checked. The cost is that fixes now go into the 1.x versions.
- **In a worker.** On the page itself, detection cut the picture from 29 to 16 frames a second. In a worker it stays at 30.
- **On the processor.** The graphics card detects more often (17 to 27 times a second against 15), but needed 10 to 15 seconds on a first visit before the first skeleton appeared. The setting is `delegate` in `js/poseWorker.js`.

Measured on one desktop PC (Xeon w3-2423, RTX A1000) in Chrome and Brave. Phones, Safari, and Firefox have not been measured.

**Review this path again when** 1.x offers a way to turn metrics off, 0.10.35 has a problem that only 1.x fixes, or detection proves too slow on a phone.

## Revisit conditions

- The gesture/sign-language trajectory is formally abandoned → MoveNet becomes the better fit for what remains.
- The provider or its web packaging is deprecated.
- `@mediapipe/tasks-vision` maturity milestones (a 1.0 release, or the Holistic Landmarker shipping for web) → review the *integration path* only, not this decision.
- Measured performance on target hardware proves unacceptable.
