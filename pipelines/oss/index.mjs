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
  'blender-mcp',
  'blender-rigify',
  'gltf-transform',
  'meshoptimizer',
  'ktx2-basis',
  'comfyui-flux2-klein-4b',
  'material-maker',
  'comfyui-mochi-1',
  'threejs-webgl',
  'pixijs-2d',
  'godot-mcp',
  'kokoro-webaudio',
]);

const LOCAL_ADAPTER_EXEC = Object.freeze({
  'blender-3d': {
    origin: 'NL',
    command: 'blender --background --python scripts/blender-export-glb.py -- --no-draco',
  },
  'blender-mcp': {
    origin: 'Global',
    command: 'uvx mcp-for-blender',
  },
  'blender-rigify': {
    origin: 'NL',
    command: 'blender --background --python pipelines/oss/rigify_armature.py',
  },
  'gltf-transform': {
    origin: 'Global',
    command: 'gltf-transform optimize game/public/assets/character.glb game/public/assets/character.glb',
  },
  meshoptimizer: {
    origin: 'Global',
    command: 'gltfpack -i game/public/assets/character.glb -o game/public/assets/character.glb',
  },
  'ktx2-basis': {
    origin: 'Global',
    command: 'ktx create --format R8G8B8A8_SRGB texture.png texture.ktx2',
  },
  'comfyui-flux2-klein-4b': {
    origin: 'DE',
    command: 'comfyui-cli run --workflow flux2_klein_4b_pbr.json',
  },
  'material-maker': {
    origin: 'FR',
    command: 'material_maker --export pbr_textures.ptex',
  },
  'comfyui-mochi-1': {
    origin: 'US',
    command: 'comfyui-cli run --workflow mochi_1_cutscene.json',
  },
  'threejs-webgl': {
    origin: 'Global',
    command: 'node scripts/check-stage-budget.mjs',
  },
  'pixijs-2d': {
    origin: 'Global',
    command: 'node scripts/check-2d-stage.mjs',
  },
  'godot-mcp': {
    origin: 'Global',
    command: 'godot --headless --export-release "Linux/X11"',
  },
  'kokoro-webaudio': {
    origin: 'Global',
    command: 'node scripts/synth-sfx.mjs',
  },
  'ltx-2.5': {
    origin: 'IL',
    command: 'comfyui-cli run --workflow ltx_2_5_cutscene.json',
  },
  'fish-audio-drama-3': {
    origin: 'US',
    command: 'node scripts/synth-voice-drama3.mjs',
  },
  'stable-audio-open': {
    origin: 'UK',
    command: 'node scripts/synth-stable-audio.mjs',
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
