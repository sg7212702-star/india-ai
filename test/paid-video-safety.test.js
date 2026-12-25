import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { isPaidVideoApiEnabled } from '../lib/paid-video-safety.js';

const server = await readFile(new URL('../server.js', import.meta.url), 'utf8');
const envExample = await readFile(new URL('../.env.example', import.meta.url), 'utf8');

const paidRoutes = [
  "app.post('/api/agnes/videos'",
  "app.get('/api/agnes/videos/:videoId'",
  "app.post('/api/minimax/videos'",
  "app.get('/api/minimax/videos/:predictionId'"
];

test('paid provider opt-in accepts only the exact string true', () => {
  assert.equal(isPaidVideoApiEnabled('true'), true);
  for (const value of [undefined, '', 'false', '1', 'yes', 'TRUE', true, null]) {
    assert.equal(isPaidVideoApiEnabled(value), false, String(value));
  }
});

test('the example environment keeps paid video APIs disabled by default', () => {
  assert.match(envExample, /^ALLOW_PAID_VIDEO_APIS=false$/m);
});

for (const route of paidRoutes) {
  test(route + ' rejects requests before any upstream fetch when disabled', () => {
    const start = server.indexOf(route);
    assert.notEqual(start, -1, 'route must remain registered');
    const end = server.indexOf('\n});', start);
    assert.notEqual(end, -1, 'route body must be present');
    const body = server.slice(start, end);
    const guard = body.indexOf('if (!paidVideoApisEnabled)');
    const upstreamFetch = body.indexOf('await fetch(');
    assert.notEqual(guard, -1, 'route must contain the zero-budget guard');
    assert.ok(upstreamFetch === -1 || guard < upstreamFetch, 'guard must run before upstream fetch');
  });
}

test('health does not report paid video readiness without explicit opt-in and credentials', () => {
  assert.match(server, /paidVideoApisEnabled/);
  assert.ok(server.includes('videoGenerationReady: generationQueueEnabled && paidVideoApisEnabled && Boolean(process.env.AGNES_API_KEY || process.env.REPLICATE_API_TOKEN)'));
});
