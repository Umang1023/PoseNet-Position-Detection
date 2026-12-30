import assert from 'node:assert/strict';
import test from 'node:test';
import { POSENET_17_TOPOLOGY, startPoseNet } from '../js/poseNet.js';
import { getErrorMessage, getLatestFrame } from '../js/state.js';
import { createFakeVideo, installFakeMl5, person, settle } from './fakes.js';

/**
 * Starts detection on the given video with a model that has finished loading.
 * @returns {Promise<Object>} The model. Replace its detect() to choose what it sees.
 */
async function startDetecting(video, people = []) {
    const model = installFakeMl5();
    model.detect = () => people;
    startPoseNet(video);
    model.finishLoading();
    await settle();
    return model;
}

test('joins the body parts that make up the PoseNet skeleton', () => {
    const { landmarkNames, connections } = POSENET_17_TOPOLOGY;

    assert.deepEqual(connections.map(([from, to]) => `${landmarkNames[from]} to ${landmarkNames[to]}`), [
        'leftShoulder to rightShoulder',
        'leftShoulder to leftElbow',
        'leftElbow to leftWrist',
        'rightShoulder to rightElbow',
        'rightElbow to rightWrist',
        'leftShoulder to leftHip',
        'rightShoulder to rightHip',
        'leftHip to rightHip',
        'leftHip to leftKnee',
        'leftKnee to leftAnkle',
        'rightHip to rightKnee',
        'rightKnee to rightAnkle',
    ]);
});

test('writes a frame that follows the perception frame schema', async () => {
    const video = createFakeVideo(640, 480);
    await startDetecting(video, [person({ leftEye: [320, 120, 0.9], unknownPart: [1, 1, 0.9] })]);
    await video.showFrame({ captureTime: 1000, presentationTime: 1005 });

    // One entry per body part in a fixed order, with null for the parts the model didn't report.
    const landmarks = new Array(17).fill(null);
    landmarks[1] = { x: 0.5, y: 0.25, confidence: 0.9 };
    assert.deepEqual(getLatestFrame(), {
        schemaVersion: '1.1.0',
        timestampMs: 1000,
        sourceWidth: 640,
        sourceHeight: 480,
        source: { provider: 'posenet', topologyId: 'posenet-17' },
        poses: [{ landmarks }],
    });
});

test('keeps the true position of points beyond the edge of the picture', async () => {
    const video = createFakeVideo(640, 480);
    await startDetecting(video, [person({ nose: [704, -48, 0.9] })]);
    await video.showFrame();

    assert.deepEqual(getLatestFrame().poses[0].landmarks[0], { x: 1.1, y: -0.1, confidence: 0.9 });
});

test('writes everyone it sees, and an empty frame when it sees nobody', async () => {
    const video = createFakeVideo();
    const model = await startDetecting(video, [person({}), person({})]);
    await video.showFrame();
    assert.equal(getLatestFrame().poses.length, 2);

    model.detect = () => [];
    await video.showFrame();
    assert.deepEqual(getLatestFrame().poses, []);
});

test('uses the presentation time when the browser does not report the capture time', async () => {
    const video = createFakeVideo();
    await startDetecting(video);
    await video.showFrame({ presentationTime: 1005 });

    assert.equal(getLatestFrame().timestampMs, 1005);
});

test('reads every frame at its own size, which changes when a phone is turned', async () => {
    const video = createFakeVideo(640, 480);
    const sizesRead = [];
    const model = await startDetecting(video);
    model.detect = ({ width, height }) => {
        sizesRead.push([width, height]);
        return [];
    };

    await video.showFrame();
    Object.assign(video, { videoWidth: 480, videoHeight: 640 });
    await video.showFrame();

    assert.deepEqual(sizesRead, [[640, 480], [480, 640]]);
    assert.deepEqual([getLatestFrame().sourceWidth, getLatestFrame().sourceHeight], [480, 640]);
});

test('explains a model that fails to load', async () => {
    const cause = new Error('internal ml5 error');
    const model = installFakeMl5();
    const detecting = startPoseNet(createFakeVideo());
    model.failLoading(cause);

    await assert.rejects(detecting, {
        message: 'The pose model could not be loaded. Check your connection, then reload the page.',
        cause,
    });
});

test('explains detection that stops working', async () => {
    const cause = new Error('internal ml5 error');
    const video = createFakeVideo();
    const model = installFakeMl5();
    model.detect = () => {
        throw cause;
    };
    const detecting = startPoseNet(video);
    const rejection = assert.rejects(detecting, {
        message: 'Pose detection stopped unexpectedly. Reload the page to try again.',
        cause,
    });
    model.finishLoading();
    await settle();
    await video.showFrame();

    await rejection;
});

test('reports a slow download after 20 seconds, and takes it back if the model still loads', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const model = installFakeMl5();
    startPoseNet(createFakeVideo());

    t.mock.timers.tick(19_999);
    assert.equal(getErrorMessage(), null);
    t.mock.timers.tick(1);
    assert.equal(getErrorMessage(), 'The pose model is taking too long to load. Check your connection, then reload the page.');

    model.finishLoading();
    await settle();
    assert.equal(getErrorMessage(), null);
});

test('does not warn about a slow download once the model has loaded', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    await startDetecting(createFakeVideo());

    t.mock.timers.tick(20_000);

    assert.equal(getErrorMessage(), null);
});
