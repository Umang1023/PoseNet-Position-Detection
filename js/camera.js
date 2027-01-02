import { CAMERA_IDEAL_WIDTH, CAMERA_IDEAL_HEIGHT } from './constants.js';

/** @type {Record<string, string>} Keyed by the standard error names getUserMedia() rejects with. */
const CAMERA_ERROR_MESSAGES = {
    NotAllowedError: 'Camera access was denied. Allow it in your browser settings, then reload the page.',
    NotFoundError: 'No camera was found. Connect one, then reload the page.',
    NotReadableError: 'The camera could not be started. Close any other app using it, then reload the page.',
};

/**
 * Opens the webcam and plays it in an off-page video element.
 * @returns {Promise<HTMLVideoElement>} Resolves with a playing video, or
 *   rejects with an Error whose message can be shown to the user.
 */
export async function requestCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access is not available here. Open the page over HTTPS or localhost in a current browser.');
    }

    const videoCapture = document.createElement('video');
    try {
        // Browsers only allow inline playback without a click when the video is muted.
        videoCapture.muted = true;
        videoCapture.playsInline = true;
        videoCapture.srcObject = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: CAMERA_IDEAL_WIDTH }, height: { ideal: CAMERA_IDEAL_HEIGHT } },
        });
        await videoCapture.play();
        return videoCapture;
    } catch (cause) {
        stopCamera(videoCapture);
        const message = CAMERA_ERROR_MESSAGES[cause.name] ?? 'The camera could not be started. Reload the page to try again.';
        throw new Error(message, { cause });
    }
}

/**
 * Watches for the camera being lost, such as when it is unplugged or its
 * permission is withdrawn. Turning it off with stopCamera() doesn't count.
 * @param {HTMLVideoElement} videoCapture - The video showing the camera.
 * @returns {Promise<never>} Rejects with an Error whose message can be shown to the user.
 */
export function watchCamera(videoCapture) {
    return new Promise((resolve, reject) => {
        cameraTracks(videoCapture)[0].addEventListener('ended', () => {
            reject(new Error('The camera stopped. Check that it is connected and allowed, then reload the page.'));
        });
    });
}

/**
 * Turns the camera off.
 * @param {HTMLVideoElement} videoCapture - The video showing the camera, whether or not it was opened.
 */
export function stopCamera(videoCapture) {
    cameraTracks(videoCapture).forEach((track) => track.stop());
}

/**
 * @param {HTMLVideoElement} videoCapture - The video showing the camera.
 * @returns {MediaStreamTrack[]} The camera's tracks, or none if it was never opened.
 */
function cameraTracks(videoCapture) {
    const stream = /** @type {MediaStream|null|undefined} */ (videoCapture.srcObject);
    return stream?.getTracks() ?? [];
}
