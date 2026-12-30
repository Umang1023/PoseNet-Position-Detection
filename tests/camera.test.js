import assert from 'node:assert/strict';
import test from 'node:test';
import { requestCamera } from '../js/camera.js';
import { createFakeVideo, installFakeCamera, installFakePage } from './fakes.js';

const MESSAGE_FOR_ERROR = {
    NotAllowedError: 'Camera access was denied. Allow it in your browser settings, then reload the page.',
    NotFoundError: 'No camera was found. Connect one, then reload the page.',
    NotReadableError: 'The camera could not be started. Close any other app using it, then reload the page.',
    AbortError: 'The camera could not be started. Reload the page to try again.',
};

test('opens the camera once, at the preferred size, and plays it', async () => {
    const video = createFakeVideo();
    const requests = [];
    installFakePage(video);
    installFakeCamera((request) => {
        requests.push(request);
        return 'camera stream';
    });

    assert.equal(await requestCamera(), video);
    assert.deepEqual(requests, [{ video: { width: { ideal: 800 }, height: { ideal: 500 } } }]);
    assert.equal(video.srcObject, 'camera stream');
    assert.equal(video.isPlaying, true);
});

test('mutes the video and keeps it inline, so browsers let it play without a click', async () => {
    const video = createFakeVideo();
    installFakePage(video);
    installFakeCamera(() => 'camera stream');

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

test('explains a page or browser without camera support', async () => {
    installFakeCamera();

    await assert.rejects(requestCamera(), {
        message: 'Camera access is not available here. Open the page over HTTPS or localhost in a current browser.',
    });
});
