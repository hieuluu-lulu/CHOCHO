import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer, request, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ViteDevServer } from 'vite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isInside, isKey, leave, letIn, type StudioKey } from '../../src/studio/gate/gate';
import { STUDIO_KEY } from '../../src/studio/gate/studioKey';
import { studioDesk } from '../../tooling/studioDesk';

const PASSWORD = 'mật khẩu thử';
const salt = randomBytes(16);
const KEY: StudioKey = {
  ...{ name: 'thu', salt: salt.toString('base64'), rounds: 1000 },
  digest: pbkdf2Sync(PASSWORD.normalize('NFC'), salt, 1000, 32, 'sha256').toString('base64'),
};

describe('the door of the studio', () => {
  it('opens to the right name and password only', async () => {
    expect(await isKey('thu', PASSWORD, KEY)).toBe(true);
    // However the letters with their marks were typed.
    expect(await isKey(' Thu ', PASSWORD.normalize('NFD'), KEY)).toBe(true);
    expect(await isKey('ai', PASSWORD, KEY)).toBe(false);
    expect(await isKey('thu', 'mat khau thu', KEY)).toBe(false);
    expect(await isKey('thu', '', KEY)).toBe(false);
  });

  it('stays open to whoever is in, until they leave or the lock is changed', () => {
    const kept = new Map<string, string>();
    const storage = {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => kept.set(key, value),
      removeItem: (key: string) => kept.delete(key),
    } as unknown as Storage;
    expect(isInside(storage, KEY)).toBe(false);
    letIn(storage, KEY);
    expect(isInside(storage, KEY)).toBe(true);
    expect(isInside(storage, { ...KEY, digest: randomBytes(32).toString('base64') })).toBe(false);
    leave(storage);
    expect(isInside(storage, KEY)).toBe(false);
  });

  it('has a lock that takes long to try keys on', () => {
    expect(STUDIO_KEY.rounds).toBeGreaterThanOrEqual(600_000);
    expect(Buffer.from(STUDIO_KEY.salt, 'base64').length).toBeGreaterThanOrEqual(16);
    expect(Buffer.from(STUDIO_KEY.digest, 'base64')).toHaveLength(32);
  });
});

describe('the desk that the development server has', () => {
  let root: string;
  let server: Server;
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'desk-'));
    let desk: (request: IncomingMessage, response: unknown) => void = () => undefined;
    const vite = {
      config: { root },
      middlewares: {
        use: (route: string, handler: typeof desk) => {
          expect(route).toBe('/__studio/reviews');
          desk = handler;
        },
      },
    } as unknown as ViteDevServer;
    const { configureServer } = studioDesk();
    if (typeof configureServer !== 'function') throw new Error('no desk');
    await configureServer.call({} as ThisParameterType<typeof configureServer>, vite);
    server = createServer((asked, response) => {
      desk(asked, response);
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  });
  afterEach(async () => {
    await new Promise((done) => server.close(done));
    await rm(root, { recursive: true });
  });

  const ask = (method: string, body = '', from?: string): Promise<[number, string]> =>
    new Promise((done, fail) => {
      const { port } = server.address() as AddressInfo;
      const own = `http://127.0.0.1:${String(port)}`;
      const headers = { origin: from ?? own };
      const asked = request(own, { method, headers }, (response) => {
        let text = '';
        response.on('data', (part: Buffer) => (text += part.toString()));
        response.on('end', () => {
          done([response.statusCode ?? 0, text]);
        });
      });
      asked.on('error', fail);
      asked.end(body);
    });

  it('writes reviews, and nothing but reviews, into the project', async () => {
    expect(await ask('GET')).toEqual([200, '{}']);
    const said = { 'assets:a': { verdict: 'fix', note: 'cao quá' }, junk: { verdict: '?' } };
    expect(await ask('PUT', JSON.stringify(said))).toEqual([204, '']);
    const file = JSON.parse(
      await readFile(join(root, 'docs/review/reviews.json'), 'utf8'),
    ) as object;
    expect(file).toEqual({
      'assets:a': { verdict: 'fix', note: 'cao quá', title: '', at: 0, pins: [] },
    });
    const [status, text] = await ask('GET');
    expect(status).toBe(200);
    expect(JSON.parse(text)).toEqual(file);
  });

  it('listens to no other site, and to no other way of asking', async () => {
    expect((await ask('PUT', '{}', 'https://example.com'))[0]).toBe(403);
    expect((await ask('PUT', '{}', 'null'))[0]).toBe(403);
    expect((await ask('POST', '{}'))[0]).toBe(405);
    expect(await ask('GET')).toEqual([200, '{}']);
  });
});
