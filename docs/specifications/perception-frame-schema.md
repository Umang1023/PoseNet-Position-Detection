# Perception Frame Schema

**Specification** · Version 1.1.0 · Status: Active · Adopted by ADR-0001

Normative definition of the **perception frame**: the only structure in which pose data crosses module or persistence boundaries in this project. "MUST" / "MUST NOT" indicate absolute requirements; "MAY" indicates options.

## Scope and conformance

A **producer** (a provider adapter, or a future replay source) conforms if every frame it emits satisfies this schema. A **consumer** (renderer, gesture module, recorder, or any other reader) conforms if it reads frames only through the fields defined here and observes the invariants below. Conformance disputes are settled against this document.

## Frame structure

A frame is a plain, immutable object:

| Field | Type | Req. | Meaning |
|---|---|---|---|
| `schemaVersion` | string | MUST | Version of this schema the frame conforms to (`"1.1.0"`) |
| `timestampMs` | number | MUST | Capture time of the source video frame, in milliseconds on a monotonic timeline (see below) |
| `sourceWidth`, `sourceHeight` | number | MUST | Pixel dimensions of the source video frame the landmarks were estimated from |
| `source` | object | MUST | Provenance: `provider` (string id, e.g. `"blazepose"`), `topologyId` (string, e.g. `"blazepose-33"`), and `modelVersion` (string; MAY be omitted if the provider does not expose one) |
| `poses` | array | MUST | Zero or more pose instances. Length is 1 for single-person providers |

Each **pose instance**:

| Field | Type | Req. | Meaning |
|---|---|---|---|
| `instanceId` | string | MAY | Provider-assigned identity for cross-frame continuity; semantics are provider-specific |
| `landmarks` | array | MUST | Dense array whose length and order are fixed by the topology descriptor. A landmark the provider could not estimate is `null` — never a zero-coordinate placeholder |
| `worldLandmarks` | array | MAY | Same length and order as `landmarks`, in meters with the provider-defined origin (for `blazepose-33`: the hip midpoint). Semantics are the provider's, hosted here with attribution |

Each non-null **landmark**:

| Field | Type | Req. | Meaning |
|---|---|---|---|
| `x`, `y` | number | MUST | Position divided by `sourceWidth` / `sourceHeight`, so [0, 1] spans the visible frame. A value MAY fall outside that range when the provider places a landmark beyond the frame edge; producers MUST NOT clamp it |
| `z` | number | MAY | Provider-defined depth, when available |
| `confidence` | number | MUST | The provider's primary per-landmark score, in [0, 1] |
| `visibility`, `presence` | number | MAY | Provider-specific extras, carried unmodified when the provider supplies them |

## Coordinate and timing semantics

- Landmark coordinates are in **unmirrored source-media space**: the camera frame as captured. Mirroring for display is a presentation transform applied at the rendering edge and MUST NOT be applied to stored or transported coordinates.
- Pixel coordinates are never stored. Consumers derive them at the point of drawing (`x * targetWidth`, `y * targetHeight`).
- `timestampMs` is the **capture time** of the video frame the estimate derives from — never the time inference finished, and never the time a consumer received the frame. If the platform does not report capture time, producers MAY use the time the frame was presented, read before inference starts.

## Topology descriptor

Each `topologyId` is defined by one exported constant, co-located with the adapter that produces it:

- `id` — the string used in `source.topologyId`
- `landmarkNames` — ordered array; defines the meaning, order, and fixed length of `landmarks`
- `connections` — array of `[indexA, indexB]` pairs for skeleton rendering (MAY be empty for topologies with no meaningful skeleton)

The initial topology is `blazepose-33` (MediaPipe BlazePose, 33 landmarks). Descriptors are data constants, not a lookup framework.

## Invariants

1. Frames are immutable. Derived data (smoothing, filtering) MUST produce new frames, never edit existing ones.
2. `timestampMs` is capture time, or presentation time where capture time is unavailable; never receipt time.
3. Coordinates are unmirrored source space; mirroring is presentation only.
4. `landmarks` is dense, with `null` for missing entries; producers MUST NOT emit sentinel coordinates.
5. Landmark order and length are fixed by the topology descriptor; consumers MUST NOT sort, filter in place, or compact.
6. Confidence values are comparable only within one provider. Thresholds are provider-scoped configuration and MUST NOT be reused across providers.
7. Provider/vendor objects MUST NOT cross the adapter boundary — not into state, consumers, logs, or files.

## Versioning

This schema uses semantic versioning. Within a major version, changes are additive only. Consumers MUST ignore fields they do not recognize and MUST NOT depend on field ordering.

Version 1.1.0 permits landmark positions outside [0, 1] and the presentation-time fallback for `timestampMs`.

## Persistence principles (forward-looking)

Persisted pose data MUST consist of frames as defined here — never provider objects — and persisted collections MUST be self-describing (carrying their schema version and topology definitions). The on-disk session/file format is deliberately not defined here; it is a separate specification to be authored when recording is implemented.
