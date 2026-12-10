// Serves the production build for the PWA e2e tests (AD-33).
//
//   node scripts/serve-pwa.mjs
//
// It runs the production `ng build`, copies dist/test-cdd-board/browser to tmp/pwa-dist (tmp/ is
// git-ignored) and starts hosting/server.mjs on that copy, on PORT and API_PORT from env-ports.mjs.
// The tests change the copy to simulate a new deploy (deployNewVersion in e2e/pwa/support/), so
// the build in dist/ stays as `npm run build` left it.
// Run it from the project root: env-ports.mjs reads `.env.ports` from the working directory.

import { spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ports } from '../env-ports.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const builtApp = resolve(root, 'dist/test-cdd-board/browser');
const copy = resolve(root, 'tmp/pwa-dist');

const build = spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' });
if (build.status !== 0) {
  process.stderr.write('serve-pwa: the production build failed.\n');
  process.exit(build.status ?? 1);
}

rmSync(copy, { recursive: true, force: true });
mkdirSync(copy, { recursive: true });
cpSync(builtApp, copy, { recursive: true });

const server = spawn(process.execPath, [resolve(root, 'hosting/server.mjs')], {
  cwd: root,
  stdio: 'inherit',
  env: {
    ...process.env,
    HOSTING_DIST: copy,
    PORT: String(ports.app),
    API_PORT: String(ports.api),
  },
});
server.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => server.kill(signal));
