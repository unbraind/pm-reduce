import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cp, mkdir, symlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { nextReductionTrial, readReduction, recordReductionOutcome, requestReductionTrial, reductionCertificate } from '../dist/index.js';
import type { ReductionResult } from '../dist/index.js';
import { fixture, historyEvents, outcome, reserve } from './helpers.ts';
import { npmEnvironment } from '../scripts/environment.ts';

for (const status of ['closed', 'archived']) {
  test('fresh writes refuse terminal reductions with status ' + status, async t => {
    const { host, id, native, pmRoot, birth } = await fixture(t);
    const legacy = { ...host, client: { ...host.client, schemaShowStatus: undefined } };
    const { input, receipt, candidate } = await reserve(status === 'closed' ? legacy : host, id);
    if (status === 'closed') await native.close(id, 'Fixture complete');
    else {
      await native.schemaAddStatus(status, { role: ['terminal'] });
      await native.update(id, { status, closeReason: 'Fixture archived' });
    }
    const { revision } = await readReduction(host, id);
    const count = await historyEvents(pmRoot, id);
    const verdict = {
      id, revision, request: receipt.result.identity, op: 'record', outcome: outcome(birth.definition, candidate.subset_digest),
    };
    await assert.rejects(recordReductionOutcome(host, verdict), { code: 'owner_terminal' });
    if (status === 'closed') await assert.rejects(recordReductionOutcome(legacy, verdict), { code: 'owner_terminal' });
    assert.equal((await requestReductionTrial(host, input)).replayed, true);
    assert.ok((await reductionCertificate(host, { id })).certificate);
    assert.equal(await historyEvents(pmRoot, id), count);
  });
}

test('record accepts an explicit offset and preserves it in the journal', async t => {
  const { host, id, birth } = await fixture(t);
  const { receipt, candidate } = await reserve(host, id);
  const observed_at = '2026-12-30T08:45:00+05:45';
  const input = {
    id, revision: receipt.revision, request: receipt.result.identity, op: 'record',
    outcome: outcome(birth.definition, candidate.subset_digest, 'target_fail', { observed_at }),
  };
  assert.equal((await recordReductionOutcome(host, input)).outcome, 'committed');
  assert.equal((await recordReductionOutcome(host, input)).replayed, true);
  assert.equal((await readReduction(host, id)).state.observations[0].observed_at, observed_at);
  await assert.rejects(recordReductionOutcome(host, {
    ...input, op: 'missing-offset', outcome: { ...input.outcome, observed_at: '2026-12-30T08:45:00' },
  }), { code: 'invalid_input' });
});

test('missing owner and trial errors tell the caller where to find ids', async t => {
  const { host, id, birth } = await fixture(t);
  await assert.rejects(nextReductionTrial(host, { id: 'missing' }), {
    code: 'not_found', remedy: 'Run pm list --all --type Reduction and use a listed id',
  });
  const { receipt, candidate } = await reserve(host, id);
  await assert.rejects(recordReductionOutcome(host, {
    id, revision: receipt.revision, request: 'trial-999', op: 'unknown', outcome: outcome(birth.definition, candidate.subset_digest),
  }), { code: 'invalid_input', remedy: 'Run pm reduce packet with the owner id to find its trial ids' });
});

test('a deleted reduction tells the caller how to restore it', async t => {
  const { host, id, native } = await fixture(t);
  await native.delete(id);
  await assert.rejects(nextReductionTrial(host, { id }), {
    code: 'item_deleted',
    remedy: 'Run pm restore --help to restore the deleted reduction, or choose another owner',
  });
});

test('stdio MCP shrinks over-budget packets and returns a continuation', { timeout: 45_000 }, async t => {
  const { host, id, pmRoot, root, birth } = await fixture(t);
  const { receipt, candidate } = await reserve(host, id);
  let revision = receipt.revision;
  for (let index = 0; index < 15; index++) {
    revision = (await recordReductionOutcome(host, {
      id, revision, request: receipt.result.identity, op: 'repeat-' + index,
      outcome: outcome(birth.definition, candidate.subset_digest, 'target_fail', { reason: 'Recorded trigger. '.repeat(14) }),
    })).revision;
  }
  const extension = join(pmRoot, 'extensions', 'pm-reduce');
  await mkdir(extension, { recursive: true });
  for (const path of ['dist', 'manifest.json', 'package.json']) await cp(path, join(extension, path), { recursive: true });
  await symlink(resolve('node_modules'), join(root, 'node_modules'), 'junction');
  const server = spawn(process.execPath, [resolve('node_modules/@unbrained/pm-cli/dist/mcp/server.js')], {
    cwd: root, timeout: 20_000, stdio: ['pipe', 'pipe', 'ignore'],
    env: { ...npmEnvironment(process.env), HOME: root, XDG_CONFIG_HOME: join(root, 'config'), PM_PATH: pmRoot, PM_MCP_PROFILE: 'full', PM_TELEMETRY_DISABLED: '1', PM_SENTRY_DISABLED: '1' },
  });
  const lines = createInterface({ input: server.stdout });
  t.after(() => { lines.close(); server.kill(); });
  const replies = lines[Symbol.asyncIterator]();
  server.stdin.write(JSON.stringify({
    jsonrpc: '2.0', id: 1, method: 'initialize',
    params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'fixture', version: '1' } },
  }) + '\n');
  assert.equal(JSON.parse((await replies.next()).value ?? '').id, 1);
  server.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
  server.stdin.write(JSON.stringify({
    jsonrpc: '2.0', id: 2, method: 'tools/call',
    params: { name: 'pm_run', arguments: { path: pmRoot, action: 'reduce-packet', args: [id] } },
  }) + '\n');
  const response = JSON.parse((await replies.next()).value ?? '');
  const packet = response.result.structuredContent.result as ReductionResult;
  assert.equal(packet.ok, true, packet.refusal?.code);
  assert.ok(packet.returned > 0 && packet.returned < 15);
  assert.ok(packet.next_cursor);
});
