import { CANVAS_WIDTH, CANVAS_HEIGHT } from './constants.js';

// Keyed by the standard error names getUserMedia() rejects with.
const CAMERA_ERROR_MESSAGES = {
    NotAllowedError: 'Camera access was denied. Allow it in your browser settings, then reload the page.',
    NotFoundError: 'No camera was found. Connect one, then reload the page.',
    NotReadableError: 'The camera could not be started. Close any other app using it, then reload the page.',
};

/**
 * Opens the webcam and plays it in an off-page video element.
 * @returns {Promise<HTMLVideoElement>} Resolves with a playing video whose
 *   width and height match the camera's frames, or rejects with an Error whose
 *   message can be shown to the user.
 */
export async function requestCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access is not available here. Open the page over HTTPS or localhost in a current browser.');
    }

    try {
        const videoCapture = document.createElement('video');
        // Browsers only allow inline playback without a click when the video is muted.
        videoCapture.muted = true;
        videoCapture.playsInline = true;
        videoCapture.srcObject = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: CANVAS_WIDTH }, height: { ideal: CANVAS_HEIGHT } },
        });
        await videoCapture.play();

        // PoseNet reads the video at its width/height attributes, which default to 0.
        videoCapture.width = videoCapture.videoWidth;
        videoCapture.height = videoCapture.videoHeight;
        return videoCapture;
    } catch (cause) {
        const message = CAMERA_ERROR_MESSAGES[cause.name] ?? 'The camera could not be started. Reload the page to try again.';
        throw new Error(message, { cause });
    }
}
