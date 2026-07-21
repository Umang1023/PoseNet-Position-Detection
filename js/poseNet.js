import { setLatestFrame, setModelReady } from './state.js';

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

/**
 * Starts PoseNet against the given video capture, writing perception
 * frames conforming to the schema into shared state as detections arrive.
 * The ml5 PoseNet instance never leaves this module, per ADR-0001.
 * @param {p5.Element} videoCapture - A ready, sized video capture.
 */
export function startPoseNet(videoCapture) {
    const poseNet = ml5.poseNet(videoCapture, () => {
        console.log('Model has loaded');
        setModelReady(true);
    });

    poseNet.on('pose', (poses) => {
        if (poses.length === 0) return;
        setLatestFrame(buildFrame(poses[0].pose, videoCapture));
    });
}

function buildFrame(pose, videoCapture) {
    const landmarks = new Array(POSENET_17_TOPOLOGY.landmarkNames.length).fill(null);

    // Landmark coordinates are normalized here per the schema; drawKeypoints/
    // drawSkeleton denormalize for rendering.
    for (const keypoint of pose.keypoints) {
        const index = POSENET_17_TOPOLOGY.landmarkNames.indexOf(keypoint.part);
        if (index === -1) continue;

        landmarks[index] = {
            x: keypoint.position.x / videoCapture.width,
            y: keypoint.position.y / videoCapture.height,
            confidence: keypoint.score,
        };
    }

    return {
        schemaVersion: '1.0.0',
        // ml5 0.2.3's PoseNet event carries no frame-capture metadata, only an
        // async completion callback. The capture's own media clock is the
        // closest available approximation to true capture time (not receipt
        // time), though it is relative to stream start rather than wall-clock.
        // This is a limitation of this provider, not of the frame contract.
        timestampMs: videoCapture.elt.currentTime * 1000,
        sourceWidth: videoCapture.width,
        sourceHeight: videoCapture.height,
        source: { provider: 'posenet', topologyId: POSENET_17_TOPOLOGY.id },
        poses: [{ landmarks }],
    };
}
