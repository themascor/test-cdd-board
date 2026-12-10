// Hosting (AD-01): one Node process serves the production build and the Mock API from a
// single origin, so the app keeps its relative `/api` base.
//
// - Static files come from dist/test-cdd-board/browser (HOSTING_DIST overrides it, for the
//   tests). A path with no file behind it and no extension returns index.html, so a deep
//   link such as /accounts/1 reaches the router.
// - mock-api/server.mjs starts unchanged as a child process on API_PORT, and `/api` is
//   proxied to it. The Mock API resets on every start.
// - PORT comes from Render. Locally, env-ports.mjs reads PORT and API_PORT from .env.ports.
//
// Start: `node hosting/server.mjs`, after `npm run build`.

import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, request as httpRequest } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ports } from '../env-ports.mjs';

const distDir = resolve(
  process.env.HOSTING_DIST ??
    fileURLToPath(new URL('../dist/test-cdd-board/browser', import.meta.url)),
);
const mockApiFile = fileURLToPath(new URL('../mock-api/server.mjs', import.meta.url));

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

// ── The Mock API, as a child process. When it ends, so does this process, and Render restarts it. ──
const mockApi = spawn(process.execPath, [mockApiFile], {
  stdio: 'inherit',
  env: { ...process.env, API_PORT: String(ports.api) },
});
mockApi.on('exit', (code, signal) => {
  process.stderr.write(`Hosting: the Mock API stopped (${signal ?? code}).\n`);
  process.exit(code ?? 1);
});

/** The file for a URL path inside distDir, or undefined when there is none. */
async function fileFor(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return undefined;
  }
  const file = join(distDir, normalize(decoded));
  if (file !== distDir && !file.startsWith(distDir + sep)) return undefined;
  const info = await stat(file).catch(() => undefined);
  return info?.isFile() ? file : undefined;
}

// The service worker scripts end like a hashed name ("-worker.js") but have none: a stale copy
// would keep an old worker alive, so they are fetched again like index.html.
const unhashedFile = /[\\/](ngsw|safety)-worker\.js$/;

function send(res, file) {
  const hashed = /-[A-Za-z0-9]{6,}\.(js|css|woff2?)$/.test(file) && !unhashedFile.test(file);
  res.writeHead(200, {
    'Content-Type': contentTypes[extname(file)] ?? 'application/octet-stream',
    // Built files carry a content hash in their name; index.html must always be fetched again.
    'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  createReadStream(file).pipe(res);
}

function proxyToMockApi(req, res) {
  const upstream = httpRequest(
    { host: '127.0.0.1', port: ports.api, method: req.method, path: req.url, headers: req.headers },
    (reply) => {
      res.writeHead(reply.statusCode ?? 502, reply.headers);
      reply.pipe(res);
    },
  );
  upstream.on('error', () => {
    if (res.headersSent) {
      res.destroy();
      return;
    }
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'The Mock API is not reachable' }));
  });
  req.pipe(upstream);
}

const server = createServer((req, res) => {
  void (async () => {
    const { pathname } = new URL(req.url ?? '/', 'http://localhost');

    if (pathname === '/api' || pathname.startsWith('/api/')) {
      proxyToMockApi(req, res);
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }

    const file = await fileFor(pathname === '/' ? '/index.html' : pathname);
    if (file) {
      send(res, file);
      return;
    }
    // A path with an extension is a missing file. Any other path is a route of the app.
    const index = extname(pathname) === '' ? await fileFor('/index.html') : undefined;
    if (index) {
      send(res, index);
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
  })().catch(() => {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
});

server.on('error', (e) => {
  process.stderr.write(`Hosting: cannot listen on port ${ports.app}: ${e.message}\n`);
  mockApi.kill('SIGTERM');
  process.exit(1);
});
server.listen(ports.app, () => {
  process.stdout.write(`Hosting on http://localhost:${ports.app}, serving ${distDir}\n`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    mockApi.removeAllListeners('exit');
    mockApi.kill('SIGTERM');
    server.close();
    process.exit(0);
  });
}
