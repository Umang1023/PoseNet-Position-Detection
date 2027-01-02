/**
 * Runs MediaPipe's BlazePose model in a Web Worker, because each detection
 * would otherwise hold up the page. Only blazePose.js starts it.
 *
 * It answers every message with `{ answer }`, or `{ error }` if that failed:
 * - `{ type: 'load' }` loads the model.
 * - `{ type: 'detect', image, timestampMs }` answers with each person's landmarks.
 */
// From version 1.0, this library reports usage to Google. See ADR-0002 before upgrading it.
import { FilesetResolver, PoseLandmarker } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/vision_bundle.mjs';

// Must be the same version as the import above.
const ENGINE_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

/** @type {PoseLandmarker} */
let poseLandmarker;
let lastTimeMs = 0;

self.onmessage = async ({ data }) => {
    try {
        self.postMessage({ answer: data.type === 'load' ? await load() : detect(data) });
    } catch (error) {
        // Some failed downloads reject with an event, which has no message and can't be sent to the page.
        self.postMessage({ error: error.message ?? 'A model file could not be downloaded.' });
    }
};

/** Downloads the engine and the model. */
async function load() {
    // Module workers need the engine's module build, which the second argument selects.
    const engine = await FilesetResolver.forVisionTasks(ENGINE_URL, true);
    poseLandmarker = await PoseLandmarker.createFromOptions(engine, {
        // The processor starts in well under a second. A graphics card can take several to prepare the model.
        baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
        // Without one, MediaPipe looks for a page to create it on in Chrome on an iPhone, and a worker has none.
        canvas: new OffscreenCanvas(1, 1),
        runningMode: 'VIDEO',
    });
}

/**
 * Finds the people in one video frame.
 * @param {{ image: ImageBitmap, timestampMs: number }} frame
 * @returns {import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/vision_bundle.mjs').NormalizedLandmark[][]}
 */
function detect({ image, timestampMs }) {
    // MediaPipe stops working for good if a time repeats or goes back.
    lastTimeMs = Math.max(lastTimeMs + 1, timestampMs);
    const { landmarks } = poseLandmarker.detectForVideo(image, lastTimeMs);
    image.close();
    return landmarks;
}
