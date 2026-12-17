// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { assertStrictCspHtml, validateGlbBuffer } from '@colorado-startups/character-kit/game';
import { bootGameiaStage, extractGlbWireframe } from '../game/public/app.mjs';
import {
  ARCHETYPE_STAGE_THEMES,
  FRAG_SRC,
  inspectGlbArrayBuffer,
  LIGHTING_PRESETS,
  MAX_GLB_BYTES,
  mountPbrStage,
} from '../game/public/stage-gl.mjs';
import { listOssAdapters, planOssPipelineRun } from '../pipelines/oss/index.mjs';
import { listOptionalPaidAdapters, planOptionalPaidRun } from '../pipelines/optional-paid/index.mjs';
import { buildForgeCommands, loadDynamicClients, mountOnboardingWizard, WIZARD_STEPS } from '../game/public/wizard.mjs';
import workerEntry from '../worker/src/index.mjs';

function makeCustomGlb(gltfObj, binBytes = new Uint8Array(16)) {
  const jsonText = JSON.stringify(gltfObj);
  const jsonPad = (4 - (Buffer.byteLength(jsonText) % 4)) % 4;
  const jsonBuf = Buffer.concat([Buffer.from(jsonText), Buffer.alloc(jsonPad, 0x20)]);
  const binPad = (4 - (binBytes.length % 4)) % 4;
  const binBuf = Buffer.concat([Buffer.from(binBytes), Buffer.alloc(binPad, 0)]);
  const out = Buffer.alloc(12 + 8 + jsonBuf.length + 8 + binBuf.length);
  out.writeUInt32LE(0x46546c67, 0);
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(jsonBuf.length, 12);
  out.writeUInt32LE(0x4e4f534a, 16);
  jsonBuf.copy(out, 20);
  const binOff = 20 + jsonBuf.length;
  out.writeUInt32LE(binBuf.length, binOff);
  out.writeUInt32LE(0x004e4942, binOff + 4);
  binBuf.copy(out, binOff + 8);
  return out;
}

test('Mother Gaia stage HTML passes strict CSP, loads GLB geometry, and honors reduced motion', () => {
  const html = readFileSync(new URL('../game/public/index.html', import.meta.url), 'utf8');
  const csp = assertStrictCspHtml(html);
  assert.equal(csp.ok, true, csp.errors.join('; '));
  const approveHtml = readFileSync(new URL('../game/public/approve.html', import.meta.url), 'utf8');
  const approveCsp = assertStrictCspHtml(approveHtml);
  assert.equal(approveCsp.ok, true, approveCsp.errors.join('; '));
  assert.equal(html.includes('gameia-512.png'), true);

  const publicFiles = readdirSync(new URL('../game/public', import.meta.url));
  const banned = new RegExp('\\b' + ['r', 'i', 't', 'u', 'a', 'l'].join('') + 's?\\b', 'i');
  for (const name of publicFiles) {
    if (!/\.(html|css|mjs|js)$/i.test(name)) continue;
    const text = readFileSync(new URL(`../game/public/${name}`, import.meta.url), 'utf8');
    assert.equal(text.includes('\u2014'), false, `${name} contains em dash`);
    assert.equal(text.includes(' \u2013 '), false, `${name} contains spaced en dash`);
    assert.equal(banned.test(text), false, `${name} contains banned term`);
    if (/\.(mjs|js)$/i.test(name)) {
      assert.equal(text.includes('@colorado-startups/'), false, `${name} imports workspace package`);
      assert.ok(Buffer.byteLength(text, 'utf8') < 15_360, `${name} exceeds 15,360 byte budget`);
    }
  }

  const glbBytes = readFileSync(new URL('../game/public/assets/gameia.glb', import.meta.url));
  const mesh = extractGlbWireframe(glbBytes.buffer.slice(glbBytes.byteOffset, glbBytes.byteOffset + glbBytes.byteLength));
  assert.ok(mesh.vertices.length > 0);
  assert.ok(mesh.triangles > 0);

  const prevMatchMedia = globalThis.matchMedia;
  globalThis.matchMedia = () => ({ matches: true });
  let stage = null;
  let mockStage = null;
  try {
    stage = bootGameiaStage(null);
    assert.equal(stage.mode, 'sample');
    assert.equal(stage.motionPaused, true);

    const listeners = new Map();
    const els = new Map([
      ['stageCanvas', { width: 480, height: 240, getContext: () => null }],
      ['motionToggle', { textContent: '', addEventListener: (ev, fn) => listeners.set(`motion:${ev}`, fn) }],
      ['sampleToggle', { textContent: '', addEventListener: (ev, fn) => listeners.set(`sample:${ev}`, fn) }],
      ['muteToggle', { textContent: '', addEventListener: () => {} }],
      ['stageMeta', { textContent: '' }],
    ]);
    const mockDoc = {
      documentElement: { setAttribute() {} },
      getElementById: (id) => els.get(id) ?? null,
      querySelectorAll: () => [],
      createElement: () => ({ className: '', textContent: '', appendChild() {} }),
    };
    mockStage = bootGameiaStage(mockDoc);
    assert.equal(mockStage.motionPaused, true);
    assert.equal(mockStage.timerId, null);
    assert.equal(mockStage.stageLoaded, false);

    listeners.get('motion:click')();
    assert.equal(mockStage.motionPaused, false);
    assert.notEqual(mockStage.timerId, null);

    listeners.get('motion:click')();
    assert.equal(mockStage.motionPaused, true);
    assert.equal(mockStage.timerId, null);
    assert.equal(appJsSizeOk(readFileSync(new URL('../game/public/app.mjs', import.meta.url), 'utf8')), true);
  } finally {
    mockStage?.dispose?.();
    stage?.dispose?.();
    globalThis.matchMedia = prevMatchMedia;
  }
});

function appJsSizeOk(src) {
  return Buffer.byteLength(src, 'utf8') < 15_360 && src.includes('blender-mcp (GPL-3.0-or-later)');
}

test('stage-gl inspects gameia.glb with computed normals, rejects Draco/oversize, and degrades cleanly without WebGL', () => {
  const glb = readFileSync(new URL('../game/public/assets/gameia.glb', import.meta.url));
  const report = inspectGlbArrayBuffer(glb, 'gameia.glb');
  assert.equal(report.ok, true);
  assert.equal(report.triangles, 8);
  assert.equal(report.hasEmbeddedNormals, false);
  assert.equal(report.computedNormals, true);
  assert.equal(report.normalsFloat32.length, report.positionsFloat32.length);
  assert.equal(LIGHTING_PRESETS.forge.id, 'forge');
  assert.equal(Object.keys(ARCHETYPE_STAGE_THEMES).length, 5);
  assert.equal(FRAG_SRC.includes('gl_FrontFacing'), true);

  const fallback = mountPbrStage({ getContext: () => null }, report, { lightingPreset: 'dawn', archetype: 'custom' });
  assert.equal(fallback.ok, false);
  assert.equal(fallback.fallback, '2d');

  // Craft OOM accessor count (1e9 vertices inside small buffer) -> rejected before allocation
  const oomGlb = makeCustomGlb({
    asset: { version: '2.0' },
    buffers: [{ byteLength: 48 }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 3 }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 1_000_000_000, type: 'VEC3' },
      { bufferView: 1, componentType: 5121, count: 3, type: 'SCALAR' },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
  }, new Uint8Array(48));
  assert.throws(() => inspectGlbArrayBuffer(oomGlb, 'oom.glb'), /exceeds binary chunk/);

  // Valid UNSIGNED_BYTE (5121) indexed single triangle GLB succeeds
  const triBin = Buffer.alloc(40);
  triBin.writeFloatLE(0, 0); triBin.writeFloatLE(1, 4); triBin.writeFloatLE(0, 8);
  triBin.writeFloatLE(1, 12); triBin.writeFloatLE(0, 16); triBin.writeFloatLE(0, 20);
  triBin.writeFloatLE(0, 24); triBin.writeFloatLE(0, 28); triBin.writeFloatLE(1, 32);
  triBin[36] = 0; triBin[37] = 1; triBin[38] = 2;
  const u8Glb = makeCustomGlb({
    asset: { version: '2.0' },
    buffers: [{ byteLength: 40 }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 3 }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5121, count: 3, type: 'SCALAR' },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
  }, triBin);
  const u8Report = inspectGlbArrayBuffer(u8Glb, 'u8.glb');
  assert.equal(u8Report.triangles, 1);

  // Out-of-bounds index (>= posAcc.count) rejected
  triBin[38] = 9;
  const badIdxGlb = makeCustomGlb({
    asset: { version: '2.0' },
    buffers: [{ byteLength: 40 }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 3 }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5121, count: 3, type: 'SCALAR' },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
  }, triBin);
  assert.throws(() => inspectGlbArrayBuffer(badIdxGlb, 'badidx.glb'), /out of POSITION bounds/);

  const dracoGlb = makeCustomGlb({ asset: { version: '2.0' }, extensionsRequired: ['KHR_draco_mesh_compression'], meshes: [] });
  assert.throws(() => inspectGlbArrayBuffer(dracoGlb, 'draco.glb'), /Draco/);

  const extUriGlb = makeCustomGlb({ asset: { version: '2.0' }, buffers: [{ byteLength: 16, uri: 'https://evil.invalid/a.bin' }] });
  assert.throws(() => inspectGlbArrayBuffer(extUriGlb, 'ext.glb'), /External GLB/);

  const big = new Uint8Array(MAX_GLB_BYTES + 4);
  assert.throws(() => inspectGlbArrayBuffer(big, 'huge.glb'), /exceeds/);

  // Rejects KHR_mesh_quantization and non-FLOAT POSITION accessors
  const quantGlb = makeCustomGlb({ asset: { version: '2.0' }, extensionsRequired: ['KHR_mesh_quantization'], meshes: [] });
  assert.throws(() => inspectGlbArrayBuffer(quantGlb, 'quant.glb'), /quantized/);

  const intPosBin = Buffer.alloc(40);
  const intPosGlb = makeCustomGlb({
    asset: { version: '2.0' },
    buffers: [{ byteLength: 40 }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 18 }, { buffer: 0, byteOffset: 18, byteLength: 3 }],
    accessors: [
      { bufferView: 0, componentType: 5122, count: 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5121, count: 3, type: 'SCALAR' },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
  }, intPosBin);
  assert.throws(() => inspectGlbArrayBuffer(intPosGlb, 'shortpos.glb'), /componentType/);

  // Rejects non-TRIANGLES primitive mode (e.g., mode 5 TRIANGLE_STRIP)
  const stripGlb = makeCustomGlb({
    asset: { version: '2.0' },
    buffers: [{ byteLength: 40 }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 3 }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5121, count: 3, type: 'SCALAR' },
    ],
    meshes: [{ primitives: [{ mode: 5, attributes: { POSITION: 0 }, indices: 1 }] }],
  }, triBin);
  assert.throws(() => inspectGlbArrayBuffer(stripGlb, 'strip.glb'), /primitive mode 5/);

  // Multi-primitive GLB flags previewTruncated cleanly
  const multiBin = Buffer.from(triBin);
  multiBin[38] = 2;
  const multiGlb = makeCustomGlb({
    asset: { version: '2.0' },
    buffers: [{ byteLength: 40 }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 3 }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5121, count: 3, type: 'SCALAR' },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }, { attributes: { POSITION: 0 }, indices: 1 }] }],
  }, multiBin);
  const multiReport = inspectGlbArrayBuffer(multiGlb, 'multi.glb');
  assert.equal(multiReport.primitiveCount, 2);
  assert.equal(multiReport.previewTruncated, true);
});

test('interactive camera, lighting, archetype, theme, and lazy loadStage controls update state cleanly', async () => {
  const listeners = new Map();
  const els = new Map([
    ['stageCanvas', { width: 480, height: 240, hidden: false, getContext: () => null }],
    ['stageGlCanvas', { width: 480, height: 240, hidden: true, getContext: () => null }],
    ['load3dBtn', { textContent: '', setAttribute() {}, addEventListener: (ev, fn) => listeners.set(`load:${ev}`, fn) }],
    ['themeToggle', { textContent: '', setAttribute() {}, addEventListener: (ev, fn) => listeners.set(`theme:${ev}`, fn) }],
    ['cameraStatus', { textContent: '' }],
    ['archetypeStageNote', { textContent: '' }],
    ['glbStats', { textContent: '' }],
    ['stageMeta', { textContent: '' }],
    ['motionToggle', { textContent: '', addEventListener() {} }],
  ]);
  const prevFetch = globalThis.fetch;
  const glbBytes = readFileSync(new URL('../game/public/assets/gameia.glb', import.meta.url));
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => glbBytes.buffer.slice(glbBytes.byteOffset, glbBytes.byteOffset + glbBytes.byteLength) });
  let stage = null;
  try {
    const mockDoc = {
      documentElement: { setAttribute() {} },
      getElementById: (id) => els.get(id) ?? null,
      querySelectorAll: (sel) => {
        if (sel === '[data-lighting-preset]') {
          return [{ dataset: { lightingPreset: 'forge' }, setAttribute() {}, addEventListener: (ev, fn) => listeners.set(`light:${ev}`, fn) }];
        }
        if (sel === '[data-camera-preset]') {
          return [{ dataset: { cameraPreset: 'inspect' }, setAttribute() {}, addEventListener: (ev, fn) => listeners.set(`cam:${ev}`, fn) }];
        }
        if (sel === '[data-archetype-preview]') {
          return [{ dataset: { archetypePreview: 'community' }, setAttribute() {}, addEventListener: (ev, fn) => listeners.set(`arch:${ev}`, fn) }];
        }
        return [];
      },
      createElement: () => ({ className: '', textContent: '', appendChild() {} }),
    };
    stage = bootGameiaStage(mockDoc);
    assert.equal(stage.stageLoaded, false);
    listeners.get('light:click')();
    listeners.get('cam:click')();
    listeners.get('arch:click')();
    listeners.get('theme:click')();
    assert.equal(stage.lightingPreset, 'forge');
    assert.equal(stage.cameraPreset, 'inspect');
    assert.equal(stage.selectedArchetype, 'community');
    assert.equal(stage.theme, 'dark');

    const loaded = await stage.loadStage();
    assert.equal(loaded.ok, true);
    assert.equal(stage.stageLoaded, true);
    assert.equal(loaded.report.triangles, 8);
    assert.ok(els.get('glbStats').textContent.includes('computed flat/vertex normals'));

    // Rejects >8 MiB File input before arrayBuffer() is called
    const hugeFileRes = await stage.loadStage({
      size: MAX_GLB_BYTES + 1,
      arrayBuffer() {
        throw new Error('must not allocate huge local GLB');
      },
    }, 'huge.glb');
    assert.equal(hugeFileRes.ok, false);
    assert.ok(hugeFileRes.error.includes('8 MiB'));

    // Subsequent invalid GLB error resets stageLoaded cleanly and restores 2D fallback canvas
    const badLoad = await stage.loadStage(new Uint8Array([1, 2, 3]).buffer, 'broken.glb');
    assert.equal(badLoad.ok, false);
    assert.equal(stage.stageLoaded, false);
    assert.equal(stage.renderMode, '2d');
    assert.equal(els.get('stageCanvas').hidden, false);
    assert.equal(els.get('stageGlCanvas').hidden, true);
  } finally {
    stage?.dispose?.();
    globalThis.fetch = prevFetch;
  }
});

test('game/public/assets/gameia.glb passes GLB magic and <=25,000 triangle budget', () => {
  const glb = readFileSync(new URL('../game/public/assets/gameia.glb', import.meta.url));
  const check = validateGlbBuffer(glb);
  assert.equal(check.ok, true, check.errors.join('; '));
});

test('13 OSS adapters cost $0 and all 5 optional paid adapters stay disabled by default', () => {
  const oss = listOssAdapters();
  assert.equal(oss.length, 13);
  for (const item of oss) {
    assert.notEqual(item.origin, 'CN');
    const plan = planOssPipelineRun(item.id, { slug: 'gameia' });
    assert.equal(plan.ok, true);
    assert.equal(plan.costUsd, 0);
  }

  for (const cappedId of ['ltx-2.5', 'fish-audio-drama-3', 'stable-audio-open']) {
    const blockedCap = planOssPipelineRun(cappedId, { slug: 'gameia' });
    assert.equal(blockedCap.ok, false);
    const allowedCap = planOssPipelineRun(cappedId, { slug: 'gameia', allowCommunityCapped: true });
    assert.equal(allowedCap.ok, true);
  }

  const paid = listOptionalPaidAdapters();
  assert.equal(paid.length, 5);
  for (const adapter of paid) {
    assert.equal(adapter.defaultEnabled, false);
    const blocked = planOptionalPaidRun(adapter.id);
    assert.equal(blocked.ok, false);
    assert.equal(blocked.enabled, false);
    const noKey = planOptionalPaidRun(adapter.id, { enabled: true });
    assert.equal(noKey.ok, false);
    const optIn = planOptionalPaidRun(adapter.id, { enabled: true, byoKeyPresent: true });
    assert.equal(optIn.ok, true);
    assert.equal(optIn.dryRun, true);
  }
});

test('5-step onboarding wizard loads dynamic clients, builds --workers-ai commands, and advances steps cleanly', async () => {
  assert.equal(WIZARD_STEPS.length, 5);
  const cmds = buildForgeCommands({ slug: 'My App!', name: 'My App', archetype: 'calendar', workersAi: true });
  assert.ok(cmds.localCli.includes('--id my-app'));
  assert.ok(cmds.localCli.includes('--archetype calendar'));
  assert.ok(cmds.localCli.includes('--workers-ai'));
  assert.equal(JSON.parse(cmds.wranglerJson).ai.binding, 'AI');

  // Dynamic client loader tries /api/clients first, then ./generated/ai-clients.json, then cli fallback
  const apiRes = await loadDynamicClients({ slug: 'solforge', name: 'Solforge', mcpUrl: 'https://example.com/mcp' }, async (u) => {
    if (String(u).startsWith('./api/clients')) return { ok: true, json: async () => ({ count: 14, clients: [{ id: 'cursor', name: 'Cursor' }] }) };
    return { ok: false };
  });
  assert.equal(apiRes.source, 'worker');
  assert.equal(apiRes.clients[0].id, 'cursor');

  const genRes = await loadDynamicClients({ slug: 'solforge', name: 'Solforge', mcpUrl: '' }, async (u) => {
    if (String(u).startsWith('./api/clients')) return { ok: false };
    return { ok: true, json: async () => ({ clients: [{ id: 'claude_desktop', name: 'Claude Desktop' }] }) };
  });
  assert.equal(genRes.source, 'generated');

  function makeNode(tag) {
    const node = {
      tag,
      children: [],
      attrs: {},
      listeners: {},
      textContent: '',
      value: '',
      checked: false,
      setAttribute(k, v) { this.attrs[k] = v; },
      addEventListener(ev, fn) { this.listeners[ev] = fn; },
      append(...items) { this.children.push(...items); },
      appendChild(item) { this.children.push(item); },
      replaceChildren() { this.children = []; },
      remove() {},
    };
    return node;
  }
  const panel = makeNode('article');
  const mockDoc = {
    getElementById: (id) => (id === 'wizardPanel' ? panel : null),
    createElement: (tag) => makeNode(tag),
    createTextNode: (t) => ({ textContent: t }),
  };
  const realFetch = async (u) => workerEntry.fetch(new Request(new URL(u, 'https://demo.example.com')), {}, {});
  const wizard = await mountOnboardingWizard(mockDoc, { mode: 'sample', theme: 'light' }, {
    origin: 'https://demo.example.com',
    fetchFn: realFetch,
  });
  try {
    assert.equal(wizard.getPrefs().stepIndex, 0);
    const findByAttr = (root, key, val) => {
      for (const child of root.children || []) {
        if (child.attrs?.[key] === val) return child;
        const nested = findByAttr(child, key, val);
        if (nested) return nested;
      }
      return null;
    };
    const findByTag = (root, tag) => {
      for (const child of root.children || []) {
        if (child.tag === tag) return child;
        const nested = findByTag(child, tag);
        if (nested) return nested;
      }
      return null;
    };
    const codeBox = findByTag(panel, 'pre');
    assert.ok(codeBox && !codeBox.textContent.includes('"remoteConfig":'), 'Step 1 must render usable recipe, not raw metadata');
    const completeBtn = findByAttr(panel, 'id', 'wizardCompleteStep');
    assert.ok(completeBtn);
    completeBtn.listeners.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(wizard.getPrefs().stepIndex, 1);
    assert.deepEqual(wizard.getPrefs().completedSteps, ['ai_client']);

    // Step 5 displays Sample ($0) when stageState.mode === 'sample'
    const step5Tab = findByAttr(panel, 'data-wizard-step', 'play_forge');
    step5Tab.listeners.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.ok(panel.children.some((n) => n.children?.some?.((c) => String(c.textContent).includes('Sample ($0)'))));

    // Verify wizard.mjs has zero hardcoded client list and Tauri 2 IPC args match plugin commands
    const wizardSrc = readFileSync(new URL('../game/public/wizard.mjs', import.meta.url), 'utf8');
    assert.equal(wizardSrc.includes('claude_desktop'), false);
    const ipcCalls = [];
    const prevTauri = globalThis.__TAURI__;
    globalThis.__TAURI__ = {
      core: {
        invoke: async (cmd, args) => {
          ipcCalls.push([cmd, args]);
          if (cmd === 'plugin:character-kit|state_load') return JSON.stringify({ slug: 'tauri-app', stepIndex: 2 });
          return 'ok';
        },
      },
    };
    try {
      const tauriWizard = await mountOnboardingWizard(mockDoc, { mode: 'sample', theme: 'light' }, {
        origin: 'https://demo.example.com',
        fetchFn: realFetch,
      });
      assert.equal(tauriWizard.getPrefs().slug, 'tauri-app');
      assert.equal(ipcCalls[0][0], 'plugin:character-kit|state_load');
      assert.equal(ipcCalls[0][1], undefined);

      // Step 0 click Download Config with mocked Tauri save_download against real renderClientRecipe output
      const step0Tab = findByAttr(panel, 'data-wizard-step', 'ai_client');
      step0Tab.listeners.click();
      await new Promise((r) => setTimeout(r, 10));
      const dlBtn = findByAttr(panel, 'id', 'wizardDownloadBtn');
      assert.ok(dlBtn);
      dlBtn.listeners.click();
      await new Promise((r) => setTimeout(r, 10));

      const saveStateCall = ipcCalls.find(([c]) => c === 'plugin:character-kit|state_save');
      assert.ok(saveStateCall && typeof saveStateCall[1]?.stateJson === 'string');
      const downloadCall = ipcCalls.find(([c]) => c === 'plugin:character-kit|save_download');
      assert.ok(downloadCall && downloadCall[1]?.name?.endsWith('-mcp.json') && Array.isArray(downloadCall[1]?.bytes));
      const downloadedJson = new TextDecoder().decode(new Uint8Array(downloadCall[1].bytes));
      assert.equal(downloadedJson.includes('"remoteConfig":'), false);
      tauriWizard.dispose();
    } finally {
      globalThis.__TAURI__ = prevTauri;
    }
  } finally {
    wizard.dispose();
  }
});
