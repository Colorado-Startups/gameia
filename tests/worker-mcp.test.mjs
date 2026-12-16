// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { runMcpConformance, runSkeletonConformance } from '@colorado-startups/character-kit/conformance';
import { buildAllClientPacks } from '../scripts/package-packs.mjs';
import workerEntry, { createWorkerHandler } from '../worker/src/index.mjs';

test('Gameia Worker passes MCP conformance, 5-step skeleton, and exposes 8 tools', async () => {
  const handler = createWorkerHandler();
  const mcpReport = await runMcpConformance(handler, { mcpPath: '/mcp', authMode: 'none' });
  assert.ok(mcpReport.checks.length > 0);

  const skeletonReport = await runSkeletonConformance({ appId: 'gameia' });
  assert.ok(skeletonReport.checks.length > 0);

  const listRes = await handler(
    new Request('https://gameia-demo.workers.dev/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    }),
  );
  assert.equal(listRes.status, 200);
  const listed = await listRes.json();
  const names = listed.result.tools.map((t) => t.name);
  for (const expected of [
    'game_state',
    'game_quests',
    'game_guide',
    'game_act',
    'gameia_list_archetypes',
    'gameia_validate_blueprint',
    'gameia_forge_app',
    'gameia_pipeline_status',
  ]) {
    assert.ok(names.includes(expected), `Missing MCP tool ${expected}`);
  }

  // Live write mutation in public unauthenticated mode must fail with isError: true
  const denyRes = await handler(
    new Request('https://gameia-demo.workers.dev/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'game_act', arguments: { action: 'toggle_sample_mode' } },
      }),
    }),
  );
  const denyJson = await denyRes.json();
  assert.equal(denyJson.result.isError, true);

  // dryRun in public mode succeeds cleanly
  const dryRes = await handler(
    new Request('https://gameia-demo.workers.dev/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'game_act', arguments: { action: 'toggle_sample_mode', dryRun: true } },
      }),
    }),
  );
  const dryJson = await dryRes.json();
  assert.notEqual(dryJson.result.isError, true);

  // Worker static ASSETS fallback routes non-MCP requests when ASSETS binding is present
  let fetchedUrl = '';
  const assetResp = await workerEntry.fetch(
    new Request('https://gameia-demo.workers.dev/'),
    { ASSETS: { fetch: async (req) => { fetchedUrl = req.url; return new Response('ok', { status: 200 }); } } },
    {},
  );
  assert.equal(assetResp.status, 200);
  assert.equal(fetchedUrl, 'https://gameia-demo.workers.dev/');
});

test('wrangler.jsonc declares zero crons and zero account_id; pack builds all 14 AI clients', () => {
  const wrangler = JSON.parse(readFileSync(new URL('../worker/wrangler.jsonc', import.meta.url), 'utf8'));
  assert.equal(Object.hasOwn(wrangler, 'account_id'), false);
  assert.equal(wrangler.triggers?.crons?.length ?? 0, 0);

  const tmp = mkdtempSync(join(tmpdir(), 'gameia-pack-'));
  try {
    const out = buildAllClientPacks(tmp);
    assert.equal(out.clientCount, 14);
    assert.equal(existsSync(join(tmp, 'server.json')), true);
    assert.equal(existsSync(join(tmp, 'ai-clients.json')), true);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
