import assert from 'node:assert/strict';
import test from 'node:test';
import { createFakeVideo, installFakeBlazePose, installFakePage } from './fakes.js';

test('says so, instead of starting, when p5 is missing', async () => {
    const status = installFakePage(createFakeVideo());
    installFakeBlazePose();

    await import('../js/main.js');

    assert.deepEqual(status.messages, [
        'A required library could not be loaded. Check your connection or content blocker, then reload the page.',
    ]);
    assert.equal(status.isError, true);
    assert.equal(window.draw, undefined);
});
