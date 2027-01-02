import { requestCamera, stopCamera, watchCamera } from './camera.js';
import { detectPoses, loadPoseNet, POSENET_17_TOPOLOGY } from './poseNet.js';
import { setCameraReady, setErrorMessage } from './state.js';
import { setup, draw } from './renderer.js';
import { updateStatus } from './ui.js';

/** @type {HTMLVideoElement} The active video capture. It exists once the camera is ready. */
let videoCapture;

/**
 * Creates the canvas, loads PoseNet, then opens the camera and detects on it.
 * The camera opens last and is turned off on failure, so it is only ever on
 * while its picture is in use. Failures are stored in shared state, which ui.js
 * shows in the status element.
 */
async function initialize() {
    setup();

    try {
        await loadPoseNet();
        videoCapture = await requestCamera();
        setCameraReady(true);
        // Both run until something fails. Detection alone would wait forever for a lost camera's next frame.
        await Promise.race([detectPoses(videoCapture), watchCamera(videoCapture)]);
    } catch (error) {
        if (videoCapture) stopCamera(videoCapture);
        console.error(error);
        setErrorMessage(error.message);
    }
}

if (window.p5 && window.ml5) {
    // p5.js global mode looks for setup() and draw() on window. As an ES module,
    // this file's top-level declarations are not attached to window, so expose
    // them explicitly. draw is wrapped so renderer.js can receive the video
    // capture and topology descriptor it needs without importing camera.js or
    // poseNet.js directly, per docs/ARCHITECTURE.md's dependency rules.
    window.setup = initialize;
    window.draw = () => {
        updateStatus();
        draw(videoCapture, POSENET_17_TOPOLOGY);
    };
} else {
    // Without both libraries the draw loop never starts, so update the status once here.
    setErrorMessage('A required library could not be loaded. Check your connection or content blocker, then reload the page.');
    updateStatus();
}
