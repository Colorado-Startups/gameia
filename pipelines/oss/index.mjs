// SPDX-License-Identifier: Apache-2.0
// 100% non-PRC, commercially permissive OSS / open-weight pipeline adapters ($0 default).
// Backed by @colorado-startups/character-kit/registry (OSS_CREATIVE_STACK).
// v1 provides deterministic command planning; next-session live local execution bridges are tracked in issue #9.

import {
  OSS_CREATIVE_STACK,
  getOssTool,
  validateOssModelList,
} from '@colorado-startups/character-kit/registry';

const DEFAULT_GAMEIA_OSS_MODELS = Object.freeze([
  'blender-3d',
  'blender-rigify',
  'comfyui-flux-schnell',
  'shap-e-mit',
  'threejs-webgl',
  'godot-mcp',
  'bevy',
  'rive-oss-runtime',
  'kokoro-webaudio',
]);

const LOCAL_ADAPTER_EXEC = Object.freeze({
  'blender-3d': {
    origin: 'NL',
    command: 'blender --background --python pipelines/oss/blender_bake.py',
  },
  'blender-rigify': {
    origin: 'NL',
    command: 'blender --background --python pipelines/oss/rigify_armature.py',
  },
  'comfyui-flux-schnell': {
    origin: 'DE',
    command: 'comfyui-cli run --workflow flux_schnell_pbr.json',
  },
  'shap-e-mit': {
    origin: 'US',
    command: 'python3 -m shap_e_export --format glb',
  },
  'threejs-webgl': {
    origin: 'Global',
    command: 'node scripts/check-stage-budget.mjs',
  },
  'godot-mcp': {
    origin: 'Global',
    command: 'godot --headless --export-release "Linux/X11"',
  },
  bevy: {
    origin: 'Global',
    command: 'cargo test --manifest-path ecs/Cargo.toml',
  },
  'rive-oss-runtime': {
    origin: 'US',
    command: 'node scripts/verify-rive-runtime.mjs',
  },
  'kokoro-webaudio': {
    origin: 'Global',
    command: 'node scripts/synth-sfx.mjs',
  },
});

const DOMAIN_NAMES = new Map(
  OSS_CREATIVE_STACK.domains.map((domain) => [domain.id, domain.name]),
);

function toAdapterRecord(tool) {
  const execMeta = Object.hasOwn(LOCAL_ADAPTER_EXEC, tool.id)
    ? LOCAL_ADAPTER_EXEC[tool.id]
    : { origin: 'Global', command: null };
  return Object.freeze({
    id: tool.id,
    name: tool.name,
    domain: tool.domain,
    stage: DOMAIN_NAMES.get(tool.domain) ?? tool.domain,
    license: tool.license,
    origin: execMeta.origin,
    costUsd: tool.costUsd,
    commercialUse: tool.commercialUse,
    docUrl: tool.docUrl,
    command: execMeta.command,
    description: tool.summary,
  });
}

const DEFAULT_ADAPTERS = Object.freeze(
  validateOssModelList(DEFAULT_GAMEIA_OSS_MODELS).map((tool) => toAdapterRecord(getOssTool(tool.id) ?? tool)),
);

export function listOssAdapters() {
  return [...DEFAULT_ADAPTERS];
}

export function planOssPipelineRun(adapterId, params = {}) {
  const rawId = typeof adapterId === 'string' ? adapterId : '';
  let validatedTool;
  try {
    [validatedTool] = validateOssModelList([rawId], {
      allowCommunityCapped: Boolean(params?.allowCommunityCapped),
    });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : `Unknown OSS pipeline adapter "${adapterId}"`,
    };
  }
  const tool = getOssTool(validatedTool.id);
  if (!tool) {
    return { ok: false, error: `Unknown OSS pipeline adapter "${adapterId}"` };
  }
  const adapter = toAdapterRecord(tool);
  return {
    ok: true,
    adapter: adapter.id,
    name: adapter.name,
    domain: adapter.domain,
    stage: adapter.stage,
    license: adapter.license,
    origin: adapter.origin,
    costUsd: adapter.costUsd,
    docUrl: adapter.docUrl,
    command: adapter.command,
    targetSlug: String(params?.slug || 'gameia'),
  };
}
