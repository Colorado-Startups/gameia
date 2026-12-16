// SPDX-License-Identifier: Apache-2.0
// Core Mother Gaia Forge engine built on @colorado-startups/character-kit v1.2.0.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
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
    storeApp: true,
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
    title: def.label ?? id,
    summary: def.summary ?? '',
    defaultTools: Array.isArray(def.defaultTools) ? [...def.defaultTools] : [],
  }));
}

function splitFlowEntries(inner) {
  const parts = [];
  let cur = '';
  let quote = '';
  let escaped = false;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (quote === '"' && ch === '\\' && !escaped) {
      escaped = true;
      cur += ch;
      continue;
    }
    if ((ch === '"' || ch === "'") && !escaped) {
      quote = quote === ch ? '' : (quote || ch);
    }
    escaped = false;
    if (ch === ',' && !quote) {
      if (cur.trim()) parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function parseScalarYamlValue(raw) {
  const trimmed = raw.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    const out = {};
    for (const entry of splitFlowEntries(trimmed.slice(1, -1))) {
      const idx = entry.indexOf(':');
      if (idx <= 0) {
        throw new Error(`Invalid flow YAML entry "${entry}"`);
      }
      const k = entry.slice(0, idx).trim();
      const v = entry.slice(idx + 1).trim();
      out[k] = parseScalarYamlValue(v);
    }
    return out;
  }
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.startsWith('"') ? JSON.parse(trimmed) : trimmed.slice(1, -1);
  }
  return trimmed;
}

const SNAKE_KEY_MAP = {
  repo_owner: 'repoOwner',
  kit_version: 'kitVersion',
  bundle_id_prefix: 'bundleIdPrefix',
  linux_free: 'linuxFree',
  store_app: 'storeApp',
  store_pro: 'storePro',
  store_price_usd: 'storePriceUsd',
  asset_pipelines: 'assetPipelines',
  oss_first: 'ossFirst',
  optional_paid_adapters: 'optionalPaidAdapters',
  rive_editor: 'riveEditor',
  elevenlabs: 'elevenLabs',
  boss_audits: 'bossAudits',
  domain_tools: 'domainTools',
  ai_clients: 'aiClients',
};

function syncStoreProFlag(dist) {
  if (!dist || typeof dist !== 'object') return dist;
  return dist.storeApp !== undefined && dist.storePro === undefined
    ? { ...dist, storePro: dist.storeApp }
    : dist;
}

function mapBlueprintKeys(node) {
  if (Array.isArray(node)) return node.map(mapBlueprintKeys);
  if (!node || typeof node !== 'object') return node;
  const out = {};
  for (const [key, val] of Object.entries(node)) {
    const mapped = SNAKE_KEY_MAP[key] || key;
    out[mapped] = mapBlueprintKeys(val);
  }
  return syncStoreProFlag(out);
}

/**
 * Parses a blueprint file in JSON or `blueprints/<id>.yaml` subset syntax.
 */
export function parseBlueprintText(rawText, fileName = 'blueprint.json') {
  const trimmed = String(rawText ?? '').trim();
  if (!trimmed) {
    throw new Error('Blueprint file is empty');
  }
  if (fileName.endsWith('.json') || trimmed.startsWith('{')) {
    return mapBlueprintKeys(JSON.parse(trimmed));
  }

  const root = {};
  const stack = [{ indent: -1, container: root, parentKey: null, parentObj: null }];
  for (const rawLine of trimmed.split(/\r?\n/)) {
    const commentStripped = rawLine.replace(/^\s*#.*$/, '');
    if (!commentStripped.trim()) continue;
    const indent = commentStripped.match(/^ */)[0].length;
    const line = commentStripped.trim();

    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) {
      stack.pop();
    }
    const top = stack[stack.length - 1];

    if (line.startsWith('- ')) {
      const val = parseScalarYamlValue(line.slice(2));
      if (!Array.isArray(top.container)) {
        if (!top.parentObj || !top.parentKey) {
          throw new Error(`Unexpected list item near "${line}"`);
        }
        const arr = [];
        top.parentObj[top.parentKey] = arr;
        top.container = arr;
      }
      top.container.push(val);
      continue;
    }

    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) {
      throw new Error(`Invalid YAML blueprint line "${line}"`);
    }
    const key = line.slice(0, colonIdx).trim();
    const rest = line.slice(colonIdx + 1).trim();
    if (rest === '') {
      const child = {};
      top.container[key] = child;
      stack.push({ indent, container: child, parentKey: key, parentObj: top.container });
    } else {
      top.container[key] = parseScalarYamlValue(rest);
    }
  }
  return mapBlueprintKeys(root);
}

export function loadBlueprintFile(filePath) {
  const text = readFileSync(filePath, 'utf8');
  return parseBlueprintText(text, filePath);
}

function normalizeStoreAppFiles(bp, rawFiles) {
  if (!rawFiles || typeof rawFiles !== 'object') return rawFiles;
  const snake = bp.id.replace(/-/g, '_');
  const legacyId = `${bp.id}-pro`;
  const canonicalId = `${bp.id}-app`;
  const legacyLib = `${snake}_pro_lib`;
  const canonicalLib = `${snake}_app_lib`;
  const out = { ...rawFiles };

  if (typeof out['package.json'] === 'string') {
    const pkg = JSON.parse(out['package.json']);
    if (pkg.name === legacyId) pkg.name = canonicalId;
    out['package.json'] = `${JSON.stringify(pkg, null, 2)}\n`;
  }
  if (typeof out['app/src-tauri/Cargo.toml'] === 'string') {
    out['app/src-tauri/Cargo.toml'] = out['app/src-tauri/Cargo.toml']
      .replace(`name = "${legacyId}"`, `name = "${canonicalId}"`)
      .replace(`name = "${legacyLib}"`, `name = "${canonicalLib}"`);
  }
  if (typeof out['app/src-tauri/src/main.rs'] === 'string') {
    out['app/src-tauri/src/main.rs'] = out['app/src-tauri/src/main.rs']
      .replace(`${legacyLib}::run()`, `${canonicalLib}::run()`);
  }
  if (typeof out['app/src-tauri/windows/AppxManifest.xml'] === 'string') {
    out['app/src-tauri/windows/AppxManifest.xml'] = out['app/src-tauri/windows/AppxManifest.xml']
      .replace(`Executable="${legacyId}.exe"`, `Executable="${canonicalId}.exe"`);
  }
  if (typeof out['app/test/store.test.mjs'] === 'string') {
    out['app/test/store.test.mjs'] = out['app/test/store.test.mjs']
      .replaceAll(`test('${legacyId} `, `test('${canonicalId} `);
  }
  return out;
}

export function forgeCharacterApp(input) {
  const normalizedInput = input && typeof input === 'object' && input.distribution
    ? { ...input, distribution: syncStoreProFlag(input.distribution) }
    : input;
  const checked = validateBlueprint(normalizedInput);
  if (!checked.ok) {
    return { ok: false, errors: checked.errors, blueprint: null, engineFiles: null, storeAppFiles: null, storeProFiles: null };
  }
  const scaffold = scaffoldCharacterApp(checked.blueprint);
  if (!scaffold.ok) {
    return { ok: false, errors: scaffold.errors ?? ['Scaffold generation failed'], blueprint: checked.blueprint, engineFiles: null, storeAppFiles: null, storeProFiles: null };
  }

  const cspCheck = assertStrictCspHtml(scaffold.engineFiles['game/public/index.html']);
  const stageGlb = buildMinimalGlb({ name: checked.blueprint.name });
  const glbCheck = validateGlbBuffer(stageGlb);
  const storeAppFiles = normalizeStoreAppFiles(checked.blueprint, scaffold.storeAppFiles ?? scaffold.storeProFiles);
  const blueprintYamlKey = `blueprints/${checked.blueprint.id}.yaml`;
  const normalizedEngineFiles = { ...scaffold.engineFiles };
  if (typeof normalizedEngineFiles[blueprintYamlKey] === 'string') {
    normalizedEngineFiles[blueprintYamlKey] = normalizedEngineFiles[blueprintYamlKey].replace(/^  store_pro: /m, '  store_app: ');
  }
  const blueprintYaml = generateBlueprintYaml(checked.blueprint).replace(/^  store_pro: /m, '  store_app: ');

  return {
    ok: cspCheck.ok && glbCheck.ok,
    errors: [...cspCheck.errors, ...glbCheck.errors],
    blueprint: checked.blueprint,
    blueprintYaml,
    engineFiles: {
      ...normalizedEngineFiles,
      'game/public/assets/character.glb': stageGlb,
    },
    storeAppFiles,
    storeProFiles: storeAppFiles,
    metrics: {
      engineFileCount: Object.keys(scaffold.engineFiles).length + 1,
      storeFileCount: Object.keys(storeAppFiles || {}).length,
      stageGlbBytes: stageGlb.length,
      ossPipelineCount: checked.blueprint.assetPipelines.models.length,
    },
  };
}

export function selfBootstrapGameia() {
  return forgeCharacterApp(GAMEIA_BLUEPRINT_INPUT);
}

export function writeFileMap(baseDir, fileMap) {
  const root = resolve(baseDir);
  let count = 0;
  for (const [relPath, content] of Object.entries(fileMap)) {
    const absPath = resolve(root, relPath);
    const rel = relative(root, absPath);
    if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
      throw new Error(`Refusing path escape outside ${root}: ${relPath}`);
    }
    mkdirSync(dirname(absPath), { recursive: true });
    writeFileSync(absPath, content);
    count += 1;
  }
  return count;
}

function assertSafeWorkspaceTargets(engineDir, storeDir, storePackageName) {
  if (existsSync(join(engineDir, 'product.lock'))) {
    throw new Error(`Refusing workspace collision: ${engineDir} already holds a Store companion (product.lock)`);
  }
  if (!storeDir) return;
  if (existsSync(join(storeDir, 'blueprints'))) {
    throw new Error(`Refusing workspace collision: ${storeDir} already holds an engine workspace (blueprints/)`);
  }
  const storePkgPath = join(storeDir, 'package.json');
  if (existsSync(storePkgPath)) {
    const existing = JSON.parse(readFileSync(storePkgPath, 'utf8'));
    if (existing?.name && existing.name !== storePackageName) {
      throw new Error(`Refusing workspace collision: ${storeDir} belongs to package "${existing.name}"`);
    }
  }
}

export function writeForgedWorkspace(forged, opts = {}) {
  if (!forged?.ok || !forged.engineFiles) {
    throw new Error('Cannot write failed forge output');
  }
  const outRoot = resolve(opts.outDir || join(process.cwd(), 'dist', forged.blueprint.id));
  const engineDir = join(outRoot, forged.blueprint.id);
  const storeFiles = forged.storeAppFiles ?? forged.storeProFiles;
  const writeStore = opts.withStore !== false && Boolean(storeFiles) && Object.keys(storeFiles).length > 0;
  const storeDir = writeStore ? join(outRoot, `${forged.blueprint.id}-app`) : null;
  assertSafeWorkspaceTargets(engineDir, storeDir, `${forged.blueprint.id}-app`);

  const engineWritten = writeFileMap(engineDir, forged.engineFiles);
  const storeWritten = writeStore ? writeFileMap(storeDir, storeFiles) : 0;
  return { outRoot, engineDir, storeDir, engineWritten, storeWritten };
}
