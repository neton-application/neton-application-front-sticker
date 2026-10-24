import { readFile, stat } from 'node:fs/promises';

// Never admit the shared Apple/mobile hosts (55479/55481) for destructive acceptance.
export async function validatePackFixture(upstream, env = process.env) {
  const db = new URL(env.STICKER_TEST_DATABASE_URI);
  const file = env.STICKER_HTTP_CREDENTIALS_FILE;
  if (env.STICKER_HTTP_PACK_ADMIN !== '1' || !['55480', '55488'].includes(upstream.port)
      || upstream.protocol !== 'http:' || upstream.hostname !== '127.0.0.1'
      || upstream.username || upstream.password || upstream.pathname !== '/' || upstream.search || upstream.hash
      || db.protocol !== 'postgresql:' || db.hostname !== '127.0.0.1' || db.port !== '55476'
      || !/^\/sticker_packs_[a-z0-9_]+$/.test(db.pathname) || db.search || db.hash
      || !/^\/tmp\/sticker-packs\.[A-Za-z0-9]+\/(?:[A-Za-z0-9_-]+\/)*handoff-[A-Za-z0-9]+$/.test(file ?? '')) {
    throw Error('Explicit isolated frontend fixture required; shared catalog hosts are forbidden.');
  }
  if ((await stat(file)).mode & 0o077) throw Error('Private fixture handoff must be mode0600.');
  const credentials = JSON.parse(await readFile(file, 'utf8'));
  if (credentials.ORIGIN !== upstream.origin || credentials.database !== db.pathname.slice(1)
      || credentials.databasePort !== Number(db.port)) throw Error('Fixture origin/database handoff mismatch.');
  return credentials;
}
