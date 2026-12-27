import { testTimeout } from './support/time.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { PmClient } from '@unbrained/pm-cli/sdk/core';
import { createReduction, readReduction, nextReductionTrial, requestReductionTrial, recordReductionOutcome, reductionCertificate, reductionPacket, digest, createDirectoryHost, canonical, envelope, fitEnvelope, type ReductionRefusal } from '../dist/index.js';
import type { Host } from '../dist/index.js';
import { fixture, definition, source, reserve, runTrial, outcome, hasCode, historyEvents } from './helpers.ts';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fixtureEnvironment } from '../scripts/environment.ts';
import { assertProcessStatus } from './gate-tools.ts';

test('directory host binds relative dotted and absolute roots to the same nongit tracker', async t => {
  const { root, pmRoot, host, birth, id } = await fixture(t, false);
  const module = pathToFileURL(resolve('dist/index.js')).href;
  const script = `import assert from 'node:assert/strict'; import { createDirectoryHost, createReduction, readReduction } from ${JSON.stringify(module)};
    const birth = ${JSON.stringify(birth)};
    for (const root of ['.agents/pm', './.agents/../.agents/pm', ${JSON.stringify(pmRoot)}]) {
      const host = createDirectoryHost(root, 'fixture');
      assert.equal(await host.normalizeId('repro'), birth.id);
      assert.equal(await host.settings(), undefined);
      await createReduction(host, birth);
      assert.equal((await readReduction(host, birth.id)).id, birth.id);
    }`;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], { cwd: root, env: { ...fixtureEnvironment(process.env), HOME: root }, encoding: 'utf8', timeout: testTimeout(30000) });
  assertProcessStatus(result, 0, 'proof:relative_tracker');
  assert.equal((await readReduction(host, id)).id, id);
  assert.equal(await historyEvents(pmRoot), 1);
});

test('native no-git round trips preserve exact text, links, comments, replay and complete certificate', async t => {
  const { host, native, id, pmRoot, birth } = await fixture(t, false, definition(4));
  const related = (await native.create({ id: 'corpus-related', title: 'Investigation', type: 'Task' })).item.id;
  const input = { ...birth, related: [related, related] }; const created = await createReduction(host, input);
  assert.equal(created.result.kind, 'create'); const count = await historyEvents(pmRoot); await assert.doesNotReject(async () => { const repeated = await createReduction(host, { ...input, id: 'repro', op: ' birth ', budget: 1800 }); assert.equal(repeated.replayed, true); assert.equal(await historyEvents(pmRoot), count); }, 'proof:durable_replay');
  await assert.rejects(createReduction(host, { ...input, title: 'Changed' }), hasCode('operation_conflict'));
  const got = await native.get(id, { outputInclude: 'full', outputBudget: 'unbounded' }); assert.ok('item' in got); assert.ok(got.item.dependencies?.some(row => row.id === related)); assert.equal((await readReduction(host, id)).state.definition.atoms[0].label, '  atom 0\n ');
  let index = 0;
  for (;;) { const next = await nextReductionTrial(host, { id }); if (!next.candidate) break; const trial = await runTrial(host, id, `${index++}`, ids => ids.includes('a2') ? 'target_fail' : 'pass'); const history = await historyEvents(pmRoot); const replayed = await recordReductionOutcome(host, trial.recordInput); assert.equal(replayed.replayed, true); assert.equal(replayed.result_digest, trial.record.result_digest); assert.equal(await historyEvents(pmRoot), history); }
  const certificate = await reductionCertificate(host, { id }); assert.equal(certificate.certificate.qualification, 'one_minimal_under_recorded_oracle'); assert.deepEqual(certificate.certificate.best_subset, ['a2']);
  const before = await historyEvents(pmRoot); const packet = await reductionPacket(host, { id, limit: 1 }); assert.equal(packet.returned, 1); assert.ok(packet.omitted! > 0); assert.equal(packet.source_freshness, 'unknown'); assert.equal(await historyEvents(pmRoot), before);
  const nextPage = await reductionPacket(host, { id, limit: 1, cursor: packet.next_cursor as string }); assert.equal(nextPage.offset, 1);
  for (const cursor of ['garbage', Buffer.from('null').toString('base64url'), packet.next_cursor as string]) await assert.rejects(reductionPacket(host, { id, limit: 2, cursor }), hasCode('stale_cursor'));
  const old = await createReduction(host, input); assert.equal(old.replayed, true); assert.notEqual(old.revision, created.revision); assert.deepEqual(old.result, created.result);
  await assert.rejects(readReduction(host, 'corpus-missing'), hasCode('not_found'));
  await host.client.create({id:'corpus-transplant',title:'Wrong native owner',type:'Reduction',field:[`reduce_state=${canonical((await readReduction(host,id)).state)}`]}); await assert.rejects(readReduction(host,'corpus-transplant'),hasCode('invalid_record'));
});
test('typed guards and output budget refuse before native side effects', async t => {
  const { host, native, id, pmRoot, birth } = await fixture(t); const before = await historyEvents(pmRoot); const next = await nextReductionTrial(host, { id });
  await assert.rejects(requestReductionTrial(host, { id, op: 'bad', revision: next.revision, proposal: digest('wrong') }), hasCode('stale_proposal'));
  await assert.rejects(requestReductionTrial(host, { id, op: 'bad', revision: digest('stale'), proposal: next.proposal_digest! }), hasCode('revision_conflict'), 'proof:caller_revision');
  await assert.rejects(requestReductionTrial(host, { id, op: 'bad', revision: next.revision, proposal: next.proposal_digest!, budget: 1 }), hasCode('output_budget'), 'proof:write_budget'); assert.equal(await historyEvents(pmRoot), before, 'proof:write_budget');
  await assert.rejects(createReduction(host, { ...birth, id: 'corpus-small', budget: 1 }), hasCode('output_budget')); await assert.rejects(native.get('corpus-small'), hasCode('item_not_found'));
  const reservation = await reserve(host); const snapshot = await readReduction(host, id); const record = { id, op: 'result', revision: snapshot.revision, request: reservation.receipt.result.identity, outcome: outcome(birth.definition, reservation.candidate.subset_digest) };
  await assert.rejects(requestReductionTrial(host, { id, op: 'duplicate', revision: snapshot.revision, proposal: next.proposal_digest! }), hasCode('pending_trial'));
  assert.equal((await nextReductionTrial(host, { id })).status, 'pending_trial');
  for (const [patch, code] of [[{ subset_digest: digest('wrong') }, 'subset_mismatch'], [{ environment_digest: digest('wrong') }, 'oracle_mismatch'], [{ actual_signature: 'other' }, 'invalid_signature']] as const) await assert.rejects(recordReductionOutcome(host, { ...record, outcome: { ...record.outcome, ...patch } }), hasCode(code));
  await assert.rejects(recordReductionOutcome(host, { ...record, request: 'missing' }), hasCode('invalid_input'));
  await recordReductionOutcome(host, record);
  await assert.rejects(recordReductionOutcome(host, { ...record, outcome: { ...record.outcome, reason: 'different' } }), hasCode('operation_conflict'));
  const now = await readReduction(host, id); const opposite = { ...record, op: 'repeat-execution', revision: now.revision, outcome: { ...record.outcome, result: 'pass' as const, actual_signature: null } };
  await recordReductionOutcome(host, opposite); assert.equal((await nextReductionTrial(host, { id })).status, 'flaky_oracle'); assert.equal((await reductionCertificate(host, { id })).certificate.qualification, 'flaky_oracle');
});
test('directory and injected contract adapters preserve native CAS and optional trusted verification', async t => {
  const { host, id, pmRoot } = await fixture(t);
  const client = new PmClient({ cwd: pmRoot, pmRoot, author: 'injected', noExtensions: true }); const injected = { ...host, client: { ...host.client, get: client.get.bind(client), readItemRevision: client.readItemRevision.bind(client), withExpectedItemRevisions: client.withExpectedItemRevisions.bind(client) }, normalizeId: undefined, prepareCreate: undefined, verifyOutcome: async () => digest('verified') };
  const trial = await runTrial(injected, id, 'trusted', () => 'pass'); assert.equal(trial.record.outcome, 'committed'); assert.equal((await readReduction(host, id)).state.observations[0].evidence, 'host_verified');
  const unsupported = { ...host, capabilities: { native_item_cas: false, create_if_absent: false, provider: 'unsupported' } }; await assert.rejects(readReduction(unsupported, id), hasCode('backend_unsupported')); await assert.rejects(createReduction(unsupported, { id: 'new', op: 'birth', title: 'New', definition: definition() }), hasCode('backend_unsupported'));
  for (const patch of [{ client: undefined }, { client: { ...host.client, create: undefined } }, { capabilities: undefined }, { capabilities: { ...host.capabilities, create_if_absent: false } }]) await assert.rejects(readReduction({ ...host, ...patch } as unknown as Host, id), hasCode('backend_unsupported'));
  const persisted = createDirectoryHost(pmRoot, 'fixture'); assert.equal((await readReduction(persisted, id)).id, id); assert.equal(await persisted.settings!(), undefined);
});
test('budget exhaustion retains exact remaining obligations and no extra reservation', async t => {
  const def = definition(1); def.max_trials = 1; const { host, id, pmRoot } = await fixture(t, true, def); await runTrial(host, id, 'baseline', () => 'target_fail');
  const before = await historyEvents(pmRoot); const next = await nextReductionTrial(host, { id }); assert.equal(next.status, 'trial_budget_exhausted');
  await assert.rejects(requestReductionTrial(host, { id, op: 'extra', revision: next.revision, proposal: digest('anything') }), hasCode('trial_budget_exhausted'));
  assert.deepEqual((await reductionCertificate(host, { id })).certificate.missing_deletions, ['a0']); assert.equal(await historyEvents(pmRoot), before);
});

test('a packet page shrinks to the token budget and its cursor walks every observation once', async t => {
  const { host, id } = await fixture(t, true, definition(8));
  for (let index = 0; ; index++) { const next = await nextReductionTrial(host, { id }); if (!next.candidate) break; await runTrial(host, id, `${index}`, ids => ids.includes('a2') ? 'target_fail' : 'pass'); }
  const all = await reductionPacket(host, { id, limit: 100, budget: 8192 }); assert.ok(all.rows.length > 3); assert.equal(all.next_cursor, null);
  let one = 0; await assert.rejects(reductionPacket(host, { id, limit: 100, budget: 1 }), (error: ReductionRefusal) => { one = Number(error.details.minimum_usable_budget); return error.code === 'output_budget'; }); assert.ok(one > 0, 'the refusal names what one row needs');
  assert.equal((await reductionPacket(host, { id, limit: 100, budget: one })).returned, 1);
  const whole = fitEnvelope(host, envelope(all), 8192).output_fit.estimated_tokens; const budget = Math.floor((one + whole) / 2); assert.ok(budget < whole);
  const seen: unknown[] = []; let cursor: string | undefined; let pages = 0;
  do {
    const page = await reductionPacket(host, { id, limit: 100, budget, ...(cursor ? { cursor } : {}) }); assert.equal(page.offset, seen.length); assert.equal(page.returned, page.rows.length); assert.equal(page.omitted, all.rows.length - page.rows.length);
    seen.push(...page.rows); cursor = page.next_cursor ?? undefined; pages++; assert.ok(page.rows.length > 0 && pages <= all.rows.length);
  } while (cursor);
  assert.ok(pages > 1); assert.deepEqual(seen, all.rows);
  await assert.rejects(reductionPacket({ ...host, fitOutputEnvelope: () => { throw new Error('broken fitter'); } }, { id, limit: 100, budget: 1600 }), hasCode('output_unavailable'));
});
