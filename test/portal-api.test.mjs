import assert from 'node:assert/strict';
import { test } from 'node:test';
import config from '../api/config.mjs';
import gateway from '../api/supabase.mjs';

const host = 'https://portal.example.test';
const post = (endpoint, headers) => new Request(`${host}/api/supabase?function=${endpoint}`, {
  method: 'POST', body: '{}', headers,
});

test('unknown functions and calls without a member token are rejected before contacting Supabase', async () => {
  process.env.SUPABASE_URL = 'https://projecttest.supabase.co';
  process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test_only';
  assert.equal((await gateway.fetch(post('unknown'))).status, 404);
  for (const name of ['task-reports', 'organization-calendar', 'public-launch-feed', 'github-integration']) {
    const result = await gateway.fetch(post(name));
    assert.equal(result.status, 401);
    assert.equal(result.headers.get('Cache-Control'), 'no-store');
  }
});

test('browser config rejects server keys and returns only the public connection parameters', async () => {
  process.env.SUPABASE_URL = 'https://projecttest.supabase.co';
  process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_secret_test_only';
  assert.equal(config.fetch(new Request(`${host}/api/config`)).status, 503);
  process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test_only';
  const result = config.fetch(new Request(`${host}/api/config`));
  assert.deepEqual(await result.json(), {
    url: 'https://projecttest.supabase.co', key: 'sb_publishable_test_only',
  });
});

test('the invitation bridge only permits the configured GitHub Pages origin', async () => {
  const origin = 'https://xavierianaerospace.github.io';
  const prepare = (value) => new Request(`${host}/api/supabase`, { method: 'OPTIONS', headers: { Origin: value } });
  assert.equal((await gateway.fetch(prepare(origin))).headers.get('Access-Control-Allow-Origin'), origin);
  assert.equal((await gateway.fetch(prepare('https://another.example.test'))).headers.has('Access-Control-Allow-Origin'), false);
});
