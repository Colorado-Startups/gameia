// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  forgeCharacterApp,
  loadArchetypes,
  OPTIONAL_PAID_ADAPTERS,
  OSS_PIPELINE_MATRIX,
  selfBootstrapGameia,
} from '../src/forge.mjs';

test('Gameia selfBootstrapGameia generates valid Apache-2.0 factory with non-PRC defaults', () => {
  const res = selfBootstrapGameia();
  assert.equal(res.ok, true, res.errors.join('; '));
  assert.equal(res.blueprint.id, 'gameia');
  assert.equal(res.blueprint.pronunciation, 'ga-MAY-uh');
  assert.equal(res.blueprint.distribution.linuxFree, true);
  assert.equal(res.blueprint.distribution.storePriceUsd, 99);
  assert.equal(res.blueprint.assetPipelines.ossFirst, true);
  assert.ok(res.engineFiles['game/public/assets/character.glb']);
  assert.ok(res.storeProFiles['app/src-tauri/tauri.conf.json']);
  assert.equal(OSS_PIPELINE_MATRIX.length, 9);
  assert.ok(OPTIONAL_PAID_ADAPTERS.every((a) => a.defaultEnabled === false));
});

test('Gameia forges valid dual outputs across all 5 starter archetypes and rejects excluded models', () => {
  const archetypes = loadArchetypes();
  assert.equal(archetypes.length, 5);

  for (const arch of archetypes) {
    const forged = forgeCharacterApp({
      id: `demo-${arch.id}`,
      name: `Demo ${arch.id}`,
      tagline: `Forged ${arch.id} game app.`,
      disclosure: `Demo ${arch.id} is an open-source AI agent character app.`,
      archetype: arch.id,
    });
    assert.equal(forged.ok, true, forged.errors.join('; '));
    assert.ok(forged.metrics.engineFileCount >= 14);
    assert.ok(forged.metrics.storeFileCount >= 13);
  }

  const rejected = forgeCharacterApp({
    id: 'bad-model',
    name: 'Bad Model',
    tagline: 'Test exclusion.',
    disclosure: 'Bad Model is an open-source AI agent helper.',
    assetPipelines: { models: ['FLUX.1 [dev]'] },
  });
  assert.equal(rejected.ok, false);
});

test('Gameia docs and blueprint contain zero forbidden em dashes', () => {
  for (const rel of [
    '../README.md',
    '../blueprints/gameia.yaml',
    '../docs/wiki/Home.md',
    '../docs/wiki/Architecture.md',
    '../docs/wiki/Pipelines.md',
    '../docs/wiki/Roadmap.md',
  ]) {
    const content = readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.equal(content.includes('\u2014'), false, `${rel} contains em dash`);
  }
});
