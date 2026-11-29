# Pinned Daily Release rollout

This package delegates release execution to pm-ops v2026.11.19 at
`6fa60e56331d0fd831421f2221d46d038d4a2360`. The package uses the pm-ops validator pinned in
`package.json` and explicitly permits empty changelog sections in
generation, checking and release notes. Dependabot covers the SHA through its
root github-actions ecosystem.

Package-owned inputs: `{"reconcile-only":"${{ (github.event_name == 'schedule' && github.event.schedule == '41 * * * *') || inputs.retire-unpublished == true }}","retire-unpublished":"${{ github.event_name == 'workflow_dispatch' && inputs.retire-unpublished == true }}","release-enabled":"${{ github.ref == 'refs/heads/main' && vars.PM_RELEASE_APPROVED == 'true' }}","prepare-script":"release:prepare-runtimes","node-version":"22.19.0"}`. Existing daily schedules
are retained, with canonical hourly reconciliation where scheduled releases exist.

Cross-repository npm OIDC was proven by the merged pm-jira pilot in
[run 43639146392](https://github.com/unbraind/pm-jira/actions/runs/43639146392),
as recorded on [pm-ops #272](https://github.com/unbraind/pm-ops/issues/272#issuecomment-6884325024).
The npm trusted publisher names this package repository and its own release.yml.
The [November 19 publication job](https://github.com/unbraind/pm-reduce/actions/runs/44603579557/job/135841426185) passed the npm OIDC preflight and provenance verification.
Only the orchestrator merges, dispatches and verifies publication.

The caller contracts replace assertions about removed private release implementation.
Implementation behavior belongs to the pinned pm-ops release harness. Package-owned
approval, script and permission contracts remain checked locally.

Track this rollout in [reduce-pm-reduce-release-caller-rollout](../.agents/pm/tasks/reduce-pm-reduce-release-caller-rollout.toon).

Round 2 preserves package changelog and publication checks independently of the
shared release implementation. Obsolete copied-workflow verifiers, planners and
mutation helpers are retired where present; active package hooks remain tested.
Coverage thresholds are unchanged. Package-specific restored tests and exact gate
receipts are recorded in the rollout tracker item.

## Occupied npm version recovered on November 19

Candidate #12 targeted `pm-reduce@2026.11.6` from a protected squash onto a
newer base. Its prepared tarball and the tarball already on npm had different
SHA-256 digests. The registry publication preceded preparation. The old
caller stopped in reconciliation on two main commits. [Candidate #12](https://github.com/unbraind/pm-reduce/pull/12) · [First failure](https://github.com/unbraind/pm-reduce/actions/runs/44537640577/job/135607202342) · [Second failure](https://github.com/unbraind/pm-reduce/actions/runs/44546195607/job/135637302942)

| Tarball | SHA-256 |
| --- | --- |
| Candidate #12 | `49f1f633138937492ea07c02e0f675d8433c884426295f8884fc341a52a0466e` |
| npm 2026.11.6 | `07317b9b5b8d3cd7eb45b5923416a5f444f4b1f9212cf5ce05ae5ace8e2b4f23` |
| Candidate #23 and npm 2026.11.19 | `911b4ca4dd1b0b61f636ba6feabd3e5b77ba34074caa96ca1b99f8ab83731b8a` |

PR #22 adopted pm-ops v2026.11.19, the minimum caller release for this
protected-squash case. Reconciliation retired #12, preserved the occupied
version, and left `v2026.11.06` untagged. The owner reviewed that disposition
on issue #21. [Caller change](https://github.com/unbraind/pm-reduce/pull/22) · [Retirement job](https://github.com/unbraind/pm-reduce/actions/runs/44598499036/job/135823200795) · [Operator review](https://github.com/unbraind/pm-reduce/issues/21#issuecomment-7019974970)

Fresh preparation from `e0efc3ef` selected `2026.11.19`. Candidate #23 passed
the required Node 22, Node 26 and CodeQL checks. The GitHub preparation
artifact and npm tarball matched byte for byte. The signed npm provenance
binds those bytes to the package's main branch at
`921ec79dcb0d7d2f931f4475a5228ac3c08bf3f2` and the pm-ops signer at
`6fa60e56331d0fd831421f2221d46d038d4a2360`. The tag points to that merge,
GitHub published the release, and Bun installed the exact version. [Preparation artifact](https://github.com/unbraind/pm-reduce/actions/runs/44598499036/artifacts/14568100460) · [Candidate checks](https://github.com/unbraind/pm-reduce/pull/23/checks) · [Registry provenance](https://registry.npmjs.org/-/npm/v1/attestations/pm-reduce@2026.11.19) · [GitHub release](https://github.com/unbraind/pm-reduce/releases/tag/v2026.11.19) · [Bun verification](https://github.com/unbraind/pm-reduce/actions/runs/44603579557/job/135843280189)

On recurrence, record the candidate, version, prepared and registry digests,
publication and preparation times, and the reconciliation job.

| Evidence | Operator disposition |
| --- | --- |
| Different bytes demonstrably predate preparation | Report an occupied version. Confirm the shared reconciler retired the owned intent before tracking fresh preparation at an unused version. Preserve the old npm bytes and Git refs. |
| An attempt is recorded and npm still returns 404 | Report an ambiguous attempt. Recheck the journal and registry visibility before any retry. |
| The registry or provenance verifier is unavailable | Report which lookup or verification failed and retain the intent until evidence is available. |
| The digests differ and the publication order or source is unproven | Keep publication and tagging blocked for operator review. |

The [release run](https://github.com/unbraind/pm-reduce/actions/runs/44603579557)
and the [operator's final verification](https://github.com/unbraind/pm-reduce/issues/21#issuecomment-7021262914)
record the completion of this recovery.
