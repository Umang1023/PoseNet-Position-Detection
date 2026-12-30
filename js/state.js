let latestFrame = null;
let modelReady = false;
let errorMessage = null;

/** @returns {Object|null} The most recent perception frame, or null before the first detection. */
export function getLatestFrame() {
    return latestFrame;
}

/** @param {Object} frame - A perception frame conforming to the schema. */
export function setLatestFrame(frame) {
    latestFrame = frame;
}

/** @returns {boolean} Whether the pose model has finished loading. */
export function isModelReady() {
    return modelReady;
}

/** @param {boolean} ready */
export function setModelReady(ready) {
    modelReady = ready;
}

/** @returns {string|null} The user-facing message for the current failure, or null if none. */
export function getErrorMessage() {
    return errorMessage;
}

/** @param {string|null} message - A user-facing failure message, or null to clear it. */
export function setErrorMessage(message) {
    errorMessage = message;
}
