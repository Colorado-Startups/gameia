// SPDX-License-Identifier: Apache-2.0
// Dual-spec Cloudflare Worker serving Mother Gaia 3D Forge UI assets + /mcp + SEP-2127 server card.

import {
  buildServerCard,
  checkOriginAndCsrf,
  createMcpWorkerHandler,
  createRateLimiter,
  createServerCardHandler,
  jsonResponse,
  readBoundedBody,
} from '@colorado-startups/character-kit/worker';
import {
  createBossAuditEngine,
  createGameMcpTools,
  createQuestEngine,
  createStageController,
} from '@colorado-startups/character-kit/game';
import {
  STARTER_ARCHETYPES,
  validateBlueprint,
} from '@colorado-startups/character-kit/scaffold';
import {
  AI_CLIENTS,
  DEFAULT_OSS_MODEL_IDS,
  OPTIONAL_PAID_ADAPTERS,
  isBlockedPrcHost,
  renderClientRecipe,
} from '@colorado-startups/character-kit/registry';

export const GAMEIA_QUEST_DEFINITIONS = Object.freeze([
  { id: 'connect_ai', title: 'Connect an AI desktop client', xp: 100 },
  { id: 'github_repo', title: 'Initialize public character repo', xp: 100 },
  { id: 'cloudflare_mcp', title: 'Deploy $0 /mcp Cloudflare Worker', xp: 150 },
  { id: 'pairing_check', title: 'Verify 5-step pairing and boss shields', xp: 150 },
]);

export const GAMEIA_BOSS_DEFINITIONS = Object.freeze([
  { id: 'csp_shield', title: 'Strict CSP Shield', shield: 'Security', category: 'security', xp: 100 },
  { id: 'disclosure_shield', title: 'Hero Agent (AI) Disclosure Shield', shield: 'Privacy', category: 'privacy', xp: 100 },
  { id: 'conformance_shield', title: 'Dual-Spec MCP Conformance', shield: 'Reliability', category: 'reliability', xp: 100 },
  { id: 'budget_shield', title: 'Zero Crons & <=25k GLB Budget', shield: 'Budget', category: 'budget', xp: 100 },
  { id: 'oss_shield', title: 'Non-PRC Open-Weight Stack', shield: 'Licensing', category: 'licensing', xp: 100 },
]);

const OSS_SUMMARY = Object.freeze([...DEFAULT_OSS_MODEL_IDS]);

export function createGameiaState() {
  const quests = createQuestEngine(GAMEIA_QUEST_DEFINITIONS, { demoMode: true });
  const bosses = createBossAuditEngine(GAMEIA_BOSS_DEFINITIONS);
  const stage = createStageController({ mode: 'sample' });

  return {
    quests,
    bosses,
    stage,
    snapshot() {
      const q = quests.snapshot();
      const b = bosses.snapshot();
      return {
        mode: stage.snapshot().mode,
        xp: q.xp + b.xp,
        level: q.level,
        questDefinitions: GAMEIA_QUEST_DEFINITIONS,
        quests: q,
        bosses: b,
        stage: stage.snapshot(),
      };
    },
  };
}

const DEFAULT_REMOTE_URL = 'https://gameia-demo.coloradostartups.workers.dev/mcp';
const VERIFY_MAX_BODY_BYTES = 4096;
const VERIFY_MAX_RESPONSE_BYTES = 65_536;

function validatePublicMcpUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    return { ok: false, error: 'invalid_url' };
  }
  if (parsed.protocol !== 'https:') return { ok: false, error: 'https_required' };
  if (parsed.username || parsed.password) return { ok: false, error: 'credentials_forbidden' };
  if (parsed.port && parsed.port !== '443') return { ok: false, error: 'port_443_only' };
  const host = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  if (
    !host ||
    !host.includes('.') ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.includes(':') ||
    host.includes('[') ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
    isBlockedPrcHost(host)
  ) {
    return { ok: false, error: 'blocked_host' };
  }
  return { ok: true, url: parsed.toString() };
}

async function readResponseTextCapped(response, maxBytes) {
  if (!response.body) return await response.text();
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

function sanitizeSlugParam(rawSlug) {
  const clean = String(rawSlug || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/^-+/, '')
    .slice(0, 64)
    .replace(/-+$/, '');
  return clean || 'gameia';
}

function sanitizeNameParam(rawName) {
  const stripped = String(rawName || '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ');
  const wellFormed = typeof stripped.toWellFormed === 'function' ? stripped.toWellFormed() : stripped;
  const trimmed = Array.from(wellFormed.trim()).slice(0, 64).join('').trim();
  return trimmed || 'Gameia';
}

function parseRpcPayloadText(probeRes, rawText) {
  const contentType = String(probeRes.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/event-stream')) {
    const lines = rawText.split(/\r?\n/);
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      const line = lines[i].trim();
      if (!line.startsWith('data:')) continue;
      const candidate = line.slice(5).trim();
      if (!candidate || candidate === '[DONE]') continue;
      try {
        return JSON.parse(candidate);
      } catch { /* try previous event line */ }
    }
    return null;
  }
  try {
    return JSON.parse(rawText);
  } catch {
    return null;
  }
}

export function createGameiaServerCardHandler(remoteUrl = DEFAULT_REMOTE_URL) {
  const card = buildServerCard({
    name: 'io.github.Colorado-Startups/gameia',
    title: 'Gameia (ga-MAY-uh) Character App Factory',
    description: 'Mother Gaia app factory: 5 archetypes, 13 non-PRC OSS tools, opt-in Workers AI, and /mcp.',
    version: '0.1.0',
    remoteUrl,
  });
  return createServerCardHandler({ default: card }, { basePath: '/mcp' });
}

export function createWorkerHandler(opts = {}) {
  const state = createGameiaState();
  const cardHandlers = new Map();
  const verifyLimiter = createRateLimiter({ maxRequests: 15, windowMs: 60_000, maxKeys: 1000 });
  const verifyFetch = opts.verifyFetch ?? ((...args) => globalThis.fetch(...args));

  function getCardHandler(request, runtimeCtx) {
    if (opts.serverCardHandler) return opts.serverCardHandler;
    const reqUrl = new URL(request.url);
    const resolvedUrl =
      String(opts.remoteUrl || runtimeCtx?.env?.MCP_REMOTE_URL || '').trim() ||
      (reqUrl.protocol === 'https:' ? `${reqUrl.origin}/mcp` : DEFAULT_REMOTE_URL);
    if (cardHandlers.has(resolvedUrl)) return cardHandlers.get(resolvedUrl);
    if (cardHandlers.size >= 32) cardHandlers.clear();
    const handler = createGameiaServerCardHandler(resolvedUrl);
    cardHandlers.set(resolvedUrl, handler);
    return handler;
  }

  const gameTools = createGameMcpTools({
    getState: () => state.snapshot(),
    previewAction: (args) => ({
      ok: true,
      dryRun: true,
      action: args.action,
      targetId: args.targetId ?? null,
    }),
    performAction: (args, ctx) => {
      if (
        !ctx?.auth?.ok ||
        !ctx?.auth?.via ||
        ctx.auth.via === 'none' ||
        ctx.auth.via === 'public_discovery'
      ) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: 'Live mutations require configured auth; pass dryRun: true in public sample mode.',
            },
          ],
        };
      }
      if (args.action === 'complete_quest' && args.targetId && args.evidence) {
        return { ok: true, result: state.quests.completeQuest(String(args.targetId), String(args.evidence)) };
      }
      if (args.action === 'toggle_sample_mode') {
        const nextMode = state.stage.snapshot().mode === 'sample' ? 'live' : 'sample';
        state.stage.setMode(nextMode);
        return { ok: true, mode: nextMode };
      }
      return {
        isError: true,
        content: [{ type: 'text', text: `Unsupported game_act action: ${String(args.action)}` }],
      };
    },
  });

  const forgeTools = [
    {
      name: 'gameia_list_archetypes',
      description: 'Lists the 5 Gameia character app starter archetypes and default domain tools.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: {
        title: 'List Archetypes',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      handler: () => ({
        archetypes: Object.values(STARTER_ARCHETYPES),
      }),
    },
    {
      name: 'gameia_validate_blueprint',
      description: 'Validates a candidate character app blueprint against non-PRC OSS rules and disclosure checks.',
      inputSchema: {
        type: 'object',
        required: ['id', 'name', 'tagline', 'disclosure'],
        properties: {
          id: { type: 'string', minLength: 2, maxLength: 40 },
          name: { type: 'string', minLength: 1, maxLength: 80 },
          tagline: { type: 'string', minLength: 5, maxLength: 160 },
          disclosure: { type: 'string', minLength: 10, maxLength: 300 },
          archetype: { type: 'string', enum: ['directory', 'calendar', 'community', 'workflow', 'custom'] },
        },
        additionalProperties: false,
      },
      annotations: {
        title: 'Validate Blueprint',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      handler: (args) => {
        const check = validateBlueprint(args);
        return { ok: check.ok, errors: check.errors, blueprint: check.blueprint };
      },
    },
    {
      name: 'gameia_forge_app',
      description: 'Previews a deterministic Character App Forge plan (Apache-2.0 engine + optional $99 Store companion).',
      inputSchema: {
        type: 'object',
        required: ['id', 'name'],
        properties: {
          id: { type: 'string', minLength: 2, maxLength: 40 },
          name: { type: 'string', minLength: 1, maxLength: 80 },
          archetype: { type: 'string', enum: ['directory', 'calendar', 'community', 'workflow', 'custom'] },
        },
        additionalProperties: false,
      },
      annotations: {
        title: 'Preview App Forge',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      handler: (args) => {
        const arch = String(args.archetype || 'workflow');
        const check = validateBlueprint({
          id: String(args.id),
          name: String(args.name),
          tagline: `${args.name} character app forged by Gameia.`,
          disclosure: `${args.name} is an open-source AI-powered Hero Agent character app. Verify before shipping.`,
          archetype: arch,
        });
        if (!check.ok) {
          return { ok: false, errors: check.errors };
        }
        return {
          ok: true,
          preview: true,
          engineRepo: `${check.blueprint.repoOwner}/${check.blueprint.id}`,
          storeCompanionRepo: `${check.blueprint.repoOwner}/${check.blueprint.id}-app`,
          linuxFree: true,
          storePriceUsd: 99,
          ossPipelines: OSS_SUMMARY,
        };
      },
    },
    {
      name: 'gameia_pipeline_status',
      description: 'Reports enabled non-PRC open-weight pipelines, disabled optional paid BYO adapters, and opt-in cardless Workers AI status.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: {
        title: 'Pipeline Status',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      handler: () => ({
        ossFirst: true,
        enabledOss: OSS_SUMMARY,
        workersAiOptIn: false,
        optionalPaidDefaults: Object.fromEntries(
          Object.keys(OPTIONAL_PAID_ADAPTERS).map((key) => [key, false]),
        ),
      }),
    },
  ];

  const mcpHandler = createMcpWorkerHandler({
    server: {
      name: 'Colorado-Startups/gameia',
      version: '0.1.0',
    },
    tools: [...gameTools, ...forgeTools],
    auth: opts.auth ?? { mode: 'none' },
  });

  return async function workerHandler(request, runtimeCtx = {}) {
    const url = new URL(request.url);
    if (url.pathname === '/health' || url.pathname === '/api/health') {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405);
      }
      return jsonResponse({ ok: true, character: 'gameia', version: '0.1.0', mode: state.snapshot().mode });
    }
    if (url.pathname === '/api/clients') {
      if (request.method !== 'GET') {
        return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405);
      }
      const slug = sanitizeSlugParam(url.searchParams.get('slug'));
      const name = sanitizeNameParam(url.searchParams.get('name'));
      const rawMcp = url.searchParams.get('mcpUrl');
      const fallbackUrl =
        String(opts.remoteUrl || runtimeCtx?.env?.MCP_REMOTE_URL || '').trim() ||
        (url.protocol === 'https:' ? `${url.origin}/mcp` : DEFAULT_REMOTE_URL);
      const checkedMcp = rawMcp ? validatePublicMcpUrl(rawMcp) : { ok: true, url: fallbackUrl };
      let mcpUrl = checkedMcp.ok ? checkedMcp.url : fallbackUrl;
      let clients;
      try {
        clients = AI_CLIENTS.map((client) => renderClientRecipe(client, { slug, name, mcpUrl }));
      } catch {
        mcpUrl = fallbackUrl;
        try {
          clients = AI_CLIENTS.map((client) => renderClientRecipe(client, { slug, name, mcpUrl }));
        } catch {
          mcpUrl = DEFAULT_REMOTE_URL;
          clients = AI_CLIENTS.map((client) => renderClientRecipe(client, { slug: 'gameia', name: 'Gameia', mcpUrl }));
        }
      }
      return jsonResponse({ ok: true, mcpUrl, count: clients.length, clients }, 200, {
        'cache-control': 'no-store',
      });
    }
    if (url.pathname === '/api/verify-mcp') {
      if (request.method !== 'POST') {
        return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405);
      }
      const csrf = await checkOriginAndCsrf(request, url.origin, {
        allowMissingOrigin: true,
        allowedFetchSites: ['same-origin', 'none'],
      });
      if (!csrf.ok) return jsonResponse({ ok: false, error: csrf.error }, csrf.status);
      const clientIp = request.headers.get('cf-connecting-ip') || 'local';
      const rate = verifyLimiter.check(clientIp);
      if (!rate.allowed) {
        return jsonResponse({ ok: false, error: 'rate_limited' }, 429, {
          'retry-after': String(rate.retryAfterSec),
        });
      }
      const bodyResult = await readBoundedBody(request, VERIFY_MAX_BODY_BYTES);
      if (!bodyResult.ok) return jsonResponse({ ok: false, error: bodyResult.error }, bodyResult.status);
      let payload;
      try {
        payload = JSON.parse(bodyResult.text || '{}');
      } catch {
        return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
      }
      const validated = validatePublicMcpUrl(payload?.mcpUrl);
      if (!validated.ok) return jsonResponse({ ok: false, error: validated.error }, 400);
      try {
        const probeRes = await verifyFetch(validated.url, {
          method: 'POST',
          redirect: 'manual',
          signal: AbortSignal.timeout(5000),
          headers: {
            'content-type': 'application/json',
            accept: 'application/json, text/event-stream',
          },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'initialize',
            params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'gameia-probe', version: '0.1.0' } },
          }),
        });
        if (probeRes.status >= 300 && probeRes.status < 400) {
          await probeRes.body?.cancel?.().catch(() => {});
          return jsonResponse({ ok: false, error: 'redirect_blocked', status: probeRes.status }, 200);
        }
        const rawText = await readResponseTextCapped(probeRes, VERIFY_MAX_RESPONSE_BYTES);
        if (rawText === null) return jsonResponse({ ok: false, error: 'response_too_large' }, 200);
        const rpc = parseRpcPayloadText(probeRes, rawText);
        if (!rpc || typeof rpc !== 'object') {
          return jsonResponse({ ok: false, error: 'non_json_response', status: probeRes.status }, 200);
        }
        return jsonResponse({
          ok: probeRes.ok && Boolean(rpc?.result?.serverInfo || rpc?.result?.protocolVersion),
          status: probeRes.status,
          protocolVersion: rpc?.result?.protocolVersion ?? null,
          serverInfo: rpc?.result?.serverInfo ?? null,
        });
      } catch (err) {
        return jsonResponse({ ok: false, error: err?.name === 'TimeoutError' ? 'timeout' : 'fetch_failed' }, 200);
      }
    }
    if (url.pathname === '/mcp/server-card' || url.pathname === '/.well-known/mcp/server-card.json') {
      const cardReq = url.pathname === '/.well-known/mcp/server-card.json'
        ? new Request(`${url.origin}/mcp/server-card`, request)
        : request;
      const cardResp = await getCardHandler(request, runtimeCtx)(cardReq, runtimeCtx);
      if (cardResp) return cardResp;
    }
    return mcpHandler(request, runtimeCtx);
  };
}

const defaultHandler = createWorkerHandler();

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (
      url.pathname === '/mcp' ||
      url.pathname === '/mcp/server-card' ||
      url.pathname === '/health' ||
      url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/.well-known/')
    ) {
      return defaultHandler(request, { env, ctx });
    }
    if (env?.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request);
    }
    return defaultHandler(request, { env, ctx });
  },
};
