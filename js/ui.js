import { getErrorMessage, isModelReady } from './state.js';

const statusElement = /** @type {HTMLElement} */ (document.getElementById('status'));
/** @type {string|null} */
let lastMessage = null;

/**
 * Synchronizes the DOM status element with current state. Only touches the
 * DOM when the message has actually changed.
 * @param {boolean} hasCameraAccess - Whether the video capture is ready yet.
 */
export function updateStatus(hasCameraAccess) {
    const errorMessage = getErrorMessage();
    let message = '';
    let isError = false;

    if (errorMessage) {
        message = errorMessage;
        isError = true;
    } else if (!isModelReady()) {
        message = 'Loading pose model...';
    } else if (!hasCameraAccess) {
        message = 'Waiting for camera access...';
    }

    if (message === lastMessage) return;
    lastMessage = message;

    statusElement.textContent = message;
    statusElement.classList.toggle('status--error', isError);
}
