import assert from 'node:assert/strict';
import test from 'node:test';
import { requestCamera } from '../js/camera.js';
import { createFakeStream, createFakeVideo, installFakeCamera, installFakePage } from './fakes.js';

const MESSAGE_FOR_ERROR = {
    NotAllowedError: 'Camera access was denied. Allow it in your browser settings, then reload the page.',
    NotFoundError: 'No camera was found. Connect one, then reload the page.',
    NotReadableError: 'The camera could not be started. Close any other app using it, then reload the page.',
    AbortError: 'The camera could not be started. Reload the page to try again.',
};

test('opens the camera once, at the preferred size, and plays it', async () => {
    const video = createFakeVideo();
    const stream = createFakeStream();
    const requests = [];
    installFakePage(video);
    installFakeCamera((request) => {
        requests.push(request);
        return stream;
    });

    assert.equal(await requestCamera(), video);
    assert.deepEqual(requests, [{ video: { width: { ideal: 800 }, height: { ideal: 500 } } }]);
    assert.equal(video.srcObject, stream);
    assert.equal(video.isPlaying, true);
    assert.equal(stream.isOn, true);
});

test('mutes the video and keeps it inline, so browsers let it play without a click', async () => {
    const video = createFakeVideo();
    installFakePage(video);
    installFakeCamera(createFakeStream);

    await requestCamera();

    assert.equal(video.muted, true);
    assert.equal(video.playsInline, true);
});

for (const [name, message] of Object.entries(MESSAGE_FOR_ERROR)) {
    test(`explains a camera failure: ${name}`, async () => {
        const cause = new DOMException('internal browser error', name);
        installFakePage(createFakeVideo());
        installFakeCamera(() => {
            throw cause;
        });

        await assert.rejects(requestCamera(), { message, cause });
    });
}

test('turns the camera off again when its picture cannot be shown', async () => {
    const video = createFakeVideo();
    const stream = createFakeStream();
    video.play = async () => {
        throw new Error('internal browser error');
    };
    installFakePage(video);
    installFakeCamera(() => stream);

    await assert.rejects(requestCamera(), { message: 'The camera could not be started. Reload the page to try again.' });
    assert.equal(stream.isOn, false);
});

test('explains a page or browser without camera support', async () => {
    installFakeCamera();

    await assert.rejects(requestCamera(), {
        message: 'Camera access is not available here. Open the page over HTTPS or localhost in a current browser.',
    });
});
