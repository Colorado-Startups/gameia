// SPDX-License-Identifier: Apache-2.0
// Core Mother Gaia Forge engine built on @colorado-startups/character-kit v1.4.0.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import {
  DEFAULT_OSS_MODEL_IDS,
  OPTIONAL_PAID_ADAPTERS as REGISTRY_OPTIONAL_PAID_ADAPTERS,
  OSS_CREATIVE_STACK,
  getOssTool,
  validateOssModelList,
} from '@colorado-startups/character-kit/registry';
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
  kitVersion: '1.4.0',
  bundleIdPrefix: 'org.coloradostartups',
  disclosure:
    'Gameia is an open-source AI agent character app studio. Verify generated repos, Workers, and game logic before deploying.',
  distribution: {
    linuxFree: true,
    storeApp: true,
    storePriceUsd: 99,
  },
  assetPipelines: {
    ossFirst: true,
    models: [...DEFAULT_OSS_MODEL_IDS],
    optionalPaidAdapters: {
      meshy3d: false,
      riveEditor: false,
      elevenLabs: false,
      suno: false,
      briaFibo2: false,
    },
  },
  workersAi: {
    enabled: false,
    binding: 'AI',
  },
  domainTools: [
    'gameia_list_archetypes',
    'gameia_validate_blueprint',
    'gameia_forge_app',
    'gameia_pipeline_status',
  ],
});

const OSS_ORIGIN_LABELS = Object.freeze({
  'blender-3d': 'NL (Non-PRC)',
  'blender-mcp': 'Global / Blender (Non-PRC)',
  'blender-rigify': 'NL (Non-PRC)',
  'gltf-transform': 'Global / MIT (Non-PRC)',
  meshoptimizer: 'Global / MIT (Non-PRC)',
  'ktx2-basis': 'Global / Apache-2.0 (Non-PRC)',
  'comfyui-flux2-klein-4b': 'DE / Apache-2.0 (Non-PRC)',
  'material-maker': 'FR / MIT (Non-PRC)',
  'comfyui-mochi-1': 'US / Apache-2.0 (Non-PRC)',
  'threejs-webgl': 'US / Global (Non-PRC)',
  'pixijs-2d': 'Global / MIT (Non-PRC)',
  'godot-mcp': 'Global (Non-PRC)',
  'kokoro-webaudio': 'Global (Non-PRC)',
});

const PAID_ADAPTER_BILLING = Object.freeze({
  meshy3d: 'Optional paid credit',
  riveEditor: 'Optional SaaS seat',
  elevenLabs: 'Optional metered API',
  suno: 'Optional subscription',
  briaFibo2: '2,000 free calls/mo with card ($0.04/call overage, <$2M cap)',
});

const OSS_DOMAIN_MAP = new Map(
  OSS_CREATIVE_STACK.domains.map((domain) => [domain.id, domain]),
);

export const OSS_PIPELINE_MATRIX = Object.freeze(
  validateOssModelList(GAMEIA_BLUEPRINT_INPUT.assetPipelines.models).map((validated) => {
    const tool = getOssTool(validated.id) ?? validated;
    const domain = OSS_DOMAIN_MAP.get(tool.domain);
    return Object.freeze({
      id: tool.id,
      name: tool.name,
      domain: tool.domain,
      stage: domain?.name ?? tool.domain,
      license: tool.license,
      origin: OSS_ORIGIN_LABELS[tool.id] ?? 'Global (Non-PRC)',
      docUrl: tool.docUrl,
      costUsd: tool.costUsd,
      defaultEnabled: true,
    });
  }),
);

export const OPTIONAL_PAID_ADAPTERS = Object.freeze(
  Object.values(REGISTRY_OPTIONAL_PAID_ADAPTERS).map((adapter) => {
    const domain = OSS_DOMAIN_MAP.get(adapter.domain);
    return Object.freeze({
      id: adapter.id,
      name: adapter.name,
      domain: adapter.domain,
      stage: domain?.name ?? adapter.domain,
      billing: PAID_ADAPTER_BILLING[adapter.id] ?? 'Optional paid',
      ossDefaultIds: adapter.ossDefaultIds,
      docUrl: adapter.docUrl,
      defaultEnabled: adapter.enabledByDefault,
    });
  }),
);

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
  bria_fibo2: 'briaFibo2',
  workers_ai: 'workersAi',
  text_model: 'textModel',
  embedding_model: 'embeddingModel',
  image_model: 'imageModel',
  asr_model: 'asrModel',
  boss_audits: 'bossAudits',
  domain_tools: 'domainTools',
  ai_clients: 'aiClients',
};

function mapBlueprintKeys(node) {
  if (Array.isArray(node)) return node.map(mapBlueprintKeys);
  if (!node || typeof node !== 'object') return node;
  const out = {};
  for (const [key, val] of Object.entries(node)) {
    const mapped = SNAKE_KEY_MAP[key] || key;
    out[mapped] = mapBlueprintKeys(val);
  }
  return out;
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

export function forgeCharacterApp(input) {
  const checked = validateBlueprint(input);
  if (!checked.ok) {
    return { ok: false, errors: checked.errors, blueprint: null, engineFiles: null, storeAppFiles: null };
  }
  const scaffold = scaffoldCharacterApp(checked.blueprint);
  if (!scaffold.ok) {
    return { ok: false, errors: scaffold.errors ?? ['Scaffold generation failed'], blueprint: checked.blueprint, engineFiles: null, storeAppFiles: null };
  }

  const cspCheck = assertStrictCspHtml(scaffold.engineFiles['game/public/index.html']);
  const stageGlb = buildMinimalGlb({ name: checked.blueprint.name });
  const glbCheck = validateGlbBuffer(stageGlb);
  const storeAppFiles = scaffold.storeAppFiles && Object.keys(scaffold.storeAppFiles).length > 0
    ? {
        ...scaffold.storeAppFiles,
        [`app/src/${checked.blueprint.id}.glb`]: stageGlb,
      }
    : scaffold.storeAppFiles;
  const engineFiles = {
    ...scaffold.engineFiles,
    'game/public/assets/character.glb': stageGlb,
    [`game/public/${checked.blueprint.id}.glb`]: stageGlb,
  };
  const blueprintYaml = generateBlueprintYaml(checked.blueprint);

  return {
    ok: cspCheck.ok && glbCheck.ok,
    errors: [...cspCheck.errors, ...glbCheck.errors],
    blueprint: checked.blueprint,
    blueprintYaml,
    engineFiles,
    storeAppFiles,
    metrics: {
      engineFileCount: Object.keys(engineFiles).length,
      storeFileCount: Object.keys(storeAppFiles || {}).length,
      stageGlbBytes: stageGlb.length,
      ossPipelineCount: checked.blueprint.assetPipelines.models.length,
    },
  };
}

export function selfBootstrapGameia() {
  return forgeCharacterApp(GAMEIA_BLUEPRINT_INPUT);
}

export function writeFileMap(baseDir, fileMap, opts = {}) {
  const root = resolve(baseDir);
  const preserveGlb = Boolean(opts?.preserveGlb);
  const preservedPaths = new Set();
  for (const [relPath] of Object.entries(fileMap)) {
    const absPath = resolve(root, relPath);
    const rel = relative(root, absPath);
    if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
      throw new Error(`Refusing path escape outside ${root}: ${relPath}`);
    }
    if (preserveGlb && relPath.endsWith('.glb') && existsSync(absPath)) {
      const check = validateGlbBuffer(readFileSync(absPath));
      if (!check.ok) {
        throw new Error(
          `Refusing to overwrite invalid or over-budget stage GLB at ${relPath}: ${check.errors.join('; ')}`,
        );
      }
      preservedPaths.add(relPath);
    }
  }
  let count = 0;
  for (const [relPath, content] of Object.entries(fileMap)) {
    if (preservedPaths.has(relPath)) {
      continue;
    }
    const absPath = resolve(root, relPath);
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
  const storeFiles = forged.storeAppFiles;
  const writeStore = opts.withStore !== false && Boolean(storeFiles) && Object.keys(storeFiles).length > 0;
  const storeDir = writeStore ? join(outRoot, `${forged.blueprint.id}-app`) : null;
  assertSafeWorkspaceTargets(engineDir, storeDir, `${forged.blueprint.id}-app`);

  const writeOpts = { preserveGlb: opts.overwriteGlb !== true };
  const engineWritten = writeFileMap(engineDir, forged.engineFiles, writeOpts);
  const storeWritten = writeStore ? writeFileMap(storeDir, storeFiles, writeOpts) : 0;
  return { outRoot, engineDir, storeDir, engineWritten, storeWritten };
}
