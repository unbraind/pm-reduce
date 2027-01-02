# Changelog

## 2027.1.2 - 2027-01-02

### Security

- Use a patched glob in the coverage tool ([reduce-glob-15](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/chores/reduce-glob-15.toon))

### Dependencies

- Bump unbraind/pm-github/.github/workflows/pm-github-sync.yml ([#118](https://github.com/unbraind/pm-reduce/pull/118))
- Bump unbraind/pm-ops/.github/workflows/daily-release.yml ([#119](https://github.com/unbraind/pm-reduce/pull/119))

## 2027.1.1 - 2027-01-01

### Dependencies

- Bump the pm-toolchain group across 1 directory with 2 updates ([#115](https://github.com/unbraind/pm-reduce/pull/115))
- Bump jscpd ([#116](https://github.com/unbraind/pm-reduce/pull/116))
- Bump tar and @unbrained/pm-cli ([#114](https://github.com/unbraind/pm-reduce/pull/114))

## 2026.12.31 - 2026-12-31

### Dependencies

- Bump the pm-toolchain group with 2 updates ([#112](https://github.com/unbraind/pm-reduce/pull/112))

## 2026.12.30 - 2026-12-30

### Fixed

- The coverage gate breaks the daily release on Node 22.19 ([reduce-coverage-gate-node-22](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/issues/reduce-coverage-gate-node-22.toon))
- Make the first pm-reduce session work ([reduce-first-use](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/issues/reduce-first-use.toon))
- Verify unbundled canonical release tags under coverage CI ([reduce-coverage-ci-provenance](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/issues/reduce-coverage-ci-provenance.toon))

### Other

- Cover the release scripts in the coverage gate ([reduce-release-script-coverage](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/tasks/reduce-release-script-coverage.toon))

### Dependencies

- Bump minimatch from 11.0.12 to 11.0.31 ([#108](https://github.com/unbraind/pm-reduce/pull/108))
- Bump the pm-toolchain group with 2 updates ([#106](https://github.com/unbraind/pm-reduce/pull/106))

## 2026.12.29 - 2026-12-29

### Other

- Explain every option of pm-reduce in its help ([reduce-pm-reduce-option-help](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/tasks/reduce-pm-reduce-option-help.toon))

## 2026.12.28 - 2026-12-28

### Other

- Merge tracker files of parallel branches without conflicts ([reduce-merge-drivers](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/chores/reduce-merge-drivers.toon))

## 2026.12.27 - 2026-12-27

### Added

- reduce packet returns as many observations as fit the token budget ([reduce-packet-fits-budget](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/features/reduce-packet-fits-budget.toon))

## 2026.12.26 - 2026-12-26

### Security

- Resolve the glob dev dependency audit advisory ([reduce-dev-glob-audit](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/chores/reduce-dev-glob-audit.toon)) (recorded late, declared release v2026.12.13)

### Other

- Adopt the released reusable Daily Release caller ([reduce-pm-reduce-release-caller-rollout](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/tasks/reduce-pm-reduce-release-caller-rollout.toon)) (recorded late, declared release v2026.11.06)
- Use the unbrained commit identity ([reduce-pm-reduce-identity-unbrained](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/chores/reduce-pm-reduce-identity-unbrained.toon)) (recorded late, declared release v2026.11.19)

### Dependencies

- Bump pm-changelog from 2026.12.21 to 2026.12.25 and @unbrained/pm-cli from 2026.12.20 to 2026.12.25 and pm-ops from 2026.12.23 to 2026.12.25 in the pm-toolchain group ([#96](https://github.com/unbraind/pm-reduce/pull/96))
- Bump unbraind/pm-github/.github/workflows/pm-github-sync.yml ([#95](https://github.com/unbraind/pm-reduce/pull/95))

## 2026.12.25 - 2026-12-25

### Dependencies

- Bump the pm-toolchain group with 2 updates ([#93](https://github.com/unbraind/pm-reduce/pull/93))

## 2026.12.24 - 2026-12-24

### Fixed

- Authenticate CI release lookups and continue merged releases from their tag ([reduce-pm-reduce-ci-token-continuation](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/issues/reduce-pm-reduce-ci-token-continuation.toon))

### Other

- Authenticate the release tag lookup in CI ([reduce-ci-token](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/tasks/reduce-ci-token.toon))

### Dependencies

- Bump pm-changelog ([#91](https://github.com/unbraind/pm-reduce/pull/91))
- Bump the dependencies group across 1 directory with 3 updates ([#87](https://github.com/unbraind/pm-reduce/pull/87))

## 2026.12.23 - 2026-12-23

### Dependencies

- Bump the pm-toolchain group with 2 updates ([#86](https://github.com/unbraind/pm-reduce/pull/86))

## 2026.12.22 - 2026-12-22

### Dependencies

- Bump unbraind/pm-ops/.github/workflows/daily-release.yml ([#33](https://github.com/unbraind/pm-reduce/pull/33))

## 2026.12.21 - 2026-12-21

### Dependencies

- Bump the pm-toolchain group with 3 updates ([#82](https://github.com/unbraind/pm-reduce/pull/82))

## 2026.12.19 - 2026-12-19

### Dependencies

- Bump the codeql-action group with 2 updates ([#77](https://github.com/unbraind/pm-reduce/pull/77))
- Bump unbraind/pm-github/.github/workflows/pm-github-sync.yml ([#78](https://github.com/unbraind/pm-reduce/pull/78))
- Bump the pm-toolchain group with 3 updates ([#79](https://github.com/unbraind/pm-reduce/pull/79))
- Bump the dependencies group with 2 updates ([#80](https://github.com/unbraind/pm-reduce/pull/80))

## 2026.12.18 - 2026-12-18

### Dependencies

- Bump pm-ops ([#75](https://github.com/unbraind/pm-reduce/pull/75))

## 2026.12.17 - 2026-12-17

### Dependencies

- Bump pm-ops ([#73](https://github.com/unbraind/pm-reduce/pull/73))

## 2026.12.16 - 2026-12-16

### Dependencies

- Bump the pm-toolchain group with 2 updates ([#70](https://github.com/unbraind/pm-reduce/pull/70))
- Bump eslint ([#71](https://github.com/unbraind/pm-reduce/pull/71))

## 2026.12.15 - 2026-12-15

### Other

- Restore published changelog corrections ([reduce-restore-published-sections-1214](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/chores/reduce-restore-published-sections-1214.toon))

### Dependencies

- Bump the dependencies group with 3 updates ([#68](https://github.com/unbraind/pm-reduce/pull/68))

## 2026.12.14 - 2026-12-14

No changes.

## 2026.12.13 - 2026-12-13

### Security

- Clear the moderate glob advisories in the development dependency graph ([reduce-ntp0](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/tasks/reduce-ntp0.toon))

### Other

- Restore the first npm release tag and changelog section ([reduce-first-release-tag-1213](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/chores/reduce-first-release-tag-1213.toon))

## 2026.12.11 - 2026-12-11

### Fixed

- Release-attestation test depends on the installed pm-ops snapshot's tags ([reduce-attestation-fixture-50](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/issues/reduce-attestation-fixture-50.toon))

### Dependencies

- Bump unbraind/pm-github/.github/workflows/pm-github-sync.yml ([#54](https://github.com/unbraind/pm-reduce/pull/54))
- Bump actions/setup-node from 7.1.0 to 7.2.0 ([#55](https://github.com/unbraind/pm-reduce/pull/55))
- Bump the pm-toolchain group across 1 directory with 3 updates ([#41](https://github.com/unbraind/pm-reduce/pull/41))

## 2026.12.7 - 2026-12-07

### Dependencies

- Bump the dependencies group with 3 updates ([#48](https://github.com/unbraind/pm-reduce/pull/48))

## 2026.12.5 - 2026-12-05

### Dependencies

- Bump unbraind/pm-github/.github/workflows/pm-github-sync.yml from 2026.11.25 to 2026.11.29 in the pm-github-workflows group ([#46](https://github.com/unbraind/pm-reduce/pull/46))

## 2026.12.4 - 2026-12-04

### Dependencies

- Bump cross-spawn from 7.0.6 to 7.1.2 ([#44](https://github.com/unbraind/pm-reduce/pull/44))

## 2026.12.3 - 2026-12-03

No changes.

## 2026.11.24 - 2026-11-24

### Fixed

- Daily Release is stuck on an already occupied pm-reduce@2026.11.6 coordinate ([reduce-github-55bfd1eb0472-21](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/issues/reduce-github-55bfd1eb0472-21.toon))

### Other

- Adopt pm-cli 2026.11.24 host-aligned SDK behaviour ([reduce-sdk-1122](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/chores/reduce-sdk-1122.toon))

### Dependencies

- Bump the dependencies group with 2 updates ([#39](https://github.com/unbraind/pm-reduce/pull/39))
- Bump the codeql-action group with 2 updates ([#35](https://github.com/unbraind/pm-reduce/pull/35))
- Bump the codeql-action group with 2 updates ([#32](https://github.com/unbraind/pm-reduce/pull/32))
- Bump @babel/parser ([#29](https://github.com/unbraind/pm-reduce/pull/29))

## 2026.11.23 - 2026-11-23

### Dependencies

- Bump unbraind/pm-github/.github/workflows/pm-github-sync.yml ([#26](https://github.com/unbraind/pm-reduce/pull/26))

## 2026.11.20 - 2026-11-20

No changes.

## 2026.11.19 - 2026-11-19

### Added

- Durable native reduction protocol and bounded CLI SDK ([reduce-protocol](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/features/reduce-protocol.toon))
- Ordered ddmin kernel and strict certificate checker ([reduce-kernel](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/features/reduce-kernel.toon))
- Public reproduction evidence and first release certification ([reduce-proof](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/features/reduce-proof.toon))

### Other

- Close delivered items and return idle in-progress items to open (2026-11-14 sweep) ([reduce-pm-reduce-sweep-1114](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/chores/reduce-pm-reduce-sweep-1114.toon))
- Deliver durable failure-input reduction ([reduce-release](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/epics/reduce-release.toon))
- Apply Fleet CI v2 quick PR and deep tiers ([reduce-ci-v2](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/tasks/reduce-ci-v2.toon))

### Dependencies

- Bump eslint ([#16](https://github.com/unbraind/pm-reduce/pull/16))
- Bump @unbrained/pm-cli ([#15](https://github.com/unbraind/pm-reduce/pull/15))
- Bump the pm-toolchain group with 2 updates ([#13](https://github.com/unbraind/pm-reduce/pull/13))
- Bump the dependencies group with 2 updates ([#14](https://github.com/unbraind/pm-reduce/pull/14))
- Bump the pm-toolchain group with 2 updates ([#7](https://github.com/unbraind/pm-reduce/pull/7))
- Bump the dependencies group across 1 directory with 3 updates ([#6](https://github.com/unbraind/pm-reduce/pull/6))
- Bump the pm-toolchain group across 1 directory with 3 updates ([#5](https://github.com/unbraind/pm-reduce/pull/5))
- Bump the codeql-action group across 1 directory with 2 updates ([#3](https://github.com/unbraind/pm-reduce/pull/3))
- Bump unbraind/pm-github/.github/workflows/pm-github-sync.yml ([#4](https://github.com/unbraind/pm-reduce/pull/4))

## 2026.11.6 - 2026-11-06

### Added

- Durable native reduction protocol and bounded CLI SDK ([reduce-protocol](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/features/reduce-protocol.toon))
- Ordered ddmin kernel and strict certificate checker ([reduce-kernel](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/features/reduce-kernel.toon))
- Public reproduction evidence and first release certification ([reduce-proof](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/features/reduce-proof.toon))

### Other

- Close delivered items and return idle in-progress items to open (2026-11-14 sweep) ([reduce-pm-reduce-sweep-1114](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/chores/reduce-pm-reduce-sweep-1114.toon))
- Deliver durable failure-input reduction ([reduce-release](https://github.com/unbraind/pm-reduce/blob/main/.agents/pm/epics/reduce-release.toon))
