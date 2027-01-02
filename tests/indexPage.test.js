import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('shows the page while the libraries download, and runs them before the app', async () => {
    const page = await readFile(new URL('../index.html', import.meta.url), 'utf8');
    const scripts = page.match(/<script[^>]*>/g);

    // Deferred scripts and modules run in page order once the page is read. An async one could run at any time.
    assert.equal(scripts.length, 3);
    assert.match(scripts[0], / defer .*p5\.min\.js/);
    assert.match(scripts[1], / defer .*ml5\.min\.js/);
    assert.match(scripts[2], / type="module" .*main\.js/);
    assert.doesNotMatch(scripts.join(), /\basync\b/);
});
