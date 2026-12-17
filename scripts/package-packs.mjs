// SPDX-License-Identifier: Apache-2.0
// Emits dist/server.json and 14 AI-client setup descriptors from @colorado-startups/character-kit.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildServerJson } from '@colorado-startups/character-kit/pack';
import { AI_CLIENTS, renderClientRecipe } from '@colorado-startups/character-kit/registry';

export function buildAllClientPacks(outDirPath, opts = {}) {
  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const cfg = JSON.parse(readFileSync(resolve(repoRoot, 'pack/pack.config.json'), 'utf8'));
  const outDir = resolve(outDirPath || resolve(repoRoot, 'dist'));
  mkdirSync(outDir, { recursive: true });

  const slug = String(cfg.slug || 'gameia');
  const title = String(cfg.serverJson?.title || 'Gameia (ga-MAY-uh)');
  const mcpUrl = String(
    opts.mcpUrl ||
      process.env.GAMEIA_MCP_URL ||
      'https://gameia-demo.coloradostartups.workers.dev/mcp',
  );

  const serverJson = buildServerJson(cfg.serverJson);
  writeFileSync(resolve(outDir, 'server.json'), `${JSON.stringify(serverJson, null, 2)}\n`, 'utf8');

  const clients = AI_CLIENTS.map((client) =>
    renderClientRecipe(client, {
      slug,
      name: title,
      mcpUrl,
    }),
  );
  writeFileSync(resolve(outDir, 'ai-clients.json'), `${JSON.stringify({ count: clients.length, mcpUrl, clients }, null, 2)}\n`, 'utf8');
  if (opts.publicDir) {
    const pubDir = resolve(opts.publicDir);
    mkdirSync(pubDir, { recursive: true });
    writeFileSync(resolve(pubDir, 'ai-clients.json'), `${JSON.stringify({ count: clients.length, mcpUrl, clients }, null, 2)}\n`, 'utf8');
  }
  return { serverJson, clientCount: clients.length, mcpUrl, outDir };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const writePublic = process.argv.includes('--public');
  const summary = buildAllClientPacks(undefined, {
    publicDir: writePublic ? resolve(repoRoot, 'game/public/generated') : undefined,
  });
  console.log(JSON.stringify({ ok: true, clientCount: summary.clientCount, serverTitle: summary.serverJson.title, publicBundled: writePublic }));
}
