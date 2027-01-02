import { getAppStatus, getErrorMessage } from './state.js';

/** What the page says for each app status. An error brings its own message. */
const STATUS_MESSAGES = {
    'loading-model': 'Loading pose model...',
    'waiting-for-camera': 'Waiting for camera access...',
    'running': '',
};

const statusElement = /** @type {HTMLElement} */ (document.getElementById('status'));
/** @type {string|null} */
let lastMessage = null;

/**
 * Synchronizes the DOM status element with current state. Only touches the
 * DOM when the message has actually changed.
 */
export function updateStatus() {
    const status = getAppStatus();
    const message = status === 'error' ? getErrorMessage() : STATUS_MESSAGES[status];

    if (message === lastMessage) return;
    lastMessage = message;

    statusElement.textContent = message;
    statusElement.classList.toggle('status--error', status === 'error');
}
