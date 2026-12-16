#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Gameia CLI: inspect archetypes, validate blueprints, forge dual repos, or self-bootstrap.

import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { validateBlueprint } from '@colorado-startups/character-kit/scaffold';
import {
  forgeCharacterApp,
  GAMEIA_BLUEPRINT_INPUT,
  loadArchetypes,
  OSS_PIPELINE_MATRIX,
  selfBootstrapGameia,
  writeForgedWorkspace,
} from './forge.mjs';

function parseFlags(argv) {
  const flags = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        flags[key] = next;
        i += 1;
      } else {
        flags[key] = true;
      }
    } else {
      flags._.push(arg);
    }
  }
  return flags;
}

export function runCli(argv = process.argv.slice(2)) {
  const flags = parseFlags(argv);
  const cmd = flags._[0] || 'help';

  if (cmd === 'archetypes') {
    console.log(JSON.stringify({ archetypes: loadArchetypes(), ossPipelines: OSS_PIPELINE_MATRIX }, null, 2));
    return 0;
  }

  if (cmd === 'validate') {
    const inputPath = flags.file || flags._[1];
    const input = inputPath ? JSON.parse(readFileSync(inputPath, 'utf8')) : GAMEIA_BLUEPRINT_INPUT;
    const res = validateBlueprint(input);
    console.log(JSON.stringify({ ok: res.ok, errors: res.errors, id: res.blueprint?.id ?? null }, null, 2));
    return res.ok ? 0 : 1;
  }

  if (cmd === 'bootstrap') {
    const forged = selfBootstrapGameia();
    if (!forged.ok) {
      console.error(JSON.stringify({ ok: false, errors: forged.errors }, null, 2));
      return 1;
    }
    const summary = {
      ok: true,
      id: forged.blueprint.id,
      pronunciation: forged.blueprint.pronunciation,
      metrics: forged.metrics,
      written: flags.out && !flags['dry-run'] ? writeForgedWorkspace(forged, { outDir: flags.out, withStore: !flags['engine-only'] }) : null,
    };
    console.log(JSON.stringify(summary, null, 2));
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
      disclosure: String(flags.disclosure || `${name} is an open-source AI agent character app. Verify actions before live runs.`),
      archetype: String(flags.archetype || 'workflow'),
      repoOwner: String(flags.owner || 'Colorado-Startups'),
    };
    const forged = forgeCharacterApp(input);
    if (!forged.ok) {
      console.error(JSON.stringify({ ok: false, errors: forged.errors }, null, 2));
      return 1;
    }
    const written =
      flags['dry-run']
        ? null
        : writeForgedWorkspace(forged, {
            outDir: flags.out || 'dist/forged',
            withStore: !flags['engine-only'],
          });
    console.log(JSON.stringify({ ok: true, id: forged.blueprint.id, archetype: forged.blueprint.archetype, metrics: forged.metrics, written }, null, 2));
    return 0;
  }

  console.log('Usage: gameia <archetypes|validate|bootstrap|forge> [--id slug] [--name Name] [--archetype workflow] [--out dir] [--dry-run] [--engine-only]');
  return cmd === 'help' ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = runCli();
}
