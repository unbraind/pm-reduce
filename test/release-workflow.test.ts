/** Contracts owned by callers while the released workflow owns release execution. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { defaultCanonicalTagResolver, inspectReleaseCaller } from 'pm-ops/release-caller';
import { isScalar, parseDocument } from 'yaml';

/** Inputs and permissions the package deliberately passes to the shared transaction. */
interface ReleaseCaller {
  on: { schedule: { cron: string }[]; workflow_dispatch: { inputs: Record<string, { type: string; default: boolean }> } };
  permissions: Record<string, string>;
  jobs: { release: { uses: string; permissions: Record<string, string>; with: Record<string, string | boolean> } };
}

const text = readFileSync(resolve('.github/workflows/release.yml'), 'utf8');
const document = parseDocument(text, { uniqueKeys: true });
const caller = document.toJS() as ReleaseCaller;

test('release YAML is valid and delegates to exactly one canonical SHA-pinned job', () => {
  assert.deepEqual(document.errors, []);
  assert.deepEqual(Object.keys(caller.jobs), ['release']);
  assert.match(caller.jobs.release.uses, /^unbraind\/pm-ops\/\.github\/workflows\/daily-release\.yml@[a-f0-9]{40}$/u);
  assert.doesNotMatch(caller.jobs.release.uses, /@0{40}$/u);
  assert.deepEqual(Object.keys(caller.jobs.release).sort(), ['permissions', 'uses', 'with']);
});

test('Dependabot can replace the workflow SHA and canonical tag comment together', () => {
  const pin = document.getIn(['jobs', 'release', 'uses'], true);
  assert.ok(isScalar(pin));
  assert.match(pin.comment ?? '', /^\s*v\d{4}\.\d{2}\.\d{2}(?:-\d+)?\s*$/u);
  const dependabot = parseDocument(readFileSync('.github/dependabot.yml', 'utf8'), { uniqueKeys: true });
  assert.deepEqual(dependabot.errors, []);
  const config = dependabot.toJS() as { updates: { 'package-ecosystem': string; directory: string }[] };
  assert.ok(config.updates.some(update => update['package-ecosystem'] === 'github-actions' && update.directory === '/'));
});

const recoveryTag = 'v2026.11.19';
const recoverySha = '6fa60e56331d0fd831421f2221d46d038d4a2360';

/** Accept only a verified canonical caller at or after the occupied-candidate fix. */
function verifyRecoveryCaller(source: string, resolveTag: (tag: string) => Readonly<Record<string, string>> = defaultCanonicalTagResolver): void {
  const result = inspectReleaseCaller(source, tag => {
    // The floor is a base release, so every -N on that date qualifies.
    const date = tag.replace(/-\d+$/u, '');
    if (!/^v\d{4}\.\d{2}\.\d{2}$/u.test(date) || date < recoveryTag) return {};
    return tag === recoveryTag ? { [tag]: recoverySha } : resolveTag(tag);
  });
  assert.equal(result.status, 'verified', `pm-reduce#21 requires a verified ${recoveryTag} or later: ${result.errors.join(', ')}`);
}

test('Daily Release uses a workflow that can retire an occupied candidate after a protected squash', () => {
  verifyRecoveryCaller(text);
});

test('successors including same-day releases require their own canonical SHA', () => {
  const refs: Record<string, string> = { 'v2026.11.19-1': 'b'.repeat(40), 'v2026.11.22': 'c'.repeat(40) };
  const proposed = document.clone();
  const pin = proposed.getIn(['jobs', 'release', 'uses'], true);
  assert.ok(isScalar(pin));
  for (const [tag, sha] of Object.entries(refs)) {
    pin.comment = ' ' + tag;
    pin.value = 'unbraind/pm-ops/.github/workflows/daily-release.yml@' + sha;
    verifyRecoveryCaller(proposed.toString(), () => refs);
    pin.value = 'unbraind/pm-ops/.github/workflows/daily-release.yml@' + recoverySha;
    assert.throws(() => verifyRecoveryCaller(proposed.toString(), () => refs), /requires a verified/u);
  }
  pin.comment = ' v2099.01.01';
  assert.throws(() => verifyRecoveryCaller(proposed.toString(), () => { throw new Error('unavailable'); }), /unverified-offline/u);
});

test('caller grants the shared transaction permissions without workflow-level privileges or secrets', () => {
  assert.deepEqual(caller.permissions, {});
  assert.deepEqual(caller.jobs.release.permissions, { contents: 'write', 'pull-requests': 'write', actions: 'write', checks: 'read', 'id-token': 'write', issues: 'write' });
  assert.doesNotMatch(text, /secrets:|NPM_TOKEN|NODE_AUTH_TOKEN/u);
});

test('daily preparation and hourly reconciliation retain the canonical schedule and retirement opt-in', () => {
  assert.deepEqual(caller.on.schedule ?? [], [{"cron":"37 5 * * *"},{"cron":"41 * * * *"}]);
  assert.deepEqual(caller.on.workflow_dispatch.inputs['retire-unpublished'], { description: 'Retire only owned untouched unpublished intent', type: 'boolean', default: false });
  assert.equal(caller.jobs.release.with['reconcile-only'], "${{ (github.event_name == 'schedule' && github.event.schedule == '41 * * * *') || inputs.retire-unpublished == true }}");
  assert.equal(caller.jobs.release.with['retire-unpublished'], "${{ github.event_name == 'workflow_dispatch' && inputs.retire-unpublished == true }}");
});

test('generation, checking and notes explicitly allow empty release sections before shared persistence ships', () => {
  const manifest = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
  for (const name of ['changelog', 'changelog:full', 'changelog:check', 'release:notes'].filter(name => Object.hasOwn(manifest.scripts, name))) {
    assert.ok(manifest.scripts[name]?.split(/\s+/u).includes('--include-empty'), name);
  }
  for (const name of ['changelog:full', 'changelog:check', 'release:notes']) assert.ok(Object.hasOwn(manifest.scripts, name));
});

test('package changelog entry points retain dependency updates', () => {
  const manifest = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
  for (const name of ['changelog', 'changelog:full', 'changelog:check', 'release:notes']) {
    assert.ok(manifest.scripts[name]?.split(/\s+/u).includes('--dependency-updates'), name);
  }
});

test('package-owned approval and preparation inputs are preserved', () => {
  assert.deepEqual(caller.jobs.release.with, {
  "reconcile-only": "${{ (github.event_name == 'schedule' && github.event.schedule == '41 * * * *') || inputs.retire-unpublished == true }}",
  "retire-unpublished": "${{ github.event_name == 'workflow_dispatch' && inputs.retire-unpublished == true }}",
  "release-enabled": "${{ github.ref == 'refs/heads/main' && vars.PM_RELEASE_APPROVED == 'true' }}",
  "prepare-script": "release:prepare-runtimes",
  "node-version": "22.19.0"
});
});
