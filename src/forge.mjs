// SPDX-License-Identifier: Apache-2.0
// Core Mother Gaia Forge engine built on @colorado-startups/character-kit v1.2.0.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import {
  generateBlueprintYaml,
  scaffoldCharacterApp,
  STARTER_ARCHETYPES,
  validateBlueprint,
} from '@colorado-startups/character-kit/scaffold';
import {
  assertStrictCspHtml,
  buildMinimalGlb,
  validateGlbBuffer,
} from '@colorado-startups/character-kit/game';

export const GAMEIA_BLUEPRINT_INPUT = Object.freeze({
  id: 'gameia',
  name: 'Gameia',
  pronunciation: 'ga-MAY-uh',
  tagline: 'Mother Gaia character app factory building 3D AI-connected games on Cloudflare and GitHub.',
  archetype: 'custom',
  repoOwner: 'Colorado-Startups',
  kitVersion: '1.2.0',
  bundleIdPrefix: 'org.coloradostartups',
  disclosure:
    'Gameia is an open-source AI agent character app studio. Verify generated repos, Workers, and game logic before deploying.',
  distribution: {
    linuxFree: true,
    storePro: true,
    storePriceUsd: 99,
  },
  assetPipelines: {
    ossFirst: true,
    models: [
      'blender-3d',
      'blender-rigify',
      'comfyui-flux-schnell',
      'shap-e-mit',
      'threejs-webgl',
      'godot-mcp',
      'bevy',
      'rive-oss-runtime',
      'kokoro-webaudio',
    ],
    optionalPaidAdapters: {
      meshy3d: false,
      riveEditor: false,
      elevenLabs: false,
      suno: false,
    },
  },
  domainTools: [
    'gameia_list_archetypes',
    'gameia_validate_blueprint',
    'gameia_forge_app',
    'gameia_pipeline_status',
  ],
});

export const OSS_PIPELINE_MATRIX = Object.freeze([
  { id: 'blender-3d', stage: '3D Modeling & Bake', license: 'GPL-3.0 / Apache-2.0 MCP', origin: 'NL (Non-PRC)', defaultEnabled: true },
  { id: 'blender-rigify', stage: 'Rigging & Skinning', license: 'GPL-3.0', origin: 'NL (Non-PRC)', defaultEnabled: true },
  { id: 'comfyui-flux-schnell', stage: 'Concept & Textures', license: 'GPL-3.0 + Apache-2.0', origin: 'DE / OSS (Non-PRC)', defaultEnabled: true },
  { id: 'shap-e-mit', stage: 'Text/Image to Mesh', license: 'MIT', origin: 'US (Non-PRC)', defaultEnabled: true },
  { id: 'threejs-webgl', stage: 'Web Stage Viewport', license: 'MIT', origin: 'US / Global (Non-PRC)', defaultEnabled: true },
  { id: 'godot-mcp', stage: 'Game Engine Export', license: 'MIT', origin: 'Global (Non-PRC)', defaultEnabled: true },
  { id: 'bevy', stage: 'Native Rust ECS Stage', license: 'MIT / Apache-2.0', origin: 'Global (Non-PRC)', defaultEnabled: true },
  { id: 'rive-oss-runtime', stage: '2D Vector Playback', license: 'MIT', origin: 'US (Non-PRC)', defaultEnabled: true },
  { id: 'kokoro-webaudio', stage: 'Voice & Procedural Synth', license: 'Apache-2.0 / WebAudio', origin: 'Global (Non-PRC)', defaultEnabled: true },
]);

export const OPTIONAL_PAID_ADAPTERS = Object.freeze([
  { id: 'meshy3d', stage: 'Mesh SaaS (BYO Key)', billing: 'Optional paid credit', defaultEnabled: false },
  { id: 'riveEditor', stage: 'Pro Cloud Editor', billing: 'Optional SaaS seat', defaultEnabled: false },
  { id: 'elevenLabs', stage: 'Neural Voice API', billing: 'Optional metered API', defaultEnabled: false },
  { id: 'suno', stage: 'Cloud Soundtrack API', billing: 'Optional subscription', defaultEnabled: false },
]);

export function loadArchetypes() {
  return Object.entries(STARTER_ARCHETYPES).map(([id, def]) => ({
    id,
    title: def.title ?? id,
    summary: def.summary ?? '',
    quests: def.quests ?? [],
    bossAudits: def.bossAudits ?? [],
  }));
}

export function forgeCharacterApp(input) {
  const checked = validateBlueprint(input);
  if (!checked.ok) {
    return { ok: false, errors: checked.errors, blueprint: null, engineFiles: null, storeProFiles: null };
  }
  const scaffold = scaffoldCharacterApp(checked.blueprint);
  if (!scaffold.ok) {
    return { ok: false, errors: scaffold.errors ?? ['Scaffold generation failed'], blueprint: checked.blueprint, engineFiles: null, storeProFiles: null };
  }

  const cspCheck = assertStrictCspHtml(scaffold.engineFiles['game/public/index.html']);
  const stageGlb = buildMinimalGlb({ name: checked.blueprint.name });
  const glbCheck = validateGlbBuffer(stageGlb);

  return {
    ok: cspCheck.ok && glbCheck.ok,
    errors: [...cspCheck.errors, ...glbCheck.errors],
    blueprint: checked.blueprint,
    blueprintYaml: generateBlueprintYaml(checked.blueprint),
    engineFiles: {
      ...scaffold.engineFiles,
      'game/public/assets/character.glb': stageGlb,
    },
    storeProFiles: scaffold.storeProFiles,
    metrics: {
      engineFileCount: Object.keys(scaffold.engineFiles).length + 1,
      storeFileCount: Object.keys(scaffold.storeProFiles).length,
      stageGlbBytes: stageGlb.length,
      ossPipelineCount: checked.blueprint.assetPipelines.models.length,
    },
  };
}

export function selfBootstrapGameia() {
  return forgeCharacterApp(GAMEIA_BLUEPRINT_INPUT);
}

function writeFileMap(baseDir, fileMap) {
  const root = resolve(baseDir);
  let count = 0;
  for (const [relPath, content] of Object.entries(fileMap)) {
    const absPath = resolve(root, relPath);
    if (!absPath.startsWith(`${root}/`)) {
      throw new Error(`Refusing path escape outside ${root}: ${relPath}`);
    }
    mkdirSync(dirname(absPath), { recursive: true });
    writeFileSync(absPath, content);
    count += 1;
  }
  return count;
}

export function writeForgedWorkspace(forged, opts = {}) {
  if (!forged?.ok || !forged.engineFiles) {
    throw new Error('Cannot write failed forge output');
  }
  const outRoot = resolve(opts.outDir || join(process.cwd(), 'dist', forged.blueprint.id));
  const engineDir = join(outRoot, forged.blueprint.id);
  const engineWritten = writeFileMap(engineDir, forged.engineFiles);
  let storeWritten = 0;
  let storeDir = null;
  if (opts.withStore !== false && forged.storeProFiles) {
    storeDir = join(outRoot, `${forged.blueprint.id}-pro`);
    storeWritten = writeFileMap(storeDir, forged.storeProFiles);
  }
  return { outRoot, engineDir, storeDir, engineWritten, storeWritten };
}
