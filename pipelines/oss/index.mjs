// SPDX-License-Identifier: Apache-2.0
// 100% non-PRC, commercially permissive OSS / open-weight pipeline adapters ($0 default).
// v1 provides deterministic command planning; next-session live local execution bridges are tracked in issue #9.

const ADAPTER_REGISTRY = Object.freeze({
  'blender-3d': {
    id: 'blender-3d',
    stage: 'modeling',
    license: 'GPL-3.0 / Apache-2.0 MCP',
    origin: 'NL',
    command: 'blender --background --python pipelines/oss/blender_bake.py',
    description: 'Procedural 3D mesh modeling and baked <=25k-triangle GLB export via Blender MCP.',
  },
  'blender-rigify': {
    id: 'blender-rigify',
    stage: 'rigging',
    license: 'GPL-3.0',
    origin: 'NL',
    command: 'blender --background --python pipelines/oss/rigify_armature.py',
    description: 'Clean humanoid and creature armature generation using Blender Rigify.',
  },
  'comfyui-flux-schnell': {
    id: 'comfyui-flux-schnell',
    stage: 'textures',
    license: 'GPL-3.0 + Apache-2.0',
    origin: 'DE',
    command: 'comfyui-cli run --workflow flux_schnell_pbr.json',
    description: 'Concept sheets and tileable PBR textures using Apache-2.0 FLUX.1 schnell weights.',
  },
  'shap-e-mit': {
    id: 'shap-e-mit',
    stage: 'text-to-3d',
    license: 'MIT',
    origin: 'US',
    command: 'python3 -m shap_e_export --format glb',
    description: 'Open MIT text-to-3D starter geometry refined through Blender.',
  },
  'threejs-webgl': {
    id: 'threejs-webgl',
    stage: 'web-stage',
    license: 'MIT',
    origin: 'Global',
    command: 'node scripts/check-stage-budget.mjs',
    description: 'Zero-bundler strict-CSP Three.js / WebGL character stage renderer.',
  },
  'godot-mcp': {
    id: 'godot-mcp',
    stage: 'game-engine',
    license: 'MIT',
    origin: 'Global',
    command: 'godot --headless --export-release "Linux/X11"',
    description: 'AI-connected Godot game template export via Godot MCP.',
  },
  bevy: {
    id: 'bevy',
    stage: 'native-ecs',
    license: 'MIT / Apache-2.0',
    origin: 'Global',
    command: 'cargo test --manifest-path ecs/Cargo.toml',
    description: 'Rust ECS game logic module aligned with character-kit-core.',
  },
  'rive-oss-runtime': {
    id: 'rive-oss-runtime',
    stage: 'vector-2d',
    license: 'MIT',
    origin: 'US',
    command: 'node scripts/verify-rive-runtime.mjs',
    description: 'Open-source MIT Rive runtime playback for interactive HUD state machines.',
  },
  'kokoro-webaudio': {
    id: 'kokoro-webaudio',
    stage: 'audio-tts',
    license: 'Apache-2.0',
    origin: 'Global',
    command: 'node scripts/synth-sfx.mjs',
    description: 'Local Kokoro-82M open-weight speech plus zero-asset WebAudio UI synth.',
  },
});

export function listOssAdapters() {
  return Object.values(ADAPTER_REGISTRY);
}

export function planOssPipelineRun(adapterId, params = {}) {
  const adapter = Object.hasOwn(ADAPTER_REGISTRY, adapterId) ? ADAPTER_REGISTRY[adapterId] : null;
  if (!adapter) {
    return { ok: false, error: `Unknown OSS pipeline adapter "${adapterId}"` };
  }
  return {
    ok: true,
    adapter: adapter.id,
    stage: adapter.stage,
    license: adapter.license,
    origin: adapter.origin,
    costUsd: 0,
    command: adapter.command,
    targetSlug: String(params?.slug || 'gameia'),
  };
}
