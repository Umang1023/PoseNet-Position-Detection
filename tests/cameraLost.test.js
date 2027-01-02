import assert from 'node:assert/strict';
import test from 'node:test';
import {
    createFakeStream,
    createFakeVideo,
    installFakeBlazePose,
    installFakeCamera,
    installFakeP5,
    installFakePage,
    settle,
} from './fakes.js';

test('the app says so when the camera is lost while it runs', async (t) => {
    t.mock.method(console, 'error', () => {});
    const stream = createFakeStream();
    const status = installFakePage(createFakeVideo());
    const calls = installFakeP5();
    installFakeBlazePose().finishLoading();
    installFakeCamera(() => stream);
    await import('../js/main.js');
    window.setup();
    await settle();
    window.draw();
    assert.equal(status.messages.at(-1), '');

    stream.unplug();
    await settle();
    calls.length = 0;
    window.draw();

    assert.deepEqual(calls, [['background', 0]]);
    assert.equal(status.messages.at(-1), 'The camera stopped. Check that it is connected and allowed, then reload the page.');
    assert.equal(status.isError, true);
});
