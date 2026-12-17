// SPDX-License-Identifier: Apache-2.0
// Disabled-by-default BYO optional paid creative SaaS adapters.
// Gameia core and every scaffolded character app operate at $0 without enabling any adapter below.
// v1 enforces a fail-closed planning contract; next-session opt-in BYO runtime execution is tracked in issue #12.

const PAID_ADAPTER_DEFS = Object.freeze({
  meshy3d: {
    id: 'meshy3d',
    label: 'Meshy 3D (BYO API Key)',
    defaultEnabled: false,
    replaces: 'blender-3d',
  },
  riveEditor: {
    id: 'riveEditor',
    label: 'Rive Paid Cloud Editor (BYO Seat)',
    defaultEnabled: false,
    replaces: 'rive-oss-runtime',
  },
  elevenLabs: {
    id: 'elevenLabs',
    label: 'ElevenLabs Neural Audio (BYO Key)',
    defaultEnabled: false,
    replaces: 'kokoro-webaudio',
  },
  suno: {
    id: 'suno',
    label: 'Suno Music Generation (BYO Subscription)',
    defaultEnabled: false,
    replaces: 'kokoro-webaudio',
  },
  briaFibo2: {
    id: 'briaFibo2',
    label: 'Bria Fibo 2.0 (2,000 free calls/mo with card, $0.04/call overage, <$2M cap)',
    defaultEnabled: false,
    replaces: 'comfyui-flux2-klein-4b',
  },
});

export function listOptionalPaidAdapters() {
  return Object.values(PAID_ADAPTER_DEFS);
}

/**
 * Fails closed unless caller explicitly opts in with `enabled === true` AND `byoKeyPresent === true`.
 * Secret key values are never accepted or stored in adapter plans.
 */
export function planOptionalPaidRun(adapterId, opts = {}) {
  const def = Object.hasOwn(PAID_ADAPTER_DEFS, adapterId) ? PAID_ADAPTER_DEFS[adapterId] : null;
  if (!def) {
    return { ok: false, enabled: false, error: `Unknown optional adapter "${adapterId}"` };
  }
  if (opts?.enabled !== true) {
    return {
      ok: false,
      enabled: false,
      adapter: def.id,
      fallbackOss: def.replaces,
      error: `${def.label} is disabled by default; use OSS ${def.replaces} or explicitly opt in.`,
    };
  }
  if (opts.byoKeyPresent !== true) {
    return {
      ok: false,
      enabled: false,
      adapter: def.id,
      fallbackOss: def.replaces,
      error: `${def.label} requires user-supplied BYO credentials outside repo/config.`,
    };
  }
  return {
    ok: true,
    enabled: true,
    adapter: def.id,
    fallbackOss: def.replaces,
    dryRun: opts.dryRun !== false,
  };
}
