// Self-test coverage (template-spec R-TEST-02).
//
// The template doesn't ship its Spec, so the requirement IDs and their Verify values come from
// fixtures/requirements.json, generated from the Spec by template-spec/tools/export-requirements.py
// (outside the template). Regenerate it after every Spec amendment; the tool's --check flag says
// whether it is stale.
//
// A test counts for an ID when its name cites the ID in full (`R-AREA-NN`); a range such as
// `R-AREA-02..05` doesn't count. Test names are read with lib/local.mjs `testNames`, the same
// reader the done check and ac-trace use for the project's tests.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { testNames } from '../lib/local.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const R_ID = /\bR-[A-Z]+-\d{2}\b(?!\.\.)/g;

/** Every test name in this folder's suites, as {file, name}. */
function suiteNames(dir) {
  const out = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.test.mjs')).sort()) {
    for (const name of testNames(readFileSync(join(dir, file), 'utf8'))) out.push({ file, name });
  }
  return out;
}

/**
 * Compare the requirements ({id: [verify…]}) with the test names.
 * uncovered: IDs with `test` in Verify that no name cites. unknown: cited IDs the Spec lacks.
 */
export function coverage(requirements, names) {
  const cited = new Map();
  for (const { file, name } of names) {
    for (const id of name.match(R_ID) || []) {
      if (!cited.has(id)) cited.set(id, []);
      cited.get(id).push(`${file}: ${name}`);
    }
  }
  const needed = Object.keys(requirements).filter((id) => requirements[id].includes('test'));
  return {
    needed,
    uncovered: needed.filter((id) => !cited.has(id)),
    unknown: [...cited.keys()].filter((id) => !(id in requirements)).sort().map((id) => `${id} (${cited.get(id)[0]})`),
  };
}

const fixture = JSON.parse(readFileSync(join(HERE, 'fixtures', 'requirements.json'), 'utf8'));

test('R-TEST-02: every requirement with test in Verify has a self-test whose name cites its ID', () => {
  const { needed, uncovered } = coverage(fixture.requirements, suiteNames(HERE));
  assert.ok(needed.length > 0, 'the fixture lists test-verified requirements');
  assert.deepEqual(uncovered, [], `no self-test names: ${uncovered.join(', ')} (Spec v${fixture.spec_version})`);
});

test('R-TEST-02: every R- ID a test name cites is a requirement in the Spec', () => {
  const { unknown } = coverage(fixture.requirements, suiteNames(HERE));
  assert.deepEqual(unknown, [], 'test names cite IDs the Spec lacks (a typo, or a stale fixture)');
});

test('R-TEST-02: the check reports a missing ID and an unknown one, and ignores ranges and other Verify values', () => {
  const reqs = { 'R-AB-01': ['test'], 'R-AB-02': ['test', 'fact A-01'], 'R-AB-03': ['inspect'], 'R-AB-04': ['test'] };
  const names = [
    { file: 'x.test.mjs', name: 'R-AB-01, R-AB-03: both' },
    { file: 'x.test.mjs', name: 'R-AB-02..04: a range cites nothing' },
    { file: 'y.test.mjs', name: 'R-AB-04 and R-AB-09: one is a typo' },
  ];
  const r = coverage(reqs, names);
  assert.deepEqual(r.needed, ['R-AB-01', 'R-AB-02', 'R-AB-04']);
  assert.deepEqual(r.uncovered, ['R-AB-02']);
  assert.deepEqual(r.unknown, ['R-AB-09 (y.test.mjs: R-AB-04 and R-AB-09: one is a typo)']);
});
