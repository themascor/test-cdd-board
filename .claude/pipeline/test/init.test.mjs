// Self-tests for the bash `init` script at the template root (template-spec §5.16 INIT,
// R-GIT-03, R-STACK-04, §6.10). They run the real script under bash, in a throwaway clone whose
// origin reads as github.com, with stand-ins for `gh` and `node` on PATH and an empty global
// git config, so nothing on this machine or on GitHub is touched.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, copyFileSync, chmodSync, existsSync, statSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const INIT = join(ROOT, 'init');
const BASH = existsSync('/bin/bash') ? '/bin/bash' : 'bash'; // macOS: bash 3.2, the oldest init must run on
const STACK = readdirSync(join(ROOT, '.claude', 'stack')).find((d) => existsSync(join(ROOT, '.claude', 'stack', d, 'stack.json')));

const sh = (cmd, cwd, env) => {
  const r = spawnSync('sh', ['-c', cmd], { cwd, encoding: 'utf8', env });
  if (r.status !== 0) throw new Error(`${cmd}: ${r.stderr}`);
  return r.stdout.trim();
};

const GH_DEFAULT = {
  version: '2.106.1',
  loggedIn: true,
  scopes: "'gist', 'read:org', 'repo', 'workflow'",
  repo: { defaultBranchRef: { name: 'main' }, deleteBranchOnMerge: false, mergeCommitAllowed: true, rebaseMergeAllowed: true, squashMergeAllowed: true, viewerPermission: 'ADMIN', squashTitle: 'COMMIT_OR_PR_TITLE', squashMessage: 'COMMIT_MESSAGES' },
  labels: ['bug', 'enhancement'],
  rulesets: { status: 200, list: [] },
  post: { status: 201 },
};

/** The gh stand-in: answers from gh.json, applies writes to it, logs every call to gh.log. */
function ghStub(dir) {
  const state = join(dir, 'gh.json');
  const log = join(dir, 'gh.log');
  return `#!${process.execPath}
const fs = require('fs');
const S = JSON.parse(fs.readFileSync(${JSON.stringify(state)}, 'utf8'));
const a = process.argv.slice(2);
const input = a.includes('--input') ? fs.readFileSync(0, 'utf8') : '';
fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify({ args: a, input }) + '\\n');
const save = () => fs.writeFileSync(${JSON.stringify(state)}, JSON.stringify(S));
const out = (v) => process.stdout.write(typeof v === 'string' ? v : JSON.stringify(v));
const refuse = (r) => { out({ message: r.message, status: String(r.status) }); process.stderr.write('gh: ' + r.message + ' (HTTP ' + r.status + ')\\n'); process.exit(1); };
if (a[0] === '--version') out('gh version ' + S.version + ' (2026-12-03)\\nhttps://github.com/cli/cli/releases/tag/v' + S.version + '\\n');
else if (a[0] === 'auth' && a[1] === 'status') {
  if (!S.loggedIn) { process.stderr.write('You are not logged into any GitHub hosts. To log in, run: gh auth login\\n'); process.exit(1); }
  out('github.com\\n  \\u2713 Logged in to github.com account tester (keyring)\\n  - Active account: true\\n  - Git operations protocol: https\\n  - Token: gho_****\\n  - Token scopes: ' + S.scopes + '\\n');
}
else if (a[0] === 'repo' && a[1] === 'view') out(S.repo);
else if (a[0] === 'repo' && a[1] === 'edit') {
  Object.assign(S.repo, { squashMergeAllowed: true, mergeCommitAllowed: false, rebaseMergeAllowed: false, deleteBranchOnMerge: true });
  const m = a[a.indexOf('--squash-merge-commit-message') + 1];
  if (a.includes('--squash-merge-commit-message')) Object.assign(S.repo, { pr_title: ['PR_TITLE', 'BLANK'], 'pr-title-commits': ['PR_TITLE', 'COMMIT_MESSAGES'], 'pr-title-description': ['PR_TITLE', 'PR_BODY'], default: ['COMMIT_OR_PR_TITLE', 'COMMIT_MESSAGES'] }[m === 'pr-title' ? 'pr_title' : m].reduce((o, v, i) => ({ ...o, [i ? 'squashMessage' : 'squashTitle']: v }), {}));
  save();
}
else if (a[0] === 'api' && a[1] === 'repos/o/r') out(S.repo.squashTitle + ' ' + S.repo.squashMessage + '\\n');
else if (a[0] === 'label' && a[1] === 'list') out(S.labels.map((name) => ({ name })));
else if (a[0] === 'label' && a[1] === 'create') { S.labels.push(a[2]); save(); out('\\u2713 Label created\\n'); }
else if (a[0] === 'api' && a.includes('POST')) {
  if (S.post.status >= 400) refuse({ ...S.post, message: S.post.message });
  const body = JSON.parse(input); S.rulesets.list.push({ id: 7, ...body }); save(); out({ id: 7, name: body.name });
}
else if (a[0] === 'api') { if (S.rulesets.status >= 400) refuse(S.rulesets); out(S.rulesets.list.map(({ id, name }) => ({ id, name, target: 'branch' }))); }
else { process.stderr.write('gh stand-in: unexpected call ' + a.join(' ') + '\\n'); process.exit(3); }
`;
}

/**
 * A clone of a local bare repo whose origin reads as https://github.com/o/r.git, with init and
 * the stack's stack.json committed on main, and origin/HEAD unset (as after `git remote add`).
 */
function fixture({ gh = {}, node = 'v24.18.0', setupGit = true, origin = 'https://github.com/o/r.git' } = {}) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'init-')));
  const home = join(dir, 'home');
  const bin = join(dir, 'bin');
  mkdirSync(home);
  mkdirSync(bin);
  const env = {
    ...process.env, HOME: home, GIT_CONFIG_GLOBAL: join(home, '.gitconfig'), GIT_CONFIG_NOSYSTEM: '1',
    PATH: `${bin}:${process.env.PATH}`, CHROME_PATH: process.execPath, NO_COLOR: '1',
    GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com',
  };
  writeFileSync(env.GIT_CONFIG_GLOBAL, '');
  if (setupGit) sh(`git config --global --add credential.https://github.com.helper '' && git config --global --add credential.https://github.com.helper '!gh auth git-credential'`, dir, env);

  writeFileSync(join(dir, 'gh.json'), JSON.stringify({ ...GH_DEFAULT, ...gh }));
  writeFileSync(join(bin, 'gh'), ghStub(dir));
  writeFileSync(join(dir, 'node-version'), node);
  writeFileSync(join(bin, 'node'), `#!/bin/sh\nif [ "$1" = --version ]; then cat ${JSON.stringify(join(dir, 'node-version'))}; else exec ${JSON.stringify(process.execPath)} "$@"; fi\n`);
  chmodSync(join(bin, 'gh'), 0o755);
  chmodSync(join(bin, 'node'), 0o755);

  const bare = join(dir, 'remote.git');
  const root = join(dir, 'repo');
  sh(`git init -q --bare -b main ${bare} && git init -q -b main ${root}`, dir, env);
  copyFileSync(INIT, join(root, 'init'));
  chmodSync(join(root, 'init'), 0o755);
  mkdirSync(join(root, '.claude', 'stack', STACK), { recursive: true });
  copyFileSync(join(ROOT, '.claude', 'stack', STACK, 'stack.json'), join(root, '.claude', 'stack', STACK, 'stack.json'));
  sh(`git add -A && git commit -qm init && git remote add origin ${bare} && git push -q origin main && git fetch -q origin`, root, env);
  sh(`git config remote.origin.url ${origin} && git config url.${bare}.insteadOf ${origin}`, root, env);

  const run = (...args) => {
    const r = spawnSync(BASH, ['./init', ...args], { cwd: root, encoding: 'utf8', env });
    return { status: r.status, out: r.stdout + r.stderr };
  };
  const calls = () => (existsSync(join(dir, 'gh.log')) ? readFileSync(join(dir, 'gh.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []);
  const writes = () => calls().filter(({ args }) => ['edit', 'create'].includes(args[1]) || args.includes('POST'));
  const git = (cmd) => sh(`git ${cmd}`, root, env);
  const setNode = (version) => writeFileSync(join(dir, 'node-version'), version);
  return { dir, root, bare, env, run, calls, writes, git, setNode };
}

const localConfig = (f) => f.git('config --local --list');

test('R-INIT-01: init is an executable bash script at the root that names no stack and avoids bash 4 features', () => {
  const text = readFileSync(INIT, 'utf8');
  assert.equal(text.split('\n')[0], '#!/usr/bin/env bash');
  assert.ok(statSync(INIT).mode & 0o100, 'init is executable');
  assert.equal(spawnSync(BASH, ['-n', INIT]).status, 0, 'bash -n init');
  assert.doesNotMatch(text, new RegExp(STACK, 'i'), 'init is generic: it finds stack.json by glob');
  assert.doesNotMatch(text, /declare -A|mapfile|readarray|\$\{\w+(,,|\^\^)\}|;;&|\|&/, 'bash 3.2 (macOS) has none of these');
  const f = fixture();
  const bad = f.run('--frobnicate');
  assert.equal(bad.status, 2);
  assert.match(bad.out, /unknown option --frobnicate[\s\S]*Usage: \.\/init \[--check\]/);
});

test('R-INIT-02: each failing prerequisite prints its fix, in the Spec\'s order, and nothing is set up', () => {
  const f = fixture({ gh: { version: '2.98.0' }, node: 'v22.22.2', setupGit: false });
  f.git('switch -q -c feature');
  const before = localConfig(f);
  const r = f.run();
  assert.equal(r.status, 1);
  const fails = r.out.split('\n').filter((l) => /FAIL|fix:/.test(l)).map((l) => l.trim());
  assert.deepEqual(fails, [
    'FAIL  the main checkout is on feature, not main',
    'fix: git switch main',
    'FAIL  gh 2.98.0 is older than 2.99',
    fails[3], // the platform's install hint
    "FAIL  gh auth setup-git hasn't been run, so git pushes can't use your gh login",
    'fix: gh auth setup-git',
    'FAIL  node 22.22.2 is outside ^22.22.3 || ^24.15.0',
    fails[7],
  ]);
  assert.match(fails[3], /^fix: .*https:\/\/cli\.github\.com/);
  assert.match(fails[7], /^fix: install a Node version in \^22\.22\.3 \|\| \^24\.15\.0/);
  assert.match(r.out, /4 check\(s\) failed\. Fix them, then run \.\/init again\. Nothing was changed\./);
  assert.doesNotMatch(r.out, /^GitHub:/m, 'no GitHub setup after a failed check');
  assert.deepEqual(f.writes(), []);
  assert.equal(localConfig(f), before);
});

test('R-INIT-02: gh must be logged in with the workflow scope; a worktree or a non-GitHub origin fails', () => {
  const noScope = fixture({ gh: { scopes: "'gist', 'repo'" } });
  assert.match(noScope.run('--check').out, /FAIL  gh token lacks the workflow scope \(T-01 pushes ci\.yml\); it has 'gist', 'repo'\n\s+fix: gh auth refresh --hostname github\.com --scopes workflow/);

  const loggedOut = fixture({ gh: { loggedIn: false } });
  assert.match(loggedOut.run('--check').out, /FAIL  gh 2\.106\.1 is not logged in to github\.com\n\s+fix: gh auth login --hostname github\.com --scopes workflow/);

  const wt = fixture();
  wt.git(`worktree add -q ${join(wt.dir, 'wt')} -b other`);
  const r = spawnSync(BASH, ['./init', '--check'], { cwd: join(wt.dir, 'wt'), encoding: 'utf8', env: wt.env });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /FAIL  this is a worktree, not the main checkout\n\s+fix: cd .*\/repo && \.\/init/);

  const gitlab = fixture({ origin: 'https://gitlab.com/o/r.git' });
  assert.match(gitlab.run('--check').out, /FAIL  origin isn't on github\.com: https:\/\/gitlab\.com\/o\/r\.git/);
});

test('R-INIT-02: an SSH origin needs no gh credential helper', () => {
  const f = fixture({ setupGit: false, origin: 'git@github.com:o/r.git' });
  f.git(`config --remove-section url.${f.bare}`); // git really pushes to the SSH URL
  const r = f.run('--check');
  assert.match(r.out, /ok    origin is github\.com\/o\/r\n/);
  assert.match(r.out, /ok    origin uses SSH, so git needs no gh credential helper/);
  assert.doesNotMatch(r.out, /FAIL/);
});

test('R-STACK-04, R-INIT-02: init checks node against the range in stack.json', () => {
  const cases = { 'v22.22.3': true, 'v22.22.2': false, 'v22.30.0': true, 'v23.4.0': false, 'v24.15.0': true, 'v24.14.9': false, 'v24.18.0': true, 'v25.0.0': false, 'v20.19.0': false };
  const f = fixture();
  for (const [node, inRange] of Object.entries(cases)) {
    f.setNode(node);
    const out = f.run('--check').out;
    const v = node.slice(1);
    assert.match(out, inRange ? new RegExp(`ok    node ${v} \\(needs `) : new RegExp(`FAIL  node ${v} is outside `), node);
  }
  // The range comes from the file, not from init.
  f.setNode('v22.22.3');
  const file = join(f.root, '.claude', 'stack', STACK, 'stack.json');
  writeFileSync(file, readFileSync(file, 'utf8').replace(/"node": "[^"]*"/, '"node": "^24.0.0"'));
  assert.match(f.run('--check').out, /FAIL  node 22\.22\.3 is outside \^24\.0\.0/);
});

test('R-INIT-01: init --check reports what it would change and changes nothing', () => {
  const f = fixture();
  const before = localConfig(f);
  const r = f.run('--check');
  assert.equal(r.status, 1);
  for (const line of [
    'would set merging to squash only, the PR title as the commit, with head branches deleted on merge',
    'would create the label pipeline:ticket',
    'would create the label pipeline:halted',
    'would create the ruleset "main (Pipeline)" on main',
    'would set core.filesRefLockTimeout=2000',
    'would set core.packedRefsTimeout=5000',
    'would point origin/HEAD at origin/main (now unset)',
  ]) assert.ok(r.out.includes(line), line);
  assert.match(r.out, /10 setting\(s\) to change\. Run \.\/init to apply them\./);
  assert.deepEqual(f.writes(), []);
  assert.equal(localConfig(f), before);
  assert.throws(() => f.git('symbolic-ref refs/remotes/origin/HEAD'));
});

test('R-INIT-03, R-INIT-04, R-INIT-05, R-INIT-06, R-INIT-08, R-GIT-03: a first run sets everything up, origin/HEAD included; a re-run changes nothing', () => {
  const f = fixture();
  const r = f.run();
  assert.equal(r.status, 0, r.out);

  // R-GIT-03, R-INIT-03: squash only, head branches deleted; the four labels (B-62, B-70).
  const w = f.writes();
  assert.deepEqual(w[0].args, ['repo', 'edit', 'o/r', '--enable-squash-merge', '--squash-merge-commit-message', 'pr-title', '--enable-merge-commit=false', '--enable-rebase-merge=false', '--delete-branch-on-merge']);
  assert.deepEqual(w.filter(({ args }) => args[0] === 'label').map(({ args }) => args.slice(0, 5)), [
    ['label', 'create', 'pipeline:ticket', '-R', 'o/r'],
    ['label', 'create', 'pipeline:halted', '-R', 'o/r'],
    ['label', 'create', 'pipeline:rework', '-R', 'o/r'],
    ['label', 'create', 'pipeline:person-action', '-R', 'o/r'],
  ]);

  // R-INIT-04, §6.10: the main ruleset.
  const post = w.find(({ args }) => args.includes('POST'));
  assert.ok(post.args.includes('repos/o/r/rulesets'));
  const rs = JSON.parse(post.input);
  assert.equal(rs.target, 'branch');
  assert.equal(rs.enforcement, 'active');
  assert.deepEqual(rs.conditions.ref_name.include, ['refs/heads/main']);
  assert.deepEqual(rs.bypass_actors, [{ actor_type: 'RepositoryRole', actor_id: 5, bypass_mode: 'always' }]);
  assert.deepEqual(rs.rules.map((x) => x.type), ['non_fast_forward', 'deletion', 'required_status_checks'], 'no pull_request rule, so documents push straight to main');
  const checks = rs.rules[2].parameters;
  assert.equal(checks.strict_required_status_checks_policy, false, "branches needn't be up to date");
  assert.deepEqual(checks.required_status_checks, ['lint', 'test', 'build', 'e2e', 'ac-trace', 'pr-title', 'pipeline/reviewer'].map((context) => ({ context })), 'from any source: no integration_id');
  assert.match(r.out, /set   ruleset "main \(Pipeline\)" created on main/);

  // R-INIT-05, and R-INIT-08: origin/HEAD (fact A-02).
  assert.equal(f.git('config --local core.filesRefLockTimeout'), '2000');
  assert.equal(f.git('config --local core.packedRefsTimeout'), '5000');
  assert.equal(f.git('config --local http.postBuffer'), '157286400', 'B-57: the Brief commit pushes over HTTPS');
  assert.equal(f.git('symbolic-ref --short refs/remotes/origin/HEAD'), 'origin/main');

  // R-INIT-06 (with B-39's trust line) and R-INIT-07.
  const next = r.out.slice(r.out.indexOf('Next:'));
  const steps = ['specs/', 'trust this folder', '/skills once', '/next'].map((s) => next.indexOf(s));
  assert.ok(steps.every((i, k) => i > 0 && (k === 0 || i > steps[k - 1])), `the next steps, in order: ${next}`);
  assert.match(next, /put it in \.env \(gitignored\)/);

  // Safe to re-run.
  const before = f.calls().length;
  const again = f.run();
  assert.equal(again.status, 0, again.out);
  assert.deepEqual(f.writes().length, w.length, 'the re-run wrote nothing');
  assert.match(again.out, /ok    ruleset "main \(Pipeline\)" exists \(left as it is\)/);
  assert.doesNotMatch(again.out, /^ {2}set /m);
  const check = f.run('--check');
  assert.equal(check.status, 0, check.out);
  assert.match(check.out, /Ready: nothing to change\.\n$/);
  assert.ok(f.calls().length > before);
});

test('R-GIT-03, R-INIT-03: a repo already squash-only but with GitHub\'s default squash title is set to the PR title, so a one-commit PR lands under its checked title', () => {
  const f = fixture({ gh: { repo: { ...GH_DEFAULT.repo, deleteBranchOnMerge: true, mergeCommitAllowed: false, rebaseMergeAllowed: false } } });
  const check = f.run('--check');
  assert.equal(check.status, 1);
  assert.match(check.out, /would set merging to squash only, the PR title as the commit/);
  const r = f.run();
  assert.equal(r.status, 0, r.out);
  const edit = f.writes().find(({ args }) => args[1] === 'edit');
  assert.deepEqual(edit.args.slice(3, 6), ['--enable-squash-merge', '--squash-merge-commit-message', 'pr-title']);
  assert.match(f.run().out, /ok    merging: squash only, the PR title as the commit, head branches deleted on merge/);
});

test('R-INIT-04: when GitHub refuses the ruleset, init still tries it, warns that main has local hooks only, and carries on', () => {
  const message = 'Upgrade to GitHub Pro or make this repository public to enable this feature.';
  const f = fixture({ gh: { rulesets: { status: 403, message, list: [] }, post: { status: 403, message } } });
  const check = f.run('--check');
  assert.ok(!f.calls().some(({ args }) => args.includes('POST')), '--check never posts');
  assert.match(check.out, /warn  GitHub refused the main ruleset: Upgrade to GitHub Pro/);

  const r = f.run();
  assert.equal(r.status, 0, r.out);
  assert.ok(f.calls().some(({ args }) => args.includes('POST')), 'it tried to create the ruleset');
  assert.match(r.out, new RegExp(`warn  GitHub refused the main ruleset: ${message.replace(/\./g, '\\.')}\n\\s+main is protected by the local hooks only\\. The Pipeline doesn't depend on the ruleset: ticket-mark ready and pipeline-status check CI and pipeline/reviewer themselves\\.`));
  assert.match(r.out, /set   core\.packedRefsTimeout=5000/, 'carried on');
  assert.match(r.out, /Set up with 1 warning\(s\) above\. Next:/);
  assert.equal(f.run('--check').status, 0, 'a refused ruleset is not a change still to make');
});

test('R-INIT-03: without admin rights, init names the problem instead of failing in gh', () => {
  const f = fixture({ gh: { repo: { ...GH_DEFAULT.repo, viewerPermission: 'WRITE' } } });
  const r = f.run();
  assert.equal(r.status, 1);
  assert.match(r.out, /FAIL  merge settings need changing, and you are not an admin of o\/r \(WRITE\)/);
  assert.ok(!f.writes().some(({ args }) => args[1] === 'edit'));
});

test('R-INIT-07: a tracked .env is flagged', () => {
  const f = fixture();
  writeFileSync(join(f.root, '.env'), 'X=1\n');
  f.git('add -f .env');
  assert.match(f.run('--check').out, /warn  \.env is tracked by git, but it is where project secrets go\n\s+git rm --cached \.env/);
});
