import { requestCamera } from './camera.js';
import { startPoseNet, POSENET_17_TOPOLOGY } from './poseNet.js';
import { setCameraError } from './state.js';
import { setup, draw } from './renderer.js';

let videoCapture;

/**
 * Creates the canvas, then requests the camera and starts PoseNet against
 * the resulting capture. Camera failures surface via draw()'s cameraError
 * guard.
 */
function initialize() {
    setup();

    requestCamera()
        .then((capture) => {
            videoCapture = capture;
            startPoseNet(videoCapture);
        })
        .catch((reason) => {
            setCameraError(reason);
        });
}

// p5.js global mode looks for setup() and draw() on window. As an ES module,
// this file's top-level declarations are not attached to window, so expose
// them explicitly. draw is wrapped so renderer.js can receive the video
// capture and topology descriptor it needs without importing camera.js or
// poseNet.js directly, per docs/ARCHITECTURE.md's dependency rules.
window.setup = initialize;
window.draw = () => draw(videoCapture, POSENET_17_TOPOLOGY);
