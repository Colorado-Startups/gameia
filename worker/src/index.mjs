// SPDX-License-Identifier: Apache-2.0
// Dual-spec Cloudflare Worker serving Mother Gaia 3D Forge UI assets + /mcp + SEP-2127 server card.

import {
  buildServerCard,
  createMcpWorkerHandler,
  createServerCardHandler,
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
  DEFAULT_OSS_MODEL_IDS,
  OPTIONAL_PAID_ADAPTERS,
} from '@colorado-startups/character-kit/registry';

export const GAMEIA_QUEST_DEFINITIONS = Object.freeze([
  { id: 'connect_ai', title: 'Connect an AI desktop client', xp: 100 },
  { id: 'github_repo', title: 'Initialize public character repo', xp: 100 },
  { id: 'cloudflare_mcp', title: 'Deploy $0 /mcp Cloudflare Worker', xp: 150 },
  { id: 'pairing_check', title: 'Verify 5-step pairing and boss shields', xp: 150 },
]);

export const GAMEIA_BOSS_DEFINITIONS = Object.freeze([
  { id: 'csp_shield', title: 'Strict CSP Shield', shield: 'Security', category: 'security', xp: 100 },
  { id: 'disclosure_shield', title: 'AI Agent Disclosure Shield', shield: 'Privacy', category: 'privacy', xp: 100 },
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

export function createGameiaServerCardHandler(remoteUrl = 'https://gameia-demo.workers.dev/mcp') {
  const card = buildServerCard({
    name: 'io.github.Colorado-Startups/gameia',
    title: 'Gameia (ga-MAY-uh) Character App Factory',
    description: 'Mother Gaia Character App Factory with 5 archetypes, 13 non-PRC OSS tools, opt-in Workers AI, and /mcp Worker.',
    version: '0.1.0',
    remoteUrl,
  });
  return createServerCardHandler({ default: card }, { basePath: '/mcp' });
}

export function createWorkerHandler(opts = {}) {
  const state = createGameiaState();
  const cardHandler = opts.serverCardHandler ?? createGameiaServerCardHandler(opts.remoteUrl);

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
          disclosure: `${args.name} is an open-source AI agent character app. Verify before shipping.`,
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
    if (url.pathname === '/mcp/server-card' || url.pathname === '/.well-known/mcp/server-card.json') {
      const cardReq = url.pathname === '/.well-known/mcp/server-card.json'
        ? new Request(`${url.origin}/mcp/server-card`, request)
        : request;
      const cardResp = await cardHandler(cardReq, runtimeCtx);
      if (cardResp) return cardResp;
    }
    return mcpHandler(request, runtimeCtx);
  };
}

const defaultHandler = createWorkerHandler();

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/mcp' || url.pathname === '/mcp/server-card' || url.pathname.startsWith('/.well-known/')) {
      return defaultHandler(request, { env, ctx });
    }
    if (env?.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request);
    }
    return defaultHandler(request, { env, ctx });
  },
};
