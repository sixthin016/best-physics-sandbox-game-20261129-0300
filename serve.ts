// Tiny static server for local playtesting of TUMBLEWORKS (Node stdlib
// only, no dependencies). Serves this entry's game/ folder at the root
// and screenshots/ under /screenshots/ so the shoot script and a human
// can both open the game the same way:
//   node serve.ts            (default port 8080)
//   node serve.ts 8123       (custom port)
// Then open http://localhost:8080/ — add ?shot=collapse&seed=1 etc. to
// preview a deterministic screenshot scene.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.argv[2] ?? 8080);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const server = createServer(async (req, res) => {
  let path = '/';
  try {
    const url = new URL(req.url ?? '/', `http://localhost:${port}`);
    path = decodeURIComponent(url.pathname);
    if (path === '/') path = '/index.html';
    // Map URL paths onto the entry: game files at the root, screenshots
    // under /screenshots/. Anything else is a 404, never a directory walk.
    let file;
    if (path.startsWith('/screenshots/')) {
      file = join(here, normalize(path));
    } else {
      file = join(here, 'game', normalize(path));
    }
    if (!file.startsWith(here)) {
      res.writeHead(403); res.end('forbidden');
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, {
      'content-type': MIME[extname(file)] ?? 'application/octet-stream',
      'content-length': body.length,
      'cache-control': 'no-store',
    });
    res.end(body);
  } catch {
    console.log(`404 ${path}`);
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  }
});

server.listen(port, () => {
  console.log(`TUMBLEWORKS local server: http://localhost:${port}/`);
});
