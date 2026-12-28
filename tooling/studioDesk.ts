import { mkdir, readFile, writeFile } from 'node:fs/promises';
import type { IncomingMessage } from 'node:http';
import { dirname, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { readReviews } from '../src/studio/review/reviewStore.ts';

const ROUTE = '/__studio/reviews';
const FILE = 'docs/review/reviews.json';
/** A review of everything there is, with a page about each, is far below this. */
const LARGEST = 2_000_000;

/** What was sent, or null once it is more than anybody could have to say. */
async function bodyOf(request: IncomingMessage): Promise<string | null> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of request) {
    const bytes = Buffer.from(part as Uint8Array);
    size += bytes.length;
    if (size > LARGEST) return null;
    parts.push(bytes);
  }
  return Buffer.concat(parts).toString('utf8');
}

/** Only pages of this very server may write: no other site that is open in the same browser. */
function isOwnPage({ headers }: IncomingMessage): boolean {
  const { origin, host } = headers;
  return origin !== undefined && host !== undefined && URL.parse(origin)?.host === host;
}

/**
 * The desk of the workshop: while the game is being worked on, what is said there about its parts
 * is written into one file of the project. It is no part of any build.
 */
export function studioDesk(): Plugin {
  return {
    name: 'studio-desk',
    apply: 'serve',
    configureServer(server) {
      const file = resolve(server.config.root, FILE);
      server.middlewares.use(ROUTE, (request, response) => {
        const answer = (status: number, body = ''): void => {
          response.statusCode = status;
          response.setHeader('content-type', 'application/json');
          response.end(body);
        };
        const serve = async (): Promise<void> => {
          if (request.method === 'GET') {
            answer(200, await readFile(file, 'utf8').catch(() => '{}'));
            return;
          }
          if (request.method !== 'PUT') {
            answer(405);
            return;
          }
          if (!isOwnPage(request)) {
            answer(403);
            return;
          }
          const body = await bodyOf(request);
          if (body === null) {
            answer(413);
            return;
          }
          // Read as reviews first: nothing else ever gets into the file.
          await mkdir(dirname(file), { recursive: true });
          await writeFile(file, `${JSON.stringify(readReviews(body), null, 2)}\n`);
          answer(204);
        };
        serve().catch(() => {
          answer(500);
        });
      });
    },
  };
}
