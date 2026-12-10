import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** The copy of the build that `scripts/serve-pwa.mjs` serves (AD-33). */
const PWA_DIST_ARG = 'tmp/pwa-dist';
const PWA_DIST = resolve(PWA_DIST_ARG);
const INDEX_FILE = resolve(PWA_DIST, 'index.html');
const MANIFEST_FILE = resolve(PWA_DIST, 'ngsw.json');
const NGSW_CONFIG = resolve('node_modules/.bin/ngsw-config');

/** Undoes `deployNewVersion`, so the tests after it see the first version. */
export type RestoreVersion = () => Promise<void>;

/**
 * Serves a new version of the app (AD-34): changes `index.html` in the served copy, which the
 * `app` asset group caches, and regenerates `ngsw.json` from `ngsw-config.json`, so the worker
 * sees a new manifest hash on its next update check. Returns the function that puts the copy back.
 */
export async function deployNewVersion(): Promise<RestoreVersion> {
  const [index, manifest] = await Promise.all([
    readFile(INDEX_FILE, 'utf8'),
    readFile(MANIFEST_FILE, 'utf8'),
  ]);
  await writeFile(INDEX_FILE, `${index}\n<!-- new version ${String(Date.now())} -->\n`);
  // The CLI resolves both paths from the working directory, the project root.
  await run(NGSW_CONFIG, [PWA_DIST_ARG, 'ngsw-config.json', '/']);
  return async () => {
    await Promise.all([writeFile(INDEX_FILE, index), writeFile(MANIFEST_FILE, manifest)]);
  };
}
