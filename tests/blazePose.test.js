import assert from 'node:assert/strict';
import test from 'node:test';
import { BLAZEPOSE_33_TOPOLOGY, detectPoses, loadBlazePose } from '../js/blazePose.js';
import { getErrorMessage, getLatestFrame } from '../js/state.js';
import { createFakeVideo, installFakeBlazePose, person, settle } from './fakes.js';

/**
 * Starts detection on the given video with a model that has finished loading.
 * @returns {Promise<Object>} The model. Replace its detect() to choose what it sees.
 */
async function startDetecting(video, people = []) {
    const model = installFakeBlazePose();
    model.detect = () => people;
    model.finishLoading();
    await loadBlazePose();
    detectPoses(video);
    return model;
}

test('joins the body parts that make up the BlazePose skeleton', () => {
    const { landmarkNames, connections } = BLAZEPOSE_33_TOPOLOGY;
    const joined = connections.map(([from, to]) => `${landmarkNames[from]} to ${landmarkNames[to]}`);

    assert.equal(landmarkNames.length, 33);
    assert.deepEqual(joined.slice(0, 13), [
        'nose to leftEyeInner',
        'leftEyeInner to leftEye',
        'leftEye to leftEyeOuter',
        'leftEyeOuter to leftEar',
        'nose to rightEyeInner',
        'rightEyeInner to rightEye',
        'rightEye to rightEyeOuter',
        'rightEyeOuter to rightEar',
        'mouthLeft to mouthRight',
        'leftShoulder to rightShoulder',
        'leftShoulder to leftHip',
        'rightShoulder to rightHip',
        'leftHip to rightHip',
    ]);
    const leftLimbs = [
        'leftShoulder to leftElbow',
        'leftElbow to leftWrist',
        'leftWrist to leftPinky',
        'leftWrist to leftIndex',
        'leftWrist to leftThumb',
        'leftPinky to leftIndex',
        'leftHip to leftKnee',
        'leftKnee to leftAnkle',
        'leftAnkle to leftHeel',
        'leftAnkle to leftFootIndex',
        'leftHeel to leftFootIndex',
    ];
    const rightLimbs = leftLimbs.map((line) => line.replaceAll('left', 'right'));
    assert.deepEqual(joined.slice(13).sort(), [...leftLimbs, ...rightLimbs].sort());
});

test('runs the small model on the processor, in a worker', async () => {
    const model = installFakeBlazePose();
    model.finishLoading();
    await loadBlazePose();

    assert.deepEqual(model.worker, { file: 'poseWorker.js', type: 'module' });
    assert.match(model.settings.baseOptions.modelAssetPath, /pose_landmarker_lite/);
    assert.equal(model.settings.baseOptions.delegate, 'CPU');
    assert.equal(model.settings.runningMode, 'VIDEO');
    // Without these two, MediaPipe can't start inside a worker in every browser.
    assert.equal(model.settings.engine.source[1], true);
    assert.ok(model.settings.canvas instanceof OffscreenCanvas);
});

test('writes a frame that follows the perception frame schema', async () => {
    const video = createFakeVideo(640, 480);
    await startDetecting(video, [person({ leftEye: [0.5, 0.25, 0.9] })]);
    await video.showFrame({ captureTime: 1000, presentationTime: 1005 });

    const landmarks = new Array(33).fill({ x: 0, y: 0, confidence: 0 });
    landmarks[2] = { x: 0.5, y: 0.25, confidence: 0.9 };
    assert.deepEqual(getLatestFrame(), {
        schemaVersion: '1.1.0',
        timestampMs: 1000,
        sourceWidth: 640,
        sourceHeight: 480,
        source: { provider: 'blazepose', topologyId: 'blazepose-33' },
        poses: [{ landmarks }],
    });
});

test('keeps the true position of points beyond the edge of the picture', async () => {
    const video = createFakeVideo();
    await startDetecting(video, [person({ nose: [1.1, -0.1, 0.9] })]);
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

test('never gives MediaPipe a time that repeats or goes back', async () => {
    const video = createFakeVideo();
    const times = [];
    const model = await startDetecting(video);
    model.detect = (image, timeMs) => {
        times.push(timeMs);
        return [];
    };

    for (const captureTime of [50_000, 50_000, 49_000, 50_033]) {
        await video.showFrame({ captureTime });
    }

    assert.deepEqual(times, [50_000, 50_001, 50_002, 50_033]);
    assert.equal(getLatestFrame().timestampMs, 50_033);
});

test('reads every frame at its own size, which changes when a phone is turned', async () => {
    const video = createFakeVideo(640, 480);
    await startDetecting(video);
    await video.showFrame();
    assert.deepEqual([getLatestFrame().sourceWidth, getLatestFrame().sourceHeight], [640, 480]);

    Object.assign(video, { videoWidth: 480, videoHeight: 640 });
    await video.showFrame();
    assert.deepEqual([getLatestFrame().sourceWidth, getLatestFrame().sourceHeight], [480, 640]);
});

test('frees each picture once it has been read', async () => {
    const video = createFakeVideo();
    const model = await startDetecting(video);
    await video.showFrame();

    assert.equal(model.lastImage.isOpen, false);
});

test('explains a model that fails to load', async () => {
    const model = installFakeBlazePose();
    model.failLoading(new Error('internal MediaPipe error'));

    await assert.rejects(loadBlazePose(), (error) => {
        assert.equal(error.message, 'The pose model could not be loaded. Check your connection, then reload the page.');
        assert.equal(error.cause.message, 'internal MediaPipe error');
        return true;
    });
});

test('explains a download that fails with an event instead of an error', async () => {
    const model = installFakeBlazePose();
    model.failLoading(new Event('error'));

    await assert.rejects(loadBlazePose(), (error) => {
        assert.equal(error.cause.message, 'A model file could not be downloaded.');
        return true;
    });
});

test('explains a browser without WebGL, before downloading anything', async () => {
    const message = 'Pose detection needs WebGL. Turn on graphics acceleration in your browser settings, or use a current browser, then reload the page.';
    const model = installFakeBlazePose();
    model.hasWebGL = false;
    await assert.rejects(loadBlazePose(), { message });

    delete globalThis.OffscreenCanvas;
    await assert.rejects(loadBlazePose(), { message });
    assert.equal(model.worker, undefined);
});

test('explains a worker that cannot start', async () => {
    const model = installFakeBlazePose();
    model.canStart = false;

    await assert.rejects(loadBlazePose(), {
        message: 'The pose model could not be loaded. Check your connection, then reload the page.',
    });
});

test('explains detection that stops working', async () => {
    const video = createFakeVideo();
    const model = installFakeBlazePose();
    model.detect = () => {
        throw new Error('internal MediaPipe error');
    };
    model.finishLoading();
    await loadBlazePose();
    const rejection = assert.rejects(detectPoses(video), (error) => {
        assert.equal(error.message, 'Pose detection stopped unexpectedly. Reload the page to try again.');
        assert.equal(error.cause.message, 'internal MediaPipe error');
        return true;
    });
    await video.showFrame();

    await rejection;
});

test('reports a slow download after 20 seconds, and takes it back if the model still loads', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const model = installFakeBlazePose();
    loadBlazePose();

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
    installFakeBlazePose().finishLoading();
    await loadBlazePose();

    t.mock.timers.tick(20_000);

    assert.equal(getErrorMessage(), null);
});
