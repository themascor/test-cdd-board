// Ports for the app and the Mock API.
// In a Ticket worktree, `.env.ports` (written by the Pipeline) holds PORT and API_PORT,
// and its values override inherited ones. Without the file, inherited values or the
// defaults (4200, 3001) apply, so CI needs nothing extra.
//
//   import { ports } from './env-ports.mjs';   // { app, api }, after loading the file
//   node env-ports.mjs <command> [args…]        // runs the command with the ports in its env
//
// Used by playwright.config.ts, proxy.conf.mjs, mock-api/server.mjs and `npm start`.
// It reads `.env.ports` from the working directory, which is the project root for npm
// scripts and Playwright. It doesn't use import.meta, because Playwright transpiles this
// file to CommonJS when playwright.config.ts imports it.

import { existsSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { basename, join } from 'node:path';
import { parseEnv } from 'node:util';

const file = join(process.cwd(), '.env.ports');

// process.loadEnvFile never overwrites a variable that is already set, so assign instead.
if (existsSync(file)) Object.assign(process.env, parseEnv(readFileSync(file, 'utf8')));
process.env.PORT ||= '4200';
process.env.API_PORT ||= '3001';

export const ports = { app: Number(process.env.PORT), api: Number(process.env.API_PORT) };

if (basename(process.argv[1] ?? '') === 'env-ports.mjs') {
  const [command, ...args] = process.argv.slice(2);
  if (!command) {
    process.stdout.write(`PORT=${ports.app}\nAPI_PORT=${ports.api}\n`);
  } else {
    const child = spawn(command, args, { stdio: 'inherit' });
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'])
      process.on(signal, () => child.kill(signal));
    child.on('error', (e) => {
      process.stderr.write(`env-ports: cannot run ${command}: ${e.message}\n`);
      process.exit(127);
    });
    child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
  }
}
