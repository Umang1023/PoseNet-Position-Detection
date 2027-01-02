/**
 * The shapes below follow docs/specifications/perception-frame-schema.md.
 *
 * @typedef {Object} Landmark One body point.
 * @property {number} x - Position across the camera's frame, where 0 to 1 is visible.
 * @property {number} y - Position down the camera's frame, where 0 to 1 is visible.
 * @property {number} confidence - How sure the model is, from 0 to 1.
 *
 * @typedef {Object} Pose One person.
 * @property {Array<Landmark|null>} landmarks - In topology order, null where missing.
 *
 * @typedef {Object} PerceptionFrame Everyone seen in one camera frame.
 * @property {string} schemaVersion
 * @property {number} timestampMs - When the camera captured the frame.
 * @property {number} sourceWidth - Width of the camera's frame, in pixels.
 * @property {number} sourceHeight - Height of the camera's frame, in pixels.
 * @property {{ provider: string, topologyId: string }} source
 * @property {Pose[]} poses - Empty when nobody is visible.
 *
 * @typedef {Object} Topology What a provider's landmarks mean.
 * @property {string} id
 * @property {string[]} landmarkNames - Sets the order and number of landmarks.
 * @property {number[][]} connections - Pairs of landmark indexes that the skeleton joins.
 */

/** @type {PerceptionFrame|null} */
let latestFrame = null;
let modelReady = false;
let cameraReady = false;
/** @type {string|null} */
let errorMessage = null;

/** @returns {PerceptionFrame|null} The most recent perception frame, or null before the first detection. */
export function getLatestFrame() {
    return latestFrame;
}

/** @param {PerceptionFrame} frame */
export function setLatestFrame(frame) {
    latestFrame = frame;
}

/** @param {boolean} ready - Whether the pose model has finished loading. */
export function setModelReady(ready) {
    modelReady = ready;
}

/** @param {boolean} ready - Whether the camera is open and its picture is playing. */
export function setCameraReady(ready) {
    cameraReady = ready;
}

/**
 * The one rule for what the app is doing, so the canvas and the status message
 * always agree. An error hides everything else, then start-up order applies.
 * @returns {'error'|'loading-model'|'waiting-for-camera'|'running'}
 */
export function getAppStatus() {
    if (errorMessage) return 'error';
    if (!modelReady) return 'loading-model';
    if (!cameraReady) return 'waiting-for-camera';
    return 'running';
}

/** @returns {string|null} The user-facing message for the current failure, or null if none. */
export function getErrorMessage() {
    return errorMessage;
}

/** @param {string|null} message - A user-facing failure message, or null to clear it. */
export function setErrorMessage(message) {
    errorMessage = message;
}
