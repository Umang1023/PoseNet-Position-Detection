import assert from 'node:assert/strict';
import test from 'node:test';
import { createFakeVideo, installFakeMl5, installFakeP5, installFakePage } from './fakes.js';

const status = installFakePage(createFakeVideo());

test('says so, instead of starting, when ml5 is missing', async () => {
    installFakeP5();

    await import('../js/main.js');

    assert.deepEqual(status.messages, [
        'A required library could not be loaded. Check your connection or content blocker, then reload the page.',
    ]);
    assert.equal(status.isError, true);
    assert.equal(window.draw, undefined);
});

test('does not start when p5 is missing', async () => {
    delete globalThis.p5;
    installFakeMl5();

    // The query string makes Node run main.js again instead of reusing the first import.
    await import('../js/main.js?without-p5');

    assert.equal(window.draw, undefined);
});
