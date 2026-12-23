/** Contracts owned by callers while the released workflow owns release execution. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { defaultCanonicalTagResolver, inspectReleaseCaller } from 'pm-ops/release-caller';
import { isScalar, parseDocument } from 'yaml';

/** Inputs and permissions the package deliberately passes to the shared transaction. */
interface ReleaseCaller {
  on: { schedule: { cron: string }[]; workflow_dispatch: { inputs: Record<string, { type: string; default?: boolean; required?: boolean }> } };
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

test('every CI step that inspects the release caller authenticates its tag lookup', () => {
  const steps = ['ci.yml', 'ci-deep.yml'].flatMap(file => {
    const workflow = parseDocument(readFileSync(`.github/workflows/${file}`, 'utf8'), { uniqueKeys: true }).toJS() as {
      permissions: Record<string, string>; jobs: Record<string, { steps: { run?: string; env?: Record<string, string> }[] }>;
    };
    assert.deepEqual(workflow.permissions, { contents: 'read' }, `${file} keeps a read-only token`);
    return Object.values(workflow.jobs).flatMap(job => job.steps).filter(step => /\bnpm test\b|\brelease:check\b/u.test(step.run ?? ''));
  });
  assert.equal(steps.length, 3);
  for (const step of steps) assert.equal(step.env?.GH_TOKEN, '${{ github.token }}', step.run);
});

/** Accept only a verified canonical caller at or after the occupied-candidate fix. */
function verifyRecoveryCaller(source: string, minimumDate: string, resolveTag: (tag: string) => Readonly<Record<string, string>>): void {
  const result = inspectReleaseCaller(source, tag => {
    // The floor is a base release, so every -N on that date qualifies.
    const date = /^v(\d{4}\.\d{2}\.\d{2})(?:-\d+)?$/u.exec(tag)?.[1];
    return date !== undefined && date >= minimumDate ? resolveTag(tag) : {};
  });
  assert.equal(result.status, 'verified', `pm-reduce#21 requires a verified v${minimumDate} or later: ${result.errors.join(', ')}`);
}

test('Daily Release uses a workflow that can retire an occupied candidate after a protected squash', () => {
  const minimumDate = '2026.11.19';
  // Keep the audited recovery commit verifiable on older snapshots that predate it.
  verifyRecoveryCaller(text, minimumDate, tag => tag === `v${minimumDate}`
    ? { [tag]: '6fa60e56331d0fd831421f2221d46d038d4a2360' }
    : defaultCanonicalTagResolver(tag));
});

/** Read the shipped evidence next to the installed pm-ops public caller export. */
function bundledReleaseMetadata(): {
  tags: Record<string, string>;
  workflows?: Record<string, object | null>;
} {
  const snapshot = new URL('./release-metadata.json', import.meta.resolve('pm-ops/release-caller'));
  return JSON.parse(readFileSync(snapshot, 'utf8'));
}

/** Render a standalone reusable caller whose only variables are the tag and SHA. */
function recoveryCallerFixture(tag: string, sha: string): string {
  return `name: Recovery caller fixture
on:
  schedule:
    - cron: '41 3 * * *'
  workflow_dispatch:
    inputs:
      publication-commit:
        type: string
permissions: {}
jobs:
  release:
    permissions:
      contents: write
      pull-requests: write
      actions: write
      checks: read
      id-token: write
      issues: write
    uses: unbraind/pm-ops/.github/workflows/daily-release.yml@${sha} # ${tag}
    with:
      node-version: '22.19.0'
`;
}

test('successors including same-day releases require their own canonical SHA', () => {
  const { tags, workflows } = bundledReleaseMetadata();
  // A newer inspector requires both an exact tag match and evidence of a reusable callee.
  // Older tag-only snapshots do not perform the callee check.
  const [baseSha, sameDaySha, laterSha] = [...new Set(Object.values(tags))]
    .filter(sha => workflows === undefined || Boolean(workflows[sha]));
  assert.ok(baseSha && sameDaySha && laterSha, 'pm-ops must bundle three distinct usable release SHAs');

  const minimumDate = '2099.01.02';
  const baseTag = `v${minimumDate}`;
  const successors = [[`${baseTag}-1`, sameDaySha], ['v2099.01.03', laterSha]] as const;
  const olderTag = 'v2099.01.01';
  const offlineTag = 'v2099.01.04';
  const refs = Object.fromEntries([[olderTag, baseSha], [baseTag, baseSha], ...successors]);
  for (const tag of [...Object.keys(refs), offlineTag]) {
    assert.ok(!Object.hasOwn(tags, tag), `fixture tag ${tag} must not exist in the bundled snapshot`);
  }

  for (const [tag, sha] of successors) {
    verifyRecoveryCaller(recoveryCallerFixture(tag, sha), minimumDate, () => refs);
    assert.throws(() => verifyRecoveryCaller(recoveryCallerFixture(tag, baseSha), minimumDate, () => refs), /must match the exact canonical pm-ops release tag/u);
  }
  assert.throws(() => verifyRecoveryCaller(recoveryCallerFixture(olderTag, baseSha), minimumDate, () => refs), /must match the exact canonical pm-ops release tag/u);
  assert.throws(() => verifyRecoveryCaller(recoveryCallerFixture(offlineTag, laterSha), minimumDate, () => { throw new Error('unavailable'); }), /unverified-offline/u);
});

test('caller grants the shared transaction permissions without workflow-level privileges or secrets', () => {
  assert.deepEqual(caller.permissions, {});
  assert.deepEqual(caller.jobs.release.permissions, { contents: 'write', 'pull-requests': 'write', actions: 'write', checks: 'read', 'id-token': 'write', issues: 'write' });
  assert.doesNotMatch(text, /secrets:|NPM_TOKEN|NODE_AUTH_TOKEN/u);
});

test('daily preparation and hourly reconciliation retain the canonical schedule and retirement opt-in', () => {
  assert.deepEqual(caller.on.schedule ?? [], [{"cron":"37 5 * * *"},{"cron":"41 * * * *"}]);
  assert.deepEqual(caller.on.workflow_dispatch.inputs['publication-commit'], { description: 'Protected merge SHA supplied by automated tag continuation', type: 'string', required: false });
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
  "release-enabled": "${{ (github.ref == 'refs/heads/main' || startsWith(github.ref, 'refs/tags/v')) && vars.PM_RELEASE_APPROVED == 'true' }}",
  "prepare-script": "release:prepare-runtimes",
  "node-version": "22.19.0"
});
});
