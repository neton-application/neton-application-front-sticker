import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, chmod, rm } from 'node:fs/promises';
import { validatePackFixture } from './isolation.mjs';

async function fixture(run) {
  const root = await mkdtemp('/tmp/sticker-packs.');
  const file = root + '/handoff-test';
  const data = { ORIGIN: 'http://127.0.0.1:55488', database: 'sticker_packs_isolation', databasePort: 55476 };
  const env = { STICKER_HTTP_PACK_ADMIN: '1', STICKER_HTTP_CREDENTIALS_FILE: file,
    STICKER_TEST_DATABASE_URI: 'postgresql://test:test@127.0.0.1:55476/sticker_packs_isolation' };
  try { await writeFile(file, JSON.stringify(data), { mode: 0o600 }); await run({ file, data, env }); }
  finally { await rm(root, { recursive: true }); }
}

test('accepts only a matching independent private origin/database handoff', () => fixture(async ({ env, data }) => {
  assert.deepEqual(await validatePackFixture(new URL(data.ORIGIN), env), data);
}));
test('rejects shared catalog ports and remote/credentialed origins', () => fixture(async ({ env }) => {
  for (const origin of ['http://127.0.0.1:55481', 'http://127.0.0.1:55479', 'https://example.com:55488', 'http://user@127.0.0.1:55488']) {
    await assert.rejects(validatePackFixture(new URL(origin), env));
  }
}));
test('rejects database or handoff origin mismatch', () => fixture(async ({ env, file, data }) => {
  await assert.rejects(validatePackFixture(new URL(data.ORIGIN), { ...env, STICKER_TEST_DATABASE_URI: env.STICKER_TEST_DATABASE_URI + '_other' }));
  await writeFile(file, JSON.stringify({ ...data, ORIGIN: 'http://127.0.0.1:55481' }));
  await assert.rejects(validatePackFixture(new URL(data.ORIGIN), env));
}));
test('rejects public handoff permissions', () => fixture(async ({ env, file, data }) => {
  await chmod(file, 0o644);
  await assert.rejects(validatePackFixture(new URL(data.ORIGIN), env));
}));
