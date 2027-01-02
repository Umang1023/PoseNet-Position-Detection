import {
    CAMERA_IDEAL_WIDTH,
    CAMERA_IDEAL_HEIGHT,
    CANVAS_LONGEST_SIDE,
    TARGET_FRAME_RATE,
    CONFIDENCE_THRESHOLD,
    KEYPOINT_DIAMETER,
    SKELETON_STROKE_WEIGHT,
    KEYPOINT_COLOR,
    SKELETON_COLOR,
} from './constants.js';
import { getAppStatus, getLatestFrame } from './state.js';

/** @import { Landmark, Topology } from './state.js' */

/** Creates the labelled canvas inside the page's canvas container and sets the target frame rate. */
export function setup() {
    const canvas = createCanvas(CAMERA_IDEAL_WIDTH, CAMERA_IDEAL_HEIGHT).parent('canvas-container').elt;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Webcam view with detected pose overlay');
    frameRate(TARGET_FRAME_RATE);
}

/**
 * Renders the mirrored video with pose overlays while the app is running;
 * otherwise clears the canvas and renders nothing, since status messaging
 * lives in the DOM (see ui.js).
 * @param {HTMLVideoElement} videoCapture - The active video capture. Only used while the app is running.
 * @param {Topology} topology - The provider's topology descriptor (landmark names + skeleton connections).
 */
export function draw(videoCapture, topology) {
    if (getAppStatus() !== 'running') {
        background(0);
        return;
    }

    matchCanvasToVideo(videoCapture);
    drawMirroredVideo(videoCapture);
    const landmarks = getLatestFrame()?.poses[0]?.landmarks;
    if (landmarks) drawPose(landmarks, topology.connections);
}

/**
 * Gives the canvas the camera's shape, so the picture is never stretched. The
 * shape varies by camera and changes when a phone is turned.
 * @param {HTMLVideoElement} videoCapture - The active video capture.
 */
function matchCanvasToVideo({ videoWidth, videoHeight }) {
    const scale = CANVAS_LONGEST_SIDE / Math.max(videoWidth, videoHeight);
    const targetWidth = Math.round(videoWidth * scale);
    const targetHeight = Math.round(videoHeight * scale);

    if (targetWidth !== width || targetHeight !== height) {
        // The last argument stops p5 from starting another redraw inside this one.
        resizeCanvas(targetWidth, targetHeight, true);
    }
}

/**
 * Draws the webcam feed mirrored horizontally, like a front-facing camera.
 * @param {HTMLVideoElement} videoCapture - The active video capture.
 */
function drawMirroredVideo(videoCapture) {
    translate(width, 0);
    scale(-1, 1);

    // p5's image() doesn't accept a native video element, so draw it through the canvas context.
    drawingContext.drawImage(videoCapture, 0, 0, width, height);
}

/**
 * Draws one person: a dot for each confident landmark, and a line for each
 * skeleton connection between two of them. Landmark coordinates are normalized
 * per the perception frame schema and are scaled to the canvas here.
 * @param {Array<Landmark|null>} landmarks - The person's landmarks, in topology order.
 * @param {Topology['connections']} connections - Pairs of landmark indexes to join.
 */
function drawPose(landmarks, connections) {
    // The stroke colors both the lines and the ring around each dot.
    stroke(...SKELETON_COLOR);
    strokeWeight(SKELETON_STROKE_WEIGHT);
    fill(...KEYPOINT_COLOR);

    for (const landmark of landmarks) {
        if (isConfident(landmark)) {
            ellipse(landmark.x * width, landmark.y * height, KEYPOINT_DIAMETER, KEYPOINT_DIAMETER);
        }
    }

    for (const [indexA, indexB] of connections) {
        const a = landmarks[indexA];
        const b = landmarks[indexB];
        if (isConfident(a) && isConfident(b)) {
            line(a.x * width, a.y * height, b.x * width, b.y * height);
        }
    }
}

/**
 * @param {Landmark|null} landmark - A landmark, or null where the model found none.
 * @returns {landmark is Landmark} Whether it was found with enough confidence to draw.
 */
function isConfident(landmark) {
    return landmark !== null && landmark.confidence >= CONFIDENCE_THRESHOLD;
}
