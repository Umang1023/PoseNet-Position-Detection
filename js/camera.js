import { CANVAS_WIDTH, CANVAS_HEIGHT } from './constants.js';

/**
 * Requests camera access and creates a ready p5 video capture.
 * p5.js has no error callback for a failed createCapture(), so permission
 * and support failures are surfaced through this promise instead.
 * @returns {Promise<p5.Element>} Resolves with a sized, hidden video
 *   capture, or rejects with a specific, human-readable failure reason.
 */
export function requestCamera() {
    return new Promise((resolve, reject) => {
        if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) {
            reject('Camera access is not supported in this browser.');
            return;
        }

        navigator.mediaDevices.getUserMedia({ video: true })
            .then((stream) => {
                stream.getTracks().forEach((track) => track.stop());

                const videoCapture = createCapture(VIDEO);
                videoCapture.size(CANVAS_WIDTH, CANVAS_HEIGHT);
                videoCapture.hide();

                resolve(videoCapture);
            })
            .catch(() => {
                reject('Camera access was denied or unavailable.');
            });
    });
}
