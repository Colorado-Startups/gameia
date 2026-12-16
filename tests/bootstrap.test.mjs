// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { runCli } from '../src/cli.mjs';
import {
  forgeCharacterApp,
  loadArchetypes,
  OPTIONAL_PAID_ADAPTERS,
  OSS_PIPELINE_MATRIX,
  parseBlueprintText,
  selfBootstrapGameia,
  writeFileMap,
  writeForgedWorkspace,
} from '../src/forge.mjs';
import { validateBlueprint } from '@colorado-startups/character-kit/scaffold';

test('Gameia selfBootstrapGameia generates valid Apache-2.0 factory with non-PRC defaults', () => {
  const res = selfBootstrapGameia();
  assert.equal(res.ok, true, res.errors.join('; '));
  assert.equal(res.blueprint.id, 'gameia');
  assert.equal(res.blueprint.pronunciation, 'ga-MAY-uh');
  assert.equal(res.blueprint.distribution.linuxFree, true);
  assert.equal(res.blueprint.distribution.storePriceUsd, 99);
  assert.equal(res.blueprint.assetPipelines.ossFirst, true);
  assert.ok(res.engineFiles['game/public/assets/character.glb']);
  assert.ok(res.engineFiles['blueprints/gameia.yaml'].includes('store_app: true'));
  assert.ok(res.storeAppFiles['app/src-tauri/tauri.conf.json']);
  assert.ok(res.storeAppFiles['package.json'].includes('"gameia-app"'));
  assert.equal(OSS_PIPELINE_MATRIX.length, 9);
  assert.ok(OPTIONAL_PAID_ADAPTERS.every((a) => a.defaultEnabled === false));
});

test('Gameia loadArchetypes preserves Starter labels and defaultTools and rejects excluded models', () => {
  const archetypes = loadArchetypes();
  assert.equal(archetypes.length, 5);
  for (const arch of archetypes) {
    assert.notEqual(arch.title, arch.id);
    assert.ok(Array.isArray(arch.defaultTools) && arch.defaultTools.length > 0);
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

test('CLI validate, forge, and writeForgedWorkspace handle YAML blueprints, flags, and path isolation', () => {
  const outLines = [];
  const errLines = [];
  const io = {
    log: (s) => outLines.push(String(s)),
    error: (s) => errLines.push(String(s)),
  };

  assert.equal(runCli(['validate', '--file', 'blueprints/gameia.yaml'], io), 0);
  const valRes = JSON.parse(outLines.at(-1));
  assert.equal(valRes.ok, true);
  assert.equal(valRes.id, 'gameia');

  assert.equal(runCli(['validate', '--file', 'missing-blueprint.yaml'], io), 1);
  const errRes = JSON.parse(errLines.at(-1));
  assert.equal(errRes.ok, false);

  // Boolean --dry-run must not consume positional command or --id argument
  assert.equal(runCli(['forge', '--dry-run', '--id', 'solforge', '--name', 'Solforge'], io), 0);
  const dryRes = JSON.parse(outLines.at(-1));
  assert.equal(dryRes.id, 'solforge');
  assert.equal(dryRes.written, null);

  // writeForgedWorkspace writes engine + -app files cleanly and rejects path escape
  const tmp = mkdtempSync(join(tmpdir(), 'gameia-cli-test-'));
  try {
    const exit = runCli(['forge', '--engine-only', '--id', 'solforge', '--name', 'Solforge', '--out', tmp], io);
    assert.equal(exit, 0);
    assert.equal(existsSync(join(tmp, 'solforge', 'package.json')), true);
    assert.equal(existsSync(join(tmp, 'solforge-app', 'product.lock')), false);

    const forged = forgeCharacterApp({
      id: 'solforge',
      name: 'Solforge',
      tagline: 'Workflow app.',
      disclosure: 'Solforge is an open-source AI agent app.',
      archetype: 'workflow',
    });
    const dual = writeForgedWorkspace(forged, { outDir: tmp, withStore: true });
    assert.ok(dual.engineWritten >= 14);
    assert.ok(dual.storeWritten >= 13);
    assert.equal(existsSync(join(tmp, 'solforge-app', 'product.lock')), true);
    assert.equal(existsSync(join(tmp, 'solforge-pro', 'product.lock')), false);
    assert.throws(() => writeFileMap(tmp, { '../escape.txt': 'nope' }), /Refusing path escape/);

    // Generated blueprints/<id>.yaml (including flow objects & boss_audits) round-trips cleanly
    const yamlCheck = validateBlueprint(parseBlueprintText(forged.blueprintYaml, 'solforge.yaml'));
    assert.equal(yamlCheck.ok, true, yamlCheck.errors.join('; '));
    assert.equal(yamlCheck.blueprint.bossAudits.length, 5);

    // normalizeStoreAppFiles preserves repoOwner substrings like acme-products
    const ownerPreserved = forgeCharacterApp({
      id: 'acme',
      name: 'Acme',
      repoOwner: 'acme-products',
      tagline: 'Acme app.',
      disclosure: 'Acme is an open-source AI agent app.',
    });
    const acmeLock = JSON.parse(ownerPreserved.storeAppFiles['product.lock']);
    assert.equal(acmeLock.repo, 'acme-products/acme');
    assert.ok(ownerPreserved.storeAppFiles['README.md'].includes('acme-products/acme'));

    // writeForgedWorkspace refuses colliding <id>-app engine & store directories
    const collisionEngine = forgeCharacterApp({
      id: 'acme-app',
      name: 'Acme App Engine',
      tagline: 'Engine whose id ends with -app.',
      disclosure: 'Acme App Engine is an open-source AI agent app.',
      distribution: { storeApp: false },
    });
    writeForgedWorkspace(collisionEngine, { outDir: tmp, withStore: false });
    assert.throws(() => writeForgedWorkspace(ownerPreserved, { outDir: tmp, withStore: true }), /Refusing workspace collision/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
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
