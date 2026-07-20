const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 500;
const TARGET_FRAME_RATE = 30;

// Keypoints/segments below this score are hidden to reduce jitter from low-confidence detections.
const CONFIDENCE_THRESHOLD = 0.5;
const KEYPOINT_DIAMETER = 17;
const SKELETON_STROKE_WEIGHT = 2;

const KEYPOINT_COLOR = [255, 0, 0];
const SKELETON_COLOR = [255, 255, 0];
const STATUS_TEXT_COLOR = [255, 255, 255];
const ERROR_TEXT_COLOR = [255, 0, 0];

let videoCapture;
let poseNet;
let currentPose;
let currentSkeleton;

let isModelReady = false;
let cameraError = null;

/**
 * Requests camera access, then initializes the video capture and PoseNet model.
 * Falls back to an on-canvas error message (via draw()) if the browser lacks
 * camera support or the user denies permission, since p5.js has no error
 * callback for a failed createCapture().
 */
function setup() {
    createCanvas(CANVAS_WIDTH, CANVAS_HEIGHT);
    frameRate(TARGET_FRAME_RATE);

    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) {
        cameraError = 'Camera access is not supported in this browser.';
        return;
    }

    navigator.mediaDevices.getUserMedia({ video: true })
        .then((stream) => {
            stream.getTracks().forEach((track) => track.stop());

            videoCapture = createCapture(VIDEO);
            videoCapture.size(CANVAS_WIDTH, CANVAS_HEIGHT);
            videoCapture.hide();
            // modelLoaded fires once PoseNet finishes initializing; isModelReady
            // gates rendering in draw() until then.
            poseNet = ml5.poseNet(videoCapture, modelLoaded);

            poseNet.on('pose', handlePoseResults);
        })
        .catch(() => {
            cameraError = 'Camera access was denied or unavailable.';
        });
}

/**
 * Stores the most recent detection as the active pose and skeleton.
 * @param {Array<Object>} poses - Poses reported by PoseNet for the current frame.
 */
function handlePoseResults(poses) {
    if (poses.length > 0) {
        currentPose = poses[0].pose;
        currentSkeleton = poses[0].skeleton;
    }
}

/** Marks the PoseNet model as ready so draw() can start rendering detections. */
function modelLoaded() {
    console.log('Model has loaded');
    isModelReady = true;
}

/**
 * Renders the current frame: a status message while camera/model
 * initialization is in progress or has failed, otherwise the mirrored
 * video with pose overlays.
 */
function draw() {
    if (cameraError) {
        drawStatusMessage(cameraError, ERROR_TEXT_COLOR);
        return;
    }

    if (!videoCapture) {
        drawStatusMessage('Waiting for camera access...', STATUS_TEXT_COLOR);
        return;
    }

    if (!isModelReady) {
        drawStatusMessage('Loading pose model...', STATUS_TEXT_COLOR);
        return;
    }

    drawMirroredVideo();
    drawKeypoints(currentPose);
    drawSkeleton(currentSkeleton);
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

/** Draws the webcam feed mirrored horizontally, like a front-facing camera. */
function drawMirroredVideo() {
    translate(width, 0);
    scale(-1, 1);

    image(videoCapture, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
}

/**
 * Draws an ellipse for each keypoint that meets the confidence threshold.
 * @param {Object} [pose] - A PoseNet pose object, if one has been detected yet.
 */
function drawKeypoints(pose) {
    if (!pose || !pose.keypoints) return;

    fill(...KEYPOINT_COLOR);
    for (const keypoint of pose.keypoints) {
        if (keypoint.score >= CONFIDENCE_THRESHOLD) {
            ellipse(keypoint.position.x, keypoint.position.y, KEYPOINT_DIAMETER, KEYPOINT_DIAMETER);
        }
    }
}

/**
 * Draws a line for each skeleton segment whose endpoints meet the
 * confidence threshold and have position data.
 * @param {Array<Array<Object>>} [skeletonSegments] - PoseNet skeleton segments, if available yet.
 */
function drawSkeleton(skeletonSegments) {
    if (!skeletonSegments || skeletonSegments.length === 0) return;

    stroke(...SKELETON_COLOR);
    strokeWeight(SKELETON_STROKE_WEIGHT);

    for (const [partA, partB] of skeletonSegments) {
        // PoseNet may omit position data for keypoints it couldn't locate; skip those segments.
        if (partA.position && partB.position) {
            if (partA.score >= CONFIDENCE_THRESHOLD && partB.score >= CONFIDENCE_THRESHOLD) {
                line(partA.position.x, partA.position.y, partB.position.x, partB.position.y);
            }
        }
    }
}

// p5.js global mode looks for setup() and draw() on window. As an ES module,
// this file's top-level declarations are not attached to window, so expose the
// two p5 lifecycle functions explicitly.
window.setup = setup;
window.draw = draw;
