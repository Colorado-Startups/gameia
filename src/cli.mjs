#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Gameia CLI: inspect archetypes, validate blueprints, forge dual repos, or self-bootstrap.

import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { validateBlueprint } from '@colorado-startups/character-kit/scaffold';
import {
  forgeCharacterApp,
  GAMEIA_BLUEPRINT_INPUT,
  loadArchetypes,
  loadBlueprintFile,
  OSS_PIPELINE_MATRIX,
  selfBootstrapGameia,
  writeForgedWorkspace,
} from './forge.mjs';

const CLI_OPTIONS = {
  file: { type: 'string' },
  id: { type: 'string' },
  name: { type: 'string' },
  pronunciation: { type: 'string' },
  tagline: { type: 'string' },
  disclosure: { type: 'string' },
  archetype: { type: 'string' },
  owner: { type: 'string' },
  out: { type: 'string' },
  'dry-run': { type: 'boolean', default: false },
  'engine-only': { type: 'boolean', default: false },
  'workers-ai': { type: 'boolean', default: false },
  help: { type: 'boolean', short: 'h', default: false },
};

export function runCli(argv = process.argv.slice(2), io = { log: console.log, error: console.error }) {
  let parsed;
  try {
    parsed = parseArgs({ args: argv, options: CLI_OPTIONS, allowPositionals: true });
  } catch (err) {
    io.error(JSON.stringify({ ok: false, errors: [err.message] }, null, 2));
    return 1;
  }

  const { values: flags, positionals } = parsed;
  const cmd = flags.help ? 'help' : (positionals[0] || 'help');

  if (cmd === 'archetypes') {
    io.log(JSON.stringify({ archetypes: loadArchetypes(), ossPipelines: OSS_PIPELINE_MATRIX }, null, 2));
    return 0;
  }

  if (cmd === 'validate') {
    const inputPath = flags.file || positionals[1];
    try {
      const input = inputPath ? loadBlueprintFile(inputPath) : GAMEIA_BLUEPRINT_INPUT;
      const res = validateBlueprint(input);
      io.log(JSON.stringify({ ok: res.ok, errors: res.errors, id: res.blueprint?.id ?? null }, null, 2));
      return res.ok ? 0 : 1;
    } catch (err) {
      io.error(JSON.stringify({ ok: false, errors: [err.message], id: null }, null, 2));
      return 1;
    }
  }

  if (cmd === 'bootstrap') {
    const forged = selfBootstrapGameia();
    if (!forged.ok) {
      io.error(JSON.stringify({ ok: false, errors: forged.errors }, null, 2));
      return 1;
    }
    const summary = {
      ok: true,
      id: forged.blueprint.id,
      pronunciation: forged.blueprint.pronunciation,
      metrics: forged.metrics,
      written: flags.out && !flags['dry-run']
        ? writeForgedWorkspace(forged, { outDir: flags.out, withStore: !flags['engine-only'] })
        : null,
    };
    io.log(JSON.stringify(summary, null, 2));
    return 0;
  }

  if (cmd === 'forge') {
    const id = String(flags.id || '').trim();
    const name = String(flags.name || id || '').trim();
    const input = {
      id,
      name,
      pronunciation: flags.pronunciation ? String(flags.pronunciation) : undefined,
      tagline: String(flags.tagline || `${name} AI-connected character game.`),
      disclosure: String(flags.disclosure || `${name} is an open-source AI-powered Hero Agent character app. Verify actions before live runs.`),
      archetype: String(flags.archetype || 'workflow'),
      repoOwner: String(flags.owner || 'Colorado-Startups'),
      ...(flags['workers-ai'] ? { workersAi: { enabled: true } } : {}),
    };
    const forged = forgeCharacterApp(input);
    if (!forged.ok) {
      io.error(JSON.stringify({ ok: false, errors: forged.errors }, null, 2));
      return 1;
    }
    const written = flags['dry-run']
      ? null
      : writeForgedWorkspace(forged, {
          outDir: flags.out || 'dist/forged',
          withStore: !flags['engine-only'],
        });
    io.log(JSON.stringify({ ok: true, id: forged.blueprint.id, archetype: forged.blueprint.archetype, metrics: forged.metrics, written }, null, 2));
    return 0;
  }

  io.log('Usage: gameia <archetypes|validate|bootstrap|forge> [--id slug] [--name Name] [--archetype workflow] [--workers-ai] [--out dir] [--dry-run] [--engine-only]');
  return cmd === 'help' ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = runCli();
}
