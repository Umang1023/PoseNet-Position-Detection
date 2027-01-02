import { MODEL_LOAD_TIMEOUT_MS, PERCEPTION_FRAME_VERSION } from './constants.js';
import { setErrorMessage, setLatestFrame, setModelReady } from './state.js';

/** @import { NormalizedLandmark } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/vision_bundle.mjs' */
/** @import { PerceptionFrame, Topology } from './state.js' */

/** @type {Topology} */
export const BLAZEPOSE_33_TOPOLOGY = {
    id: 'blazepose-33',
    landmarkNames: [
        'nose', 'leftEyeInner', 'leftEye', 'leftEyeOuter', 'rightEyeInner', 'rightEye', 'rightEyeOuter',
        'leftEar', 'rightEar', 'mouthLeft', 'mouthRight',
        'leftShoulder', 'rightShoulder', 'leftElbow', 'rightElbow', 'leftWrist', 'rightWrist',
        'leftPinky', 'rightPinky', 'leftIndex', 'rightIndex', 'leftThumb', 'rightThumb',
        'leftHip', 'rightHip', 'leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle',
        'leftHeel', 'rightHeel', 'leftFootIndex', 'rightFootIndex',
    ],
    // Matches MediaPipe's PoseLandmarker.POSE_CONNECTIONS, grouped here by body part.
    connections: [
        [0, 1], [1, 2], [2, 3], [3, 7], [0, 4], [4, 5], [5, 6], [6, 8], [9, 10],
        [11, 12], [11, 23], [12, 24], [23, 24],
        [11, 13], [13, 15], [15, 17], [15, 19], [15, 21], [17, 19],
        [12, 14], [14, 16], [16, 18], [16, 20], [16, 22], [18, 20],
        [23, 25], [25, 27], [27, 29], [27, 31], [29, 31],
        [24, 26], [26, 28], [28, 30], [28, 32], [30, 32],
    ],
};

/** @type {Worker} Runs the model. Only this module talks to it, so MediaPipe's data stays here, per ADR-0001. */
let worker;

/**
 * Loads the model, reporting a slow load without giving up on it.
 * @returns {Promise<void>} Resolves once detectPoses() can be called, or rejects
 *   with an Error whose message can be shown to the user.
 */
export async function loadBlazePose() {
    // MediaPipe reads pictures through WebGL, even when the model runs on the processor.
    if (!globalThis.OffscreenCanvas || !new OffscreenCanvas(1, 1).getContext('webgl2')) {
        throw new Error('Pose detection needs WebGL. Turn on graphics acceleration in your browser settings, or use a current browser, then reload the page.');
    }

    const slowLoadTimer = setTimeout(() => {
        setErrorMessage('The pose model is taking too long to load. Check your connection, then reload the page.');
    }, MODEL_LOAD_TIMEOUT_MS);

    try {
        worker = new Worker(new URL('./poseWorker.js', import.meta.url), { type: 'module' });
        await askWorker({ type: 'load' });
        setErrorMessage(null);
        setModelReady(true);
    } catch (cause) {
        throw new Error('The pose model could not be loaded. Check your connection, then reload the page.', { cause });
    } finally {
        clearTimeout(slowLoadTimer);
    }
}

/**
 * Keeps detecting on the given video, writing a perception frame into shared
 * state each time. A frame with no poses is still written, so consumers can
 * tell when nobody is visible. Needs loadBlazePose() to have finished.
 * @param {HTMLVideoElement} videoCapture - A playing video.
 * @returns {Promise<never>} Runs until it rejects with an Error whose message
 *   can be shown to the user.
 */
export async function detectPoses(videoCapture) {
    try {
        while (true) {
            const timestampMs = await nextFrameTime(videoCapture);
            const image = await createImageBitmap(videoCapture);
            // Read before the image moves to the worker, which leaves it empty here.
            const { width, height } = image;
            const people = await askWorker({ type: 'detect', image, timestampMs }, [image]);
            setLatestFrame(buildFrame(people, width, height, timestampMs));
        }
    } catch (cause) {
        throw new Error('Pose detection stopped unexpectedly. Reload the page to try again.', { cause });
    }
}

/**
 * Sends the worker one message and waits for its answer. One at a time only.
 * @param {Object} message - What to do, as poseWorker.js describes.
 * @param {Transferable[]} [transfer] - Data to hand over instead of copying.
 * @returns {Promise<any>} Resolves with the answer, or rejects if the worker fails or can't start.
 */
function askWorker(message, transfer = []) {
    return new Promise((resolve, reject) => {
        worker.onmessage = ({ data: { answer, error } }) => (error ? reject(new Error(error)) : resolve(answer));
        // Sent when the worker's own file or the MediaPipe library can't be downloaded.
        worker.onerror = ({ message: reason }) => reject(new Error(reason || 'The worker could not start.'));
        worker.postMessage(message, transfer);
    });
}

/**
 * Waits for the next video frame.
 * @param {HTMLVideoElement} videoCapture - A playing video.
 * @returns {Promise<number>} Resolves with the frame's capture time in milliseconds.
 */
function nextFrameTime(videoCapture) {
    return new Promise((resolve) => {
        videoCapture.requestVideoFrameCallback((now, { captureTime, presentationTime }) => {
            // Browsers may omit captureTime; presentationTime is the closest value they always provide.
            resolve(captureTime ?? presentationTime);
        });
    });
}

/**
 * Converts MediaPipe's result into a perception frame conforming to the schema.
 * @param {NormalizedLandmark[][]} people - Each person's landmarks, empty when nobody is visible.
 * @param {number} sourceWidth - Width of the camera's frame, in pixels.
 * @param {number} sourceHeight - Height of the camera's frame, in pixels.
 * @param {number} timestampMs - Capture time of the video frame.
 * @returns {PerceptionFrame} A perception frame.
 */
function buildFrame(people, sourceWidth, sourceHeight, timestampMs) {
    return {
        schemaVersion: PERCEPTION_FRAME_VERSION,
        timestampMs,
        sourceWidth,
        sourceHeight,
        source: { provider: 'blazepose', topologyId: BLAZEPOSE_33_TOPOLOGY.id },
        // MediaPipe already orders landmarks by this topology and measures them from 0 to 1.
        poses: people.map((landmarks) => ({
            landmarks: landmarks.map(({ x, y, visibility }) => ({ x, y, confidence: visibility })),
        })),
    };
}
