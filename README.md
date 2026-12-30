# pm-reduce

pm-reduce tracks attempts to shrink a failing input. It saves the ordered input parts, the test contract, each reserved trial and its result. You supply the input parts and run the test. The package stores references and digests in pm.

## Install

Requires pm-cli 2026.11.5 or newer, with Node 22.19 or newer or native Bun. Initialize a native tracker first so the package can activate its commands. If `pm` is on your PATH, run this in a fresh project:

```sh
pm init my-project --defaults
```

Then install from the registry. In an existing tracker, start here.

```sh
pm package install npm:pm-reduce
runtime=node
```

For a local npm installation in a new project:

```sh
npm install pm-reduce @unbrained/pm-cli
npx --no-install pm init my-project --defaults --agent-guidance skip
npx --no-install pm package install ./node_modules/pm-reduce
pm() { npx --no-install pm "$@"; }
runtime=node
```

For Bun in a new project:

```sh
bun add pm-reduce @unbrained/pm-cli
bunx --bun --no-install pm init my-project --defaults --agent-guidance skip
bunx --bun --no-install pm package install ./node_modules/pm-reduce
pm() { bunx --bun --no-install pm "$@"; }
runtime=bun
```

To evaluate a source commit, start in the checkout. These commands pack it and install it in a fresh consumer directory.

```sh
(
  npm ci || exit 1
  tarball=$(npm pack --silent) && test -n "$tarball" && test -f "$tarball" || exit 1
  packed_version=$(node -p 'require("./package.json").version') || exit 1
  archive="$(pwd)/$tarball"
  consumer=$(mktemp -d -t pm-reduce.XXXXXX) && test -n "$consumer" && cd "$consumer" || exit 1
  npm install "$archive" @unbrained/pm-cli || exit 1
  npx --no-install pm init my-project --defaults --agent-guidance skip || exit 1
  npx --no-install pm package install ./node_modules/pm-reduce || exit 1
  npx --no-install pm reduce --help || exit 1
  installed_version=$(node -p 'require("./node_modules/pm-reduce/package.json").version') || exit 1
  test "$installed_version" = "$packed_version" || {
    printf 'Expected version %s, installed %s.\n' "$packed_version" "$installed_version" >&2
    exit 1
  }
)
```

All commands default to TOON. Use `--json` for the same versioned result in JSON.

## Agent guidance

Add this snippet to a project's `AGENTS.md`:

```markdown
Use pm-reduce to retain reduction context across resets. Freeze ordered atoms,
source digests and the exact oracle contract. Read `pm reduce next`, reserve that
proposal with its revision and a durable operation key, then run the authorized
oracle yourself. Record every execution outcome. Reconcile pending requests before
executing anything again. Reuse the same original request after a lost receipt.
Only call a result 1-minimal when `pm reduce certificate` supplies that qualified
receipt; unresolved or conflicting checks are not passing deletions.
```

## Commands

Run this in the same shell after installation. The demo input has two words. Its test reports a failure when the proposed subset contains `trigger`. The first trial tests the original input. Later trials test smaller subsets.

```sh
pm create --id demo-source --type Task --title 'Demo test input' --description 'plain trigger'
pm get demo-source --json > demo-source.json
cat > reduction-demo.mjs <<'JS'
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const load = name => JSON.parse(readFileSync(name, 'utf8'));
const sha = text => createHash('sha256').update(text).digest('hex');
const ref = ({ item, item_hash }) => ({
  item_id: item.id, item_hash, field_pointer: '/description',
  content_digest: sha(item.description),
});

if (process.argv[2] === 'create') {
  const source = load('demo-source.json');
  const atoms = source.item.description.split(' ').map(word => ({
    atom_id: word, payload_digest: sha(word), source_ref: ref(source),
  }));
  const oracle = {
    oracle_key: 'demo', recipe_digest: sha('trigger membership'),
    subject_digest: sha('word list'), environment_digest: sha('demo v1'),
    target_failure_signature: 'trigger-present', result_schema_digest: sha('demo verdict'),
    deterministic_declared: true,
  };
  console.log(JSON.stringify({ title: 'Find the trigger', definition: {
    atoms, oracle, composition: 'ordered_subset',
    original_digest: sha(source.item.description), max_trials: 8,
  } }));
} else {
  const { oracle } = load('demo-definition.json').definition;
  const { candidate } = load('demo-next.json').data;
  const actual_signature = candidate.subset_ids.includes('trigger') ? oracle.target_failure_signature : null;
  console.log(JSON.stringify({
    result: actual_signature ? 'target_fail' : 'pass', completed: true, actual_signature,
    reason: 'Checked trigger membership in the reserved subset.',
    evidence_ref: ref(load('demo-source.json')), observed_at: new Date().toISOString(),
    recorder: 'demo', subset_digest: candidate.subset_digest,
    oracle_digest: sha(JSON.stringify(oracle, Object.keys(oracle).sort())),
    recipe_digest: oracle.recipe_digest, subject_digest: oracle.subject_digest,
    environment_digest: oracle.environment_digest, result_schema_digest: oracle.result_schema_digest,
  }));
}
JS
"$runtime" reduction-demo.mjs create > demo-definition.json
pm reduce create --id repro --op birth --input - < demo-definition.json
pm reduce next repro --json > demo-next.json
proposal=$("$runtime" -p 'require("./demo-next.json").data.proposal_digest')
revision=$("$runtime" -p 'require("./demo-next.json").revision')
pm reduce request repro --proposal "$proposal" --revision "$revision" --op reserve-1 --json > demo-trial.json
"$runtime" reduction-demo.mjs record > demo-outcome.json
trial=$("$runtime" -p 'require("./demo-trial.json").data.result.identity')
revision=$("$runtime" -p 'require("./demo-trial.json").revision')
pm reduce record repro --request "$trial" --revision "$revision" --op verdict-1 --input - < demo-outcome.json
pm reduce certificate repro --json
pm reduce packet repro --limit 1 --budget 1600 --json
```

The certificate is incomplete after one trial. For a real reduction, persist the external execution result and use its source reference as evidence. Run `pm reduce next` with the owner ID for the next proposal. Use a fresh operation key for each new action. Reuse the original request and key when recovering a lost receipt.

Find owner IDs with `pm list --all --type Reduction` and trial IDs in the packet. Closed reductions remain readable. Reopen them to reserve or record another trial.

Every write takes `--op`. An existing owner write also takes its current `--revision`. A reservation requires the proposal digest from `next`. Supply `create` with `{title,definition,related?}` and `record` with the outcome object. Use an inline JSON object or `--input -` for JSON from stdin. The input limit is 256 KiB of valid UTF-8.

A source reference is `{item_id,item_hash,field_pointer,content_digest,citation_id?}`. Every digest is 64 lowercase SHA-256 hex characters. Give atoms unique IDs in a fixed order. An atom may have a `label`, a definition may have a `predecessor` source reference, and `related` links native investigation items. For metadata changes, create a new owner with an empty trial cache.

`target_fail` requires the exact declared signature and a completed verdict. `pass` requires a completed verdict and null signature. Other failures, timeouts, missing artifacts and interrupted executions are `unresolved`. Every submitted identity must match the reservation. Conflicting conclusive observations suspend search as `flaky_oracle`. Use `Z` or a numeric offset in `observed_at`.

A pending request survives a crash. Inspect `next` or `packet`, retrieve the caller's retained external result and record it under that request. Rerunning the external oracle deliberately produces another observation under the same request with a distinct operation key. The package deduplicates recording; it cannot promise external exactly-once execution.

## SDK

The domain SDK operations below return promises and throw `ReductionRefusal` with `code`, `message`, `remedy`, `retryable` and bounded details. Unexpected output-fitter failures use `output_unavailable` for reads and `outcome_unknown` for mutation receipts; typed host refusals and output-budget retry hints are preserved. Pure schema and kernel helpers remain synchronous. Strict Zod schemas are exported for every nested input and persisted record. CLI and SDK use the same pure kernel and write path.

```typescript
import { createDirectoryHost, readReduction, reductionPacket } from 'pm-reduce';

// The host binds an already initialized tracker: run `pm init` (or the native
// client's init) once before creating owners, or creation refuses with
// `tracker_not_initialized`.
const host = createDirectoryHost('.agents/pm', 'debug-agent');
const owner = await readReduction(host, 'repro');
const packet = await reductionPacket(host, { id: owner.id, limit: 1 });
```

This reads the owner from the CLI demo. Authorize access before creating or injecting a host. To drive trials, use `createReduction`, `nextReductionTrial`, `requestReductionTrial`, `recordReductionOutcome` and `reductionCertificate`. Reserve the exact proposal digest and revision, verify the payloads and run the test on the proposed subset. Pass the reservation's `result.identity` and `revision` to `recordReductionOutcome` with the external result.

`readReduction` is an authorized unbounded selected-owner SDK read for integrators. The six domain commands apply the budget contract. `advanceReduction(state)`, `canonicalSubsetDigest(definition,ids)` and `validateReductionCertificate(state,claimed?)` are pure APIs. The certificate checker reconstructs the witness set and refuses a mismatched supplied certificate. `readState` validates storage and its journal projections. `canonical` returns canonical JSON; `digest` hashes that JSON with SHA-256. Both preserve array order and exact string whitespace; artifact byte hashes are the caller's responsibility.

An injected `Host` supplies an already authorized native client, certified `native_item_cas` and `create_if_absent` capabilities, and optionally the native whole-envelope fitter, read-only settings, ID normalizer (or explicit native `idPrefix`), create-time schema provisioning and trusted immutable-result verification. Method presence alone is not capability evidence. Creation requires one of these native identity policies; missing guarantees refuse before writes. The directory adapter and an independently injected client contract are tested; database and MCP implementations are not claimed certified.

Observations are `reported_oracle` unless `verifyOutcome` returns a trusted immutable-result SHA-256 attestation. Attribution labels and `PM_AUTHOR` are not authentication. Referenced source freshness remains unknown without a separately authorized evidence adapter. pm-hypothesis can link explanations to the owner; pm-rl and debugging loops can drive the SDK. No task status or assurance verdict is changed by domain commands.

## Output and recovery

Envelopes carry schema version, owner revision, selected scope, data or refusal, source completeness, output completeness, exact returned/omitted counts, a continuation, warnings and a receipt. Writes also include operation ID, request/result digests and replay status. Replayed results retain the historical committed semantic identity and separately report the current observed native revision.

Default budget: 1600 estimated tokens, using **ceil(final UTF-8 bytes / 4)**. This is not provider-token usage. Both registered serializers, framing and native fit metadata are measured. Hard ceiling: 32 KiB. Mandatory identities, unknowns, proof qualifications and counts are never shortened. A too-small budget returns `output_budget` with a verified `minimum_usable_budget`, or null if a narrower query is needed. `packet` first shortens its page. A write-result budget is checked before mutation. Package `--budget`, `--cursor` and `--limit` avoid native producer-transport limitations. Conflicting package/native flags are refused. Native outer projection that drops context produces an explicit refusal.

`packet` pages observations (default 20, range 1..100). The limit is an upper bound: if the page does not fit the budget, `packet` returns as many whole observations as fit and a cursor for the rest. Continue with the same `--limit`. Its summary always carries the frozen oracle and original input identities, latest operation receipt, best subset, outstanding trial, trial budget, qualification, missing deletions and the complete certificate digest. Omitted counts include every observation outside the current page. Cursors bind owner revision, query and ordering; any mutation invalidates them. `certificate` carries the full witness set and can truthfully require a larger budget.

Settings section `reduce` accepts only the optional `output_budget` key: an integer in `1..8192` estimated tokens (default 1600). Activation and reads never write settings or migrate data. Operation keys are retained up to 512 receipts, without eviction. Bounds also include 1..64 atoms, 255 requests, 512 observations and 256 KiB canonical owner state. These independent limits can stop progress before the declared trial budget is exhausted, with explicit outstanding obligations.

## Without git

Every domain command works in a plain SDK-initialized tracker with Git absent from PATH. Native items, links, comments, history, locking and revisions remain host-owned. No repository, shell, service or side database is required. Development identity checks and release automation require Git; they are separate from the domain protocol.

## Privacy

Text is inert data. New submissions refuse ANSI/control and bidi sequences, malformed Unicode, prototype keys, oversized inputs, absolute home paths (including resolved home aliases on Fedora Atomic/macOS and Windows profiles exposed through WSL mounts, Git Bash, Cygwin or Docker Desktop, plus Linux homes reached through WSL UNC) and credential-shaped text. Admission, corpus and tracked-file checks share a linear lexical path classifier; SDK secret scanning adds credential checks. Public URLs and relative paths remain data. The checks are heuristic, not proof that text is shareable; lexical normalization does not inspect filesystem links. Legacy structured records remain readable; rendering escapes unsafe controls. Default packets omit source bodies. Correction does not erase native history; retention, redaction and deletion use the host's supported policy. Only public fixture inputs are used in the proof corpus.

## Evidence and limitations

See [real-data evidence](docs/real-data.md) and its [machine-readable receipts](docs/real-data-receipt.json) for frozen public historical sources, original/reduced atoms and bytes, reservations, actual executions, cache hits, independent checks, interruptions and packet costs. Two distinct Jev defects and the Beads precision defect are reproduced against original function excerpts; no synthetic defect is inserted. The CSV lead described a feature, so it is not counted as a reproduced failure.

| Public reproduction | Atoms | Reserved / actual trials | Packet / raw estimated tokens |
| --- | --- | --- | --- |
| beads-precision | 16 → 1 | 8 / 10 | 842 / 3800 |
| jev-unicode | 16 → 1 | 8 / 10 | 835 / 3756 |
| jev-utf8-budget | 16 → 1 | 6 / 8 | 841 / 1424 |

A certificate says `one_minimal_under_recorded_oracle` only when a witnessed failing candidate has an explicit passing witness for every single-atom deletion. `empty_target_failure` makes no atom-cause claim. Missing, conflicting or unresolved evidence yields a qualified incomplete result. None of these establish a globally smallest input, a root cause or a future reproducibility guarantee.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | Completed domain result; unknown/incomplete states remain explicit in data |
| 2 | Invalid input/record/version/capacity, domain guard or output budget |
| 3 | Selected authorized owner absent |
| 4 | Revision, operation, proposal or cursor conflict |
| 5 | Unsupported backend, permission, incomplete read, I/O or unknown write outcome |

Native expected host errors retain their native exit code; the table maps package-generated refusals.

After an ambiguous I/O failure, read the owner and reconcile the original operation key. Never infer non-commit from a missing response. Replaying the identical original request either finds its committed receipt or attempts the original guarded operation; a changed payload refuses `operation_conflict`.

## Development

```sh
npm ci
npm run release:check
bun run release:check
npm run test:real-data
```

The release gate includes 100% statement, branch, function and line coverage of production sources and release scripts, typecheck, ESLint, docstrings, zero duplicate token blocks, native health, identity/privacy, pack allowlist, production audit, changelog, attestation, packed npm/Bun consumers and disposable behavioral reverts. The coverage runner sets up instrumentation and is the sole script excluded from measurement. CI callers and identity policy follow the fleet scaffold.

Automated npm publication requires the maintainer to configure a GitHub Actions
[trusted publisher](https://docs.npmjs.com/trusted-publishers/) for this repository
with workflow filename `release.yml` and select `npm publish` under **Allowed actions**.
Trusted publishers created after September 3, 2026 default to
`npm stage publish` only. `PM_RELEASE_APPROVED=true` gates daily and manual
releases on `main`. The trusted publisher authorizes the workflow to publish to npm through OIDC.
