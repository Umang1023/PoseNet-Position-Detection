import assert from 'node:assert/strict';
import test from 'node:test';
import {
    createFakeVideo,
    installFakeBlazePose,
    installFakeCamera,
    installFakeP5,
    installFakePage,
    settle,
} from './fakes.js';

test('the app says why when the camera is denied', async (t) => {
    t.mock.method(console, 'error', () => {});
    const status = installFakePage(createFakeVideo());
    const calls = installFakeP5();
    installFakeBlazePose().finishLoading();
    installFakeCamera(() => {
        throw new DOMException('internal browser error', 'NotAllowedError');
    });
    await import('../js/main.js');

    window.setup();
    await settle();
    calls.length = 0;
    window.draw();

    assert.deepEqual(calls, [['background', 0]]);
    assert.equal(status.messages.at(-1), 'Camera access was denied. Allow it in your browser settings, then reload the page.');
    assert.equal(status.isError, true);
});
