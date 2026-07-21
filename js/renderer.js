import {
    CANVAS_WIDTH,
    CANVAS_HEIGHT,
    TARGET_FRAME_RATE,
    CONFIDENCE_THRESHOLD,
    KEYPOINT_DIAMETER,
    SKELETON_STROKE_WEIGHT,
    KEYPOINT_COLOR,
    SKELETON_COLOR,
    STATUS_TEXT_COLOR,
    ERROR_TEXT_COLOR,
} from './constants.js';
import { getLatestFrame, isModelReady, getCameraError } from './state.js';

/** Creates the canvas inside the page's canvas container and sets the target frame rate. */
export function setup() {
    createCanvas(CANVAS_WIDTH, CANVAS_HEIGHT).parent('canvas-container');
    frameRate(TARGET_FRAME_RATE);
}

/**
 * Renders the current frame: a status message while camera/model
 * initialization is in progress or has failed, otherwise the mirrored
 * video with pose overlays.
 * @param {p5.Element} [videoCapture] - The active video capture, if the camera is ready.
 * @param {Object} topology - The provider's topology descriptor (landmark names + skeleton connections).
 */
export function draw(videoCapture, topology) {
    if (getCameraError()) {
        drawStatusMessage(getCameraError(), ERROR_TEXT_COLOR);
        return;
    }

    if (!videoCapture) {
        drawStatusMessage('Waiting for camera access...', STATUS_TEXT_COLOR);
        return;
    }

    if (!isModelReady()) {
        drawStatusMessage('Loading pose model...', STATUS_TEXT_COLOR);
        return;
    }

    drawMirroredVideo(videoCapture);
    const frame = getLatestFrame();
    drawKeypoints(frame);
    drawSkeleton(frame, topology);
}

/**
 * Draws a centered message on a cleared background.
 * @param {string} message - Text to display.
 * @param {number[]} color - RGB values used as the fill color.
 */
function drawStatusMessage(message, color) {
    background(0);
    fill(...color);
    textAlign(CENTER, CENTER);
    text(message, width / 2, height / 2);
}

/**
 * Draws the webcam feed mirrored horizontally, like a front-facing camera.
 * @param {p5.Element} videoCapture - The active video capture.
 */
function drawMirroredVideo(videoCapture) {
    translate(width, 0);
    scale(-1, 1);

    image(videoCapture, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
}

/**
 * Draws an ellipse for each landmark in the frame's first pose that meets
 * the confidence threshold. Landmark coordinates are normalized per the
 * perception frame schema and are scaled to the canvas here.
 * @param {Object} [frame] - The latest perception frame, if one exists yet.
 */
function drawKeypoints(frame) {
    const landmarks = frame && frame.poses[0] && frame.poses[0].landmarks;
    if (!landmarks) return;

    fill(...KEYPOINT_COLOR);
    for (const landmark of landmarks) {
        if (landmark && landmark.confidence >= CONFIDENCE_THRESHOLD) {
            ellipse(landmark.x * CANVAS_WIDTH, landmark.y * CANVAS_HEIGHT, KEYPOINT_DIAMETER, KEYPOINT_DIAMETER);
        }
    }
}

/**
 * Draws a line for each skeleton connection in the topology whose endpoints
 * both meet the confidence threshold.
 * @param {Object} [frame] - The latest perception frame, if one exists yet.
 * @param {Object} topology - The provider's topology descriptor.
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
            line(a.x * CANVAS_WIDTH, a.y * CANVAS_HEIGHT, b.x * CANVAS_WIDTH, b.y * CANVAS_HEIGHT);
        }
    }
}
