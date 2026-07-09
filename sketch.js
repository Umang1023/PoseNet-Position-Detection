const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 500;
const TARGET_FRAME_RATE = 30;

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
            poseNet = ml5.poseNet(videoCapture, modelLoaded);

            // Yes, exactly! In your case, the callback function (modelLoaded) that prints "Model has loaded" will only be executed after the PoseNet deep learning (DL) model has been completely loaded.
            // Knowns Asynchronous Loading
            poseNet.on('pose', handlePoseResults);
        })
        .catch(() => {
            cameraError = 'Camera access was denied or unavailable.';
        });
}

function handlePoseResults(poses) {
    if (poses.length > 0) {
        currentPose = poses[0].pose;
        currentSkeleton = poses[0].skeleton;
    }
}

function modelLoaded() {
    console.log('Model has loaded');
    isModelReady = true;
}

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

    // Check if singlePose and keypoints are available
    drawKeypoints(currentPose);

     // Draw skeleton (bones) if available
     drawSkeleton(currentSkeleton);
}

function drawStatusMessage(message, color) {
    background(0);
    fill(...color);
    textAlign(CENTER, CENTER);
    text(message, width / 2, height / 2);
}

function drawMirroredVideo() {
    // Flip the video horizontally for mirror effect
    translate(width, 0);
    scale(-1, 1);

    image(videoCapture, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
}

function drawKeypoints(pose) {
    if (!pose || !pose.keypoints) return;

    fill(...KEYPOINT_COLOR);
    for (const keypoint of pose.keypoints) {
        if (keypoint.score >= CONFIDENCE_THRESHOLD) {
            ellipse(keypoint.position.x, keypoint.position.y, KEYPOINT_DIAMETER, KEYPOINT_DIAMETER);
        }
    }
}

function drawSkeleton(skeletonSegments) {
    if (!skeletonSegments || skeletonSegments.length === 0) return;

    stroke(...SKELETON_COLOR); // Set color for skeleton lines
    strokeWeight(SKELETON_STROKE_WEIGHT);

    for (const [partA, partB] of skeletonSegments) {
        // Check if both partA and partB have valid positions
        if (partA.position && partB.position) {
            if (partA.score >= CONFIDENCE_THRESHOLD && partB.score >= CONFIDENCE_THRESHOLD) {
                line(partA.position.x, partA.position.y, partB.position.x, partB.position.y);
            }
        }
    }
}
