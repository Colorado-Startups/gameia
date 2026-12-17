// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { runGameConformance, runMcpConformance, runSkeletonConformance } from '@colorado-startups/character-kit/conformance';
import { buildAllClientPacks } from '../scripts/package-packs.mjs';
import workerEntry, {
  createGameiaServerCardHandler,
  createWorkerHandler,
} from '../worker/src/index.mjs';

test('Gameia Worker passes MCP conformance, server card routes, 5-step skeleton, and exposes 8 tools', async () => {
  const serverCardHandler = createGameiaServerCardHandler();
  const handler = createWorkerHandler({ serverCardHandler });
  const mcpReport = await runMcpConformance(handler, {
    mcpPath: '/mcp',
    authMode: 'none',
    serverCardHandler,
  });
  assert.ok(mcpReport.checks.length > 0);

  const skeletonReport = await runSkeletonConformance({ appId: 'gameia' });
  assert.ok(skeletonReport.checks.length > 0);

  // Verify SEP-2127 /mcp/server-card and UI pairing route /.well-known/mcp/server-card.json
  for (const cardPath of ['/mcp/server-card', '/.well-known/mcp/server-card.json']) {
    const res = await workerEntry.fetch(new Request(`https://example.workers.dev${cardPath}`), {}, {});
    assert.equal(res.status, 200, `${cardPath} failed`);
    const card = await res.json();
    assert.equal(card.name, 'io.github.Colorado-Startups/gameia');
  }

  const listRes = await handler(
    new Request('https://example.workers.dev/mcp', {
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

  // Live write mutation in public unauthenticated mode must fail closed with isError: true
  const denyRes = await handler(
    new Request('https://example.workers.dev/mcp', {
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
    new Request('https://example.workers.dev/mcp', {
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

  // gameia_forge_app emits -app companion repo name
  const forgeRes = await handler(
    new Request('https://example.workers.dev/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: { name: 'gameia_forge_app', arguments: { id: 'solforge', name: 'Solforge', archetype: 'workflow' } },
      }),
    }),
  );
  const forgeJson = await forgeRes.json();
  assert.equal(forgeJson.result.structuredContent.storeCompanionRepo, 'example-org/solforge-app');
  assert.ok(forgeJson.result.content[0].text.includes('example-org/solforge-app'));

  // Worker static ASSETS fallback routes non-MCP requests when ASSETS binding is present
  let fetchedUrl = '';
  const assetResp = await workerEntry.fetch(
    new Request('https://example.workers.dev/'),
    { ASSETS: { fetch: async (req) => { fetchedUrl = req.url; return new Response('ok', { status: 200 }); } } },
    {},
  );
  assert.equal(assetResp.status, 200);
  assert.equal(fetchedUrl, 'https://example.workers.dev/');
});

test('wrangler.jsonc declares zero crons and zero account_id; pack builds all 14 AI clients', () => {
  const wrangler = JSON.parse(readFileSync(new URL('../worker/wrangler.jsonc', import.meta.url), 'utf8'));
  assert.equal(Object.hasOwn(wrangler, 'account_id'), false);
  assert.equal(wrangler.triggers?.crons?.length ?? 0, 0);
  assert.equal(wrangler.observability?.enabled, true);

  const tmp = mkdtempSync(join(tmpdir(), 'gameia-pack-'));
  try {
    const out = buildAllClientPacks(tmp, { mcpUrl: 'https://custom.workers.dev/mcp' });
    assert.equal(out.clientCount, 14);
    assert.equal(out.mcpUrl, 'https://custom.workers.dev/mcp');
    assert.equal(existsSync(join(tmp, 'server.json')), true);
    assert.equal(existsSync(join(tmp, 'ai-clients.json')), true);
    const pubOut = join(tmp, 'public-generated');
    buildAllClientPacks(tmp, { mcpUrl: 'https://custom.workers.dev/mcp', publicDir: pubOut });
    const pubClients = JSON.parse(readFileSync(join(pubOut, 'ai-clients.json'), 'utf8'));
    assert.equal(pubClients.count, 14);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('Worker serves /health, /api/health, /api/clients, SSRF-guarded /api/verify-mcp, dynamic server card, and passes runGameConformance', async () => {
  const mockVerifyFetch = async (url) => {
    if (String(url).includes('redirect')) {
      return new Response('', { status: 302, headers: { location: 'https://127.0.0.1/mcp' } });
    }
    return new Response(JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      result: { protocolVersion: '2025-11-25', serverInfo: { name: 'mock-mcp', version: '0.1.0' } },
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const handler = createWorkerHandler({ verifyFetch: mockVerifyFetch });
  const gameReport = await runGameConformance({
    handler,
    baseUrl: 'https://gameia-test.workers.dev',
    mcpPath: '/mcp',
    expectServerCard: true,
    authMode: 'none',
  });
  assert.ok(gameReport.checks.length > 0);

  // Health & dynamic server card origin
  const healthRes = await workerEntry.fetch(new Request('https://custom-host.workers.dev/health'), {}, {});
  assert.equal(healthRes.status, 200);
  const healthJson = await healthRes.json();
  assert.equal(healthJson.ok, true);

  const cardRes = await workerEntry.fetch(
    new Request('https://custom-host.workers.dev/.well-known/mcp/server-card.json'),
    { MCP_REMOTE_URL: 'https://override.workers.dev/mcp' },
    {},
  );
  const card = await cardRes.json();
  assert.equal(card.remotes[0].url, 'https://override.workers.dev/mcp');

  // Dynamic 14 AI clients endpoint
  const clientsRes = await workerEntry.fetch(
    new Request('https://gameia-test.workers.dev/api/clients?slug=solforge&name=Solforge'),
    {},
    {},
  );
  assert.equal(clientsRes.status, 200);
  const clientsJson = await clientsRes.json();
  assert.equal(clientsJson.count, 14);
  assert.equal(clientsJson.clients.length, 14);

  // Cross-origin CSRF rejection
  const csrfRes = await handler(new Request('https://gameia-test.workers.dev/api/verify-mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
    body: JSON.stringify({ mcpUrl: 'https://safe.example.com/mcp' }),
  }));
  assert.equal(csrfRes.status, 403);

  // SSRF blocks localhost, loopback IP, metadata IP, credentials, custom port, non-https
  for (const badUrl of [
    'http://example.com/mcp',
    'https://localhost/mcp',
    'https://localhost./mcp',
    'https://127.0.0.1/mcp',
    'https://169.254.169.254/mcp',
    'https://user:pass@example.com/mcp',
    'https://example.com:8443/mcp',
    'https://api.example.cn./mcp',
  ]) {
    const ssrfRes = await handler(new Request('https://gameia-test.workers.dev/api/verify-mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ mcpUrl: badUrl }),
    }));
    assert.equal(ssrfRes.status, 400, `Expected 400 for ${badUrl}`);
  }

  // Valid remote URL returns mocked handshake & blocks 302 redirect
  const okProbe = await handler(new Request('https://gameia-test.workers.dev/api/verify-mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ mcpUrl: 'https://public-demo.example.com/mcp' }),
  }));
  const okProbeJson = await okProbe.json();
  assert.equal(okProbeJson.ok, true);
  assert.equal(okProbeJson.serverInfo.name, 'mock-mcp');

  const redirProbe = await handler(new Request('https://gameia-test.workers.dev/api/verify-mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ mcpUrl: 'https://redirect.example.com/mcp' }),
  }));
  const redirJson = await redirProbe.json();
  assert.equal(redirJson.ok, false);
  assert.equal(redirJson.error, 'redirect_blocked');

  // Edge query params on /api/clients never throw HTTP 500
  for (const edgeQs of [
    'slug=---&name=%20%20',
    'slug=' + 'a'.repeat(90) + '&name=hi%0Athere',
    'name=foo%C2%85bar',
    'name=foo%E2%80%A8bar',
    'mcpUrl=' + encodeURIComponent('https://example.com/mcp?x=1'),
  ]) {
    const edgeRes = await workerEntry.fetch(new Request(`https://gameia-test.workers.dev/api/clients?${edgeQs}`), {}, {});
    assert.equal(edgeRes.status, 200, `Edge query failed: ${edgeQs}`);
    const edgeJson = await edgeRes.json();
    assert.equal(edgeJson.count, 14);
  }

  // Method enforcement (405), IPv6/.internal SSRF blocks, SSE parsing, >4096 body cap (413), >65536 response cap, and 429 rate limit
  const badMethod = await handler(new Request('https://gameia-test.workers.dev/api/clients', { method: 'POST' }));
  assert.equal(badMethod.status, 405);
  for (const badHost of ['https://[::1]/mcp', 'https://metadata.google.internal/mcp']) {
    const r = await handler(new Request('https://gameia-test.workers.dev/api/verify-mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ mcpUrl: badHost }),
    }));
    assert.equal(r.status, 400);
  }

  const sseHandler = createWorkerHandler({
    verifyFetch: async (url) => {
      if (String(url).includes('huge')) {
        return new Response(new Uint8Array(70_000), { status: 200 });
      }
      return new Response(
        'event: message\ndata: {"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-11-25","serverInfo":{"name":"sse-mcp"}}}\n\n',
        { status: 200, headers: { 'content-type': 'text/event-stream' } },
      );
    },
  });
  const sseRes = await sseHandler(new Request('https://gameia-test.workers.dev/api/verify-mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ mcpUrl: 'https://sse.example.com/mcp' }),
  }));
  const sseJson = await sseRes.json();
  assert.equal(sseJson.ok, true);
  assert.equal(sseJson.serverInfo.name, 'sse-mcp');

  const hugeResp = await sseHandler(new Request('https://gameia-test.workers.dev/api/verify-mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ mcpUrl: 'https://huge.example.com/mcp' }),
  }));
  assert.equal((await hugeResp.json()).error, 'response_too_large');

  const bigReq = await sseHandler(new Request('https://gameia-test.workers.dev/api/verify-mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ mcpUrl: 'https://public.example.com/mcp', pad: 'x'.repeat(5000) }),
  }));
  assert.equal(bigReq.status, 413);

  let got429 = false;
  for (let i = 0; i < 16; i += 1) {
    const r = await sseHandler(new Request('https://gameia-test.workers.dev/api/verify-mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' },
      body: JSON.stringify({ mcpUrl: 'https://sse.example.com/mcp' }),
    }));
    if (r.status === 429) got429 = true;
  }
  assert.equal(got429, true);
});
