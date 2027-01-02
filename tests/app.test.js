import assert from 'node:assert/strict';
import test from 'node:test';
import { getLatestFrame, setLatestFrame } from '../js/state.js';
import {
    createFakeStream,
    createFakeVideo,
    installFakeBlazePose,
    installFakeCamera,
    installFakeP5,
    installFakePage,
    person,
    settle,
} from './fakes.js';

// One session, in order: each step starts where the previous one ended.
test('a session, from opening the page to a failure', async (t) => {
    const video = createFakeVideo(640, 480);
    const status = installFakePage(video);
    const model = installFakeBlazePose();
    const calls = installFakeP5();
    const stream = createFakeStream();
    let allowCamera;
    installFakeCamera(() => new Promise((resolve) => {
        allowCamera = resolve;
    }));

    await import('../js/main.js');

    /** Lets the app draw once, and returns the p5 calls it made. */
    const draw = () => {
        calls.length = 0;
        window.draw();
        return [...calls];
    };
    /** Picks out the calls to one p5 function. */
    const callsTo = (name, drawn) => drawn.filter(([called]) => called === name);

    await t.test('creates a canvas that screen readers can describe', async () => {
        window.setup();
        await settle();

        assert.deepEqual(calls, [
            ['createCanvas', 800, 500],
            ['parent', 'canvas-container'],
            ['setAttribute', 'role', 'img'],
            ['setAttribute', 'aria-label', 'Webcam view with detected pose overlay'],
            ['frameRate', 30],
        ]);
    });

    await t.test('leaves the camera off while the model loads', () => {
        assert.deepEqual(draw(), [['background', 0]]);
        assert.equal(status.messages.at(-1), 'Loading pose model...');
        assert.equal(status.isError, false);
        assert.equal(allowCamera, undefined, 'the camera was requested too early');
    });

    await t.test('stays blank while it waits for the camera', async () => {
        model.finishLoading();
        await settle();

        assert.deepEqual(draw(), [['background', 0]]);
        assert.equal(status.messages.at(-1), 'Waiting for camera access...');
    });

    await t.test('shows the camera picture, mirrored and in its own shape', async () => {
        allowCamera(stream);
        await settle();

        assert.deepEqual(draw(), [
            ['resizeCanvas', 800, 600, true],
            ['translate', 800, 0],
            ['scale', -1, 1],
            ['drawImage', video, 0, 0, 800, 600],
        ]);
        assert.equal(status.messages.at(-1), '');
    });

    await t.test('draws the first person, without the uncertain points', async () => {
        model.detect = () => [
            person({
                leftShoulder: [0.25, 0.5, 0.5],
                rightShoulder: [0.75, 0.25, 0.9],
                leftElbow: [0.125, 0.125, 0.49],
                leftWrist: [0.0625, 0.75, 0.9],
            }),
            person({ nose: [0.5, 0.5, 0.9] }),
        ];
        await video.showFrame();
        const drawn = draw();

        assert.deepEqual(callsTo('ellipse', drawn), [
            ['ellipse', 200, 300, 17, 17],
            ['ellipse', 600, 150, 17, 17],
            ['ellipse', 50, 450, 17, 17],
        ]);
        assert.deepEqual(callsTo('line', drawn), [['line', 200, 300, 600, 150]]);
        assert.deepEqual(callsTo('fill', drawn), [['fill', 255, 0, 0]]);
        assert.deepEqual(callsTo('stroke', drawn), [['stroke', 255, 255, 0]]);
        assert.deepEqual(callsTo('strokeWeight', drawn), [['strokeWeight', 2]]);

        // p5 keeps the last color it was given, so a late one would only show from the next frame on.
        const names = drawn.map(([name]) => name);
        const setBeforeDrawing = names.slice(0, names.indexOf('ellipse'));
        for (const setting of ['fill', 'stroke', 'strokeWeight']) {
            assert.ok(setBeforeDrawing.includes(setting), `${setting} is set before the first dot`);
        }
    });

    await t.test('leaves out body parts that the model could not place', () => {
        // BlazePose always places every part, but the frame format lets a model report null instead.
        const [{ landmarks }] = getLatestFrame().poses;
        setLatestFrame({ ...getLatestFrame(), poses: [{ landmarks: landmarks.with(11, null) }] });
        const drawn = draw();

        assert.deepEqual(callsTo('ellipse', drawn), [['ellipse', 600, 150, 17, 17], ['ellipse', 50, 450, 17, 17]]);
        assert.deepEqual(callsTo('line', drawn), []);
    });

    await t.test('removes the overlay when nobody is visible', async () => {
        model.detect = () => [];
        await video.showFrame();
        const drawn = draw();

        assert.deepEqual(callsTo('ellipse', drawn), []);
        assert.deepEqual(callsTo('line', drawn), []);
        assert.equal(callsTo('drawImage', drawn).length, 1);
    });

    await t.test('follows the camera when a phone is turned', async () => {
        Object.assign(video, { videoWidth: 480, videoHeight: 640 });
        model.detect = () => [person({ nose: [0.25, 0.5, 0.9] })];
        await video.showFrame();
        const drawn = draw();

        assert.deepEqual(callsTo('resizeCanvas', drawn), [['resizeCanvas', 600, 800, true]]);
        assert.deepEqual(callsTo('ellipse', drawn), [['ellipse', 150, 400, 17, 17]]);
    });

    await t.test('goes blank, says why, and turns the camera off when detection fails', async () => {
        assert.equal(stream.isOn, true);
        const consoleError = t.mock.method(console, 'error', () => {});
        model.detect = () => {
            throw new Error('internal MediaPipe error');
        };
        await video.showFrame();

        assert.deepEqual(draw(), [['background', 0]]);
        assert.equal(status.messages.at(-1), 'Pose detection stopped unexpectedly. Reload the page to try again.');
        assert.equal(status.isError, true);
        assert.equal(consoleError.mock.calls[0].arguments[0].cause.message, 'internal MediaPipe error');
        assert.equal(stream.isOn, false);
    });

    await t.test('writes each status only once, so screen readers do not repeat it', () => {
        draw();
        draw();

        assert.deepEqual(status.messages, [
            'Loading pose model...',
            'Waiting for camera access...',
            '',
            'Pose detection stopped unexpectedly. Reload the page to try again.',
        ]);
    });
});
