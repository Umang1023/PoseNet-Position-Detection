import { MODEL_LOAD_TIMEOUT_MS, PERCEPTION_FRAME_VERSION } from './constants.js';
import { setErrorMessage, setLatestFrame, setModelReady } from './state.js';

/** @import { Landmark, PerceptionFrame, Topology } from './state.js' */

/** @type {Topology} */
export const POSENET_17_TOPOLOGY = {
    id: 'posenet-17',
    landmarkNames: [
        'nose', 'leftEye', 'rightEye', 'leftEar', 'rightEar',
        'leftShoulder', 'rightShoulder', 'leftElbow', 'rightElbow',
        'leftWrist', 'rightWrist', 'leftHip', 'rightHip',
        'leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle',
    ],
    // Matches tfjs-models/posenet's connectedPartNames (via ml5's
    // getAdjacentKeyPoints), not its separate poseChain, which is a
    // different, 16-edge structure used only for pose decoding and
    // includes face edges that are never part of the rendered skeleton.
    connections: [
        [5, 6], [5, 7], [7, 9], [6, 8], [8, 10],
        [5, 11], [6, 12], [11, 12],
        [11, 13], [13, 15], [12, 14], [14, 16],
    ],
};

/** @type {Ml5PoseNet} The ml5 PoseNet instance. It never leaves this module, per ADR-0001. */
let poseNet;

/**
 * Loads the model, reporting a slow load without giving up on it.
 * @returns {Promise<void>} Resolves once detectPoses() can be called, or rejects
 *   with an Error whose message can be shown to the user.
 */
export async function loadPoseNet() {
    // ml5 0.2.3 never settles its promise when a model file can't be
    // downloaded, so a timer is the only way to report that.
    const slowLoadTimer = setTimeout(() => {
        setErrorMessage('The pose model is taking too long to load. Check your connection, then reload the page.');
    }, MODEL_LOAD_TIMEOUT_MS);

    try {
        // Created without a video so that detection runs in detectPoses's loop, not ml5's own.
        poseNet = await ml5.poseNet().ready;
        setErrorMessage(null);
        setModelReady(true);
    } catch (cause) {
        throw new Error('The pose model could not be loaded. Check your connection, then reload the page.', { cause });
    } finally {
        clearTimeout(slowLoadTimer);
    }
}

/**
 * Keeps detecting on the given video, writing a perception frame into shared
 * state each time. A frame with no poses is still written, so consumers can
 * tell when nobody is visible. Needs loadPoseNet() to have finished.
 * @param {HTMLVideoElement} videoCapture - A playing video.
 * @returns {Promise<never>} Runs until it rejects with an Error whose message
 *   can be shown to the user.
 */
export async function detectPoses(videoCapture) {
    try {
        while (true) {
            const timestampMs = await nextFrameTime(videoCapture);
            // PoseNet reads the video at these attributes. They are set for every
            // frame because the camera's frame size changes when a phone is turned.
            videoCapture.width = videoCapture.videoWidth;
            videoCapture.height = videoCapture.videoHeight;
            const detections = await poseNet.multiPose(videoCapture);
            setLatestFrame(buildFrame(detections, videoCapture, timestampMs));
        }
    } catch (cause) {
        throw new Error('Pose detection stopped unexpectedly. Reload the page to try again.', { cause });
    }
}

/**
 * Waits for the next video frame.
 * @param {HTMLVideoElement} videoCapture - A playing video.
 * @returns {Promise<number>} Resolves with the frame's capture time in milliseconds.
 */
function nextFrameTime(videoCapture) {
    return new Promise((resolve) => {
        videoCapture.requestVideoFrameCallback((now, { captureTime, presentationTime }) => {
            // Browsers may omit captureTime; presentationTime is the closest value they always provide.
            resolve(captureTime ?? presentationTime);
        });
    });
}

/**
 * Converts ml5 detections into a perception frame conforming to the schema.
 * @param {Ml5Detection[]} detections - ml5 PoseNet results, empty when nobody is visible.
 * @param {HTMLVideoElement} videoCapture - The video the detections came from.
 * @param {number} timestampMs - Capture time of the video frame.
 * @returns {PerceptionFrame} A perception frame.
 */
function buildFrame(detections, videoCapture, timestampMs) {
    return {
        schemaVersion: PERCEPTION_FRAME_VERSION,
        timestampMs,
        sourceWidth: videoCapture.width,
        sourceHeight: videoCapture.height,
        source: { provider: 'posenet', topologyId: POSENET_17_TOPOLOGY.id },
        poses: detections.map(({ pose }) => ({ landmarks: buildLandmarks(pose, videoCapture) })),
    };
}

/**
 * Orders one pose's keypoints by the topology and normalizes their positions.
 * @param {Ml5Detection['pose']} pose - An ml5 PoseNet pose.
 * @param {HTMLVideoElement} videoCapture - The video the pose came from.
 * @returns {Array<Landmark|null>} One landmark per topology entry, null where missing.
 */
function buildLandmarks(pose, videoCapture) {
    /** @type {Array<Landmark|null>} */
    const landmarks = new Array(POSENET_17_TOPOLOGY.landmarkNames.length).fill(null);

    for (const keypoint of pose.keypoints) {
        const index = POSENET_17_TOPOLOGY.landmarkNames.indexOf(keypoint.part);
        if (index === -1) continue;

        landmarks[index] = {
            x: keypoint.position.x / videoCapture.width,
            y: keypoint.position.y / videoCapture.height,
            confidence: keypoint.score,
        };
    }

    return landmarks;
}
