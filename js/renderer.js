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
import { getLatestFrame, getErrorMessage } from './state.js';

/** @import { PerceptionFrame, Topology } from './state.js' */

/** Creates the labelled canvas inside the page's canvas container and sets the target frame rate. */
export function setup() {
    const canvas = createCanvas(CAMERA_IDEAL_WIDTH, CAMERA_IDEAL_HEIGHT).parent('canvas-container').elt;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Webcam view with detected pose overlay');
    frameRate(TARGET_FRAME_RATE);
}

/**
 * Renders the mirrored video with pose overlays once the camera is ready;
 * otherwise clears the canvas and renders nothing, since status messaging
 * lives in the DOM (see ui.js).
 * @param {HTMLVideoElement|undefined} videoCapture - The active video capture, once the camera is ready.
 * @param {Topology} topology - The provider's topology descriptor (landmark names + skeleton connections).
 */
export function draw(videoCapture, topology) {
    if (getErrorMessage() || !videoCapture) {
        background(0);
        return;
    }

    matchCanvasToVideo(videoCapture);
    drawMirroredVideo(videoCapture);
    const frame = getLatestFrame();
    drawKeypoints(frame);
    drawSkeleton(frame, topology);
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
 * Draws an ellipse for each landmark in the frame's first pose that meets
 * the confidence threshold. Landmark coordinates are normalized per the
 * perception frame schema and are scaled to the canvas here.
 * @param {PerceptionFrame|null} frame - The latest perception frame, if one exists yet.
 */
function drawKeypoints(frame) {
    const landmarks = frame && frame.poses[0] && frame.poses[0].landmarks;
    if (!landmarks) return;

    fill(...KEYPOINT_COLOR);
    for (const landmark of landmarks) {
        if (landmark && landmark.confidence >= CONFIDENCE_THRESHOLD) {
            ellipse(landmark.x * width, landmark.y * height, KEYPOINT_DIAMETER, KEYPOINT_DIAMETER);
        }
    }
}

/**
 * Draws a line for each skeleton connection in the topology whose endpoints
 * both meet the confidence threshold.
 * @param {PerceptionFrame|null} frame - The latest perception frame, if one exists yet.
 * @param {Topology} topology - The provider's topology descriptor.
 */
function drawSkeleton(frame, topology) {
    const landmarks = frame && frame.poses[0] && frame.poses[0].landmarks;
    if (!landmarks) return;

    stroke(...SKELETON_COLOR);
    strokeWeight(SKELETON_STROKE_WEIGHT);

    for (const [indexA, indexB] of topology.connections) {
        const a = landmarks[indexA];
        const b = landmarks[indexB];
        if (a && b && a.confidence >= CONFIDENCE_THRESHOLD && b.confidence >= CONFIDENCE_THRESHOLD) {
            line(a.x * width, a.y * height, b.x * width, b.y * height);
        }
    }
}
