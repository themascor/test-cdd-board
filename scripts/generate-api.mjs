// Generates the HTTP client from `openapi.yaml` with ng-openapi (AD-08).
//
//   node scripts/generate-api.mjs           regenerate src/app/api/generated/ and format it
//   node scripts/generate-api.mjs --check   generate into a temporary folder and fail when it
//                                           differs from the committed folder (AC-DATA-03)
//
// ng-openapi.config.ts reads NG_OPENAPI_OUTPUT, so the check never touches the committed files.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const committed = join(root, 'src/app/api/generated');
const check = process.argv.includes('--check');

/** Runs a project binary from node_modules/.bin in the project root, exiting on failure. */
function run(bin, args, env = {}) {
  const result = spawnSync(join(root, 'node_modules/.bin', bin), args, {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'inherit', 'inherit'],
    shell: process.platform === 'win32',
  });
  if (result.status !== 0) {
    process.stderr.write(`generate:api: ${bin} failed (exit ${String(result.status)})\n`);
    process.exit(result.status ?? 1);
  }
}

/** Generates the client into `output` and formats it with the project's Prettier. */
function generate(output) {
  rmSync(output, { recursive: true, force: true });
  run('ng-openapi', ['-c', 'ng-openapi.config.ts'], { NG_OPENAPI_OUTPUT: output });
  run('prettier', [
    '--write',
    '--config',
    join(root, '.prettierrc'),
    '--log-level',
    'warn',
    output,
  ]);
}

/** Every file under `dir`, as a path relative to it. */
function files(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)))
    .sort();
}

if (!check) {
  generate(committed);
  process.exit(0);
}

const scratch = mkdtempSync(join(tmpdir(), 'api-check-'));
try {
  const fresh = join(scratch, 'generated');
  generate(fresh);
  const expected = files(fresh);
  const actual = files(committed);
  const problems = [];
  for (const file of new Set([...expected, ...actual])) {
    if (!expected.includes(file)) problems.push(`stale (not generated any more): ${file}`);
    else if (!actual.includes(file)) problems.push(`missing (not committed): ${file}`);
    else if (
      readFileSync(join(fresh, file), 'utf8') !== readFileSync(join(committed, file), 'utf8')
    )
      problems.push(`changed: ${file}`);
  }
  if (problems.length > 0) {
    process.stderr.write(
      `src/app/api/generated/ is out of date with openapi.yaml. Run "npm run generate:api" and commit.\n  ${problems.join('\n  ')}\n`,
    );
    process.exit(1);
  }
  process.stdout.write('src/app/api/generated/ is up to date with openapi.yaml.\n');
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
