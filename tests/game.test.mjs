// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { assertStrictCspHtml, validateGlbBuffer } from '@colorado-startups/character-kit/game';
import { bootGameiaStage, extractGlbWireframe } from '../game/public/app.mjs';
import { listOssAdapters, planOssPipelineRun } from '../pipelines/oss/index.mjs';
import { listOptionalPaidAdapters, planOptionalPaidRun } from '../pipelines/optional-paid/index.mjs';

test('Mother Gaia stage HTML passes strict CSP, loads GLB geometry, and honors reduced motion', () => {
  const html = readFileSync(new URL('../game/public/index.html', import.meta.url), 'utf8');
  const csp = assertStrictCspHtml(html);
  assert.equal(csp.ok, true, csp.errors.join('; '));
  assert.equal(html.includes('gameia-512.png'), true);

  const appJs = readFileSync(new URL('../game/public/app.mjs', import.meta.url), 'utf8');
  assert.equal(appJs.includes('@colorado-startups/'), false);

  const glbBytes = readFileSync(new URL('../game/public/assets/gameia.glb', import.meta.url));
  const mesh = extractGlbWireframe(glbBytes.buffer.slice(glbBytes.byteOffset, glbBytes.byteOffset + glbBytes.byteLength));
  assert.ok(mesh.vertices.length > 0);
  assert.ok(mesh.triangles > 0);

  const prevMatchMedia = globalThis.matchMedia;
  globalThis.matchMedia = () => ({ matches: true });
  try {
    const stage = bootGameiaStage(null);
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
      getElementById: (id) => els.get(id) ?? null,
      createElement: () => ({ className: '', textContent: '', appendChild() {} }),
    };
    const mockStage = bootGameiaStage(mockDoc);
    assert.equal(mockStage.motionPaused, true);
    assert.equal(mockStage.timerId, null);

    listeners.get('motion:click')();
    assert.equal(mockStage.motionPaused, false);
    assert.notEqual(mockStage.timerId, null);

    listeners.get('motion:click')();
    assert.equal(mockStage.motionPaused, true);
    assert.equal(mockStage.timerId, null);
  } finally {
    globalThis.matchMedia = prevMatchMedia;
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
