import { resolve } from 'node:path';
import { PmClient, normalizeItemId } from '@unbrained/pm-cli/sdk/core';
import { readSettings, fitOutputEnvelope } from '@unbrained/pm-cli/sdk';
import type { ReductionState } from './schema.ts';
import { insist, ReductionRefusal } from './errors.ts';

/** Host-owned capability evidence; method presence alone is insufficient. */
export interface Host {
  /** Already authorized native item lifecycle port; backend selection stays host-owned. */
  client: Pick<PmClient, 'get' | 'create' | 'update' | 'readItemRevision' | 'withExpectedItemRevisions' | 'listAllComplete'> &
    Partial<Pick<PmClient, 'schemaShowStatus'>>;
  /** Conformance assertion supplied by the embedding host. */
  capabilities: { native_item_cas: boolean; create_if_absent: boolean; provider: string };
  /** Host-pinned whole-envelope fitter. */
  fitOutputEnvelope?: typeof fitOutputEnvelope;
  /** Read-only package settings; activation and reads never migrate them. */
  settings?: () => Promise<unknown>;
  /** Normalize native identities using the backend-owned prefix policy. */
  normalizeId?: (id: string) => Promise<string>;
  /** Native prefix for injected hosts without an asynchronous normalizer. */
  idPrefix?: string;
  /** Explicit create-time schema provisioning for directory SDK consumers. */
  prepareCreate?: () => Promise<void>;
  /** Optional trusted immutable-result verifier; absence means reported evidence only. */
  verifyOutcome?: (evidence: unknown) => Promise<string | null>;
  /** Optional observability/crash boundary; never authoritative state. */
  boundary?: (step: string) => Promise<void>;
}
/** Refuse unsupported providers before attempting any storage access. */
export function capable(host: Host): void {
  insist(host.capabilities?.native_item_cas && host.capabilities.create_if_absent, 'backend_unsupported', 'Host lacks certified native CAS or create-if-absent', 'Select a conforming authorized host with native CAS, create-if-absent and complete selected reads');
  const required = ['get', 'create', 'update', 'readItemRevision', 'withExpectedItemRevisions', 'listAllComplete'] as const;
  insist(required.every(method => typeof host.client?.[method] === 'function'), 'backend_unsupported', 'Host lacks a required native SDK method', 'Select a conforming authorized client; capability assertions do not replace native methods');
}
/** Bind a directory tracker through the public SDK; no runtime git dependency. */
export function createDirectoryHost(pmRoot: string, author: string): Host {
  pmRoot = resolve(pmRoot);
  const client = new PmClient({ cwd: pmRoot, pmRoot, author, noExtensions: false });
  const port = persistedSchemaPort(client, true);
  return { client: port, capabilities: { native_item_cas: true, create_if_absent: true, provider: 'directory' }, fitOutputEnvelope,
    /** Normalize owner identities using the backend SDK prefix policy. */
    normalizeId: async id => normalizeItemId(id, (await readSettings(pmRoot)).id_prefix),
    /** Read package-owned policy without changing native tracker settings. */
    settings: async () => (await readSettings(pmRoot) as unknown as Record<string, unknown>).reduce,
    /** Register missing native schema only for explicit creation; never replace peer definitions. */
    prepareCreate: async () => {
      const fields = await client.schemaListFields(); const existing = fields.fields.find(field => field.key === 'reduce_state');
      const registry = await client.schemaList(); const type = [...registry.builtin, ...registry.custom, ...registry.extension].find(entry => entry.name === 'Reduction');
      if (existing) insist(existing.type === 'object', 'invalid_record', 'reduce_state belongs to an incompatible schema');
      if (type) insist(type.folder === 'reductions', 'invalid_record', 'ReductionState belongs to an incompatible type registration');
      if (!existing) await client.schemaAddField('reduce_state', { type: 'object', description: 'Versioned pm-reduce owner state' });
      if (!type) await client.schemaAddType('Reduction', { folder: 'reductions', description: 'Durable ordered-subset reduction' });
    },
  };
}
/** Full authorized owner snapshot and native immutable revision. */
export interface Snapshot {
  /** Canonical native identity. */
  id: string;
  /** Current canonical item hash. */
  revision: string;
  /** Strictly validated native custom field. */
  state: ReductionState;
}

/** Translate the one extension-field assignment for a native persisted project-schema route. */
function nativeOptions<T extends { field?: string[] }>(options: T | undefined): Omit<T, 'field'> & { reduceState?: unknown } {
  const { field, ...rest } = options ?? {} as T;
  if (field === undefined) return rest;
  insist(field.length === 1 && field[0].startsWith('reduce_state='), 'invalid_input', 'Directory adapter only accepts its owned custom field');
  let reduceState: unknown;
  try { reduceState = JSON.parse(field[0].slice('reduce_state='.length)) as unknown; } catch { throw new ReductionRefusal('invalid_input', 'Malformed reduce_state JSON'); }
  insist(reduceState !== null && typeof reduceState === 'object' && !Array.isArray(reduceState), 'invalid_input', 'reduce_state must be a JSON object');
  return { ...rest, reduceState };
}

/** Adapt native project-schema routing while retaining the SDK client revision scope. */
export function persistedSchemaPort(client: PmClient, dynamic = false): Host['client'] {
  /** Select the native option route from actual project schema without provisioning on reads. */
  async function route<T extends { field?: string[] }>(options: T | undefined) {
    const usePersisted = !dynamic || (await client.schemaListFields()).fields.some(field => field.key === 'reduce_state');
    return usePersisted ? nativeOptions(options) : options;
  }
  const port: Host['client'] = {
    get: client.get.bind(client), readItemRevision: client.readItemRevision.bind(client), withExpectedItemRevisions: client.withExpectedItemRevisions.bind(client), listAllComplete: client.listAllComplete.bind(client),
    schemaShowStatus: client.schemaShowStatus?.bind(client),
    /** Route a project-schema custom field through its declared SDK option. */
    create: async options => client.create(await route(options)),
    /** Preserve native locked update dispatch when using persisted directory schema. */
    update: async (id, options) => client.update(id, await route(options)),
  };
  return port;
}
