// SPDX-License-Identifier: Apache-2.0
// Zero-bundler Mother Gaia 3D Forge UI (strict CSP + safe DOM APIs).

const SETUP_STEPS = [
  '1 Connect AI Desktop (14 clients)',
  '2 Create Public GitHub Repo',
  '3 Deploy $0 Cloudflare /mcp Worker',
  '4 Run Live Pairing Check',
  '5 Play & Forge New Character Apps',
];

const ARCHETYPES = [
  { id: 'directory', label: 'Resource Directory & Atlas' },
  { id: 'calendar', label: 'Topic & Region Calendar' },
  { id: 'community', label: 'Gamified Community Guild' },
  { id: 'workflow', label: 'AI Assistant & Workflow Hub' },
  { id: 'custom', label: 'Custom Character App' },
];

const BOSS_AUDITS = [
  { shield: 'Security', title: 'Strict CSP + No Secret Exposure', xp: 100 },
  { shield: 'Privacy', title: 'Explicit AI Agent Disclosure', xp: 100 },
  { shield: 'Reliability', title: 'Dual-Spec MCP + Conformance Tests', xp: 100 },
  { shield: 'Budget', title: '0 Crons & GLB <= 25,000 Triangles', xp: 100 },
  { shield: 'Licensing', title: '100% Non-PRC Open-Weight Stack', xp: 100 },
];

const OSS_PIPELINES = [
  'blender-3d (GPL-3.0 / Apache-2.0 MCP)',
  'blender-rigify (GPL-3.0)',
  'comfyui-flux-schnell (GPL-3.0 + Apache-2.0)',
  'shap-e-mit (MIT)',
  'threejs-webgl (MIT)',
  'godot-mcp (MIT)',
  'bevy (MIT / Apache-2.0)',
  'rive-oss-runtime (MIT)',
  'kokoro-webaudio (Apache-2.0)',
];

const PAID_BYO_ADAPTERS = [
  { id: 'meshy3d', label: 'Meshy 3D (Optional BYO key · Off by default)' },
  { id: 'riveEditor', label: 'Rive Paid Editor (Optional seat · Off by default)' },
  { id: 'elevenLabs', label: 'ElevenLabs Voice (Optional API · Off by default)' },
  { id: 'suno', label: 'Suno Soundtrack (Optional SaaS · Off by default)' },
];

function fillListPanel(doc, panelId, title, items, ordered = false, badgeClass = '') {
  const host = doc.getElementById(panelId);
  if (!host) return;
  host.textContent = '';
  const h2 = doc.createElement('h2');
  h2.textContent = title;
  host.appendChild(h2);
  const list = doc.createElement(ordered ? 'ol' : 'ul');
  list.className = ordered ? 'step-list' : 'chip-list';
  for (const label of items) {
    const li = doc.createElement('li');
    if (badgeClass) li.className = badgeClass;
    li.textContent = label;
    list.appendChild(li);
  }
  host.appendChild(list);
}

function drawStageFrame(canvas, angleRad, mode) {
  if (!canvas || typeof canvas.getContext !== 'function') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#0b1437';
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h / 2;
  const r = 68;
  ctx.strokeStyle = mode === 'sample' ? '#38bdf8' : '#34d399';
  ctx.lineWidth = 2;

  const pts = [];
  for (let i = 0; i < 6; i += 1) {
    const a = angleRad + (i * Math.PI) / 3;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * (r * 0.55)]);
  }
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 1) {
    const next = pts[(i + 1) % pts.length];
    ctx.moveTo(pts[i][0], pts[i][1]);
    ctx.lineTo(next[0], next[1]);
    ctx.moveTo(pts[i][0], pts[i][1]);
    ctx.lineTo(cx, cy - 58);
    ctx.moveTo(pts[i][0], pts[i][1]);
    ctx.lineTo(cx, cy + 58);
  }
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(`Mother Gaia Forge · Mode: ${mode.toUpperCase()}`, 14, 24);
}

export function bootGameiaStage(doc = globalThis.document) {
  const state = {
    mode: 'sample',
    motionPaused: false,
    muted: false,
    selectedArchetype: 'workflow',
    angle: 0.4,
    timerId: null,
  };
  if (!doc || typeof doc.getElementById !== 'function') {
    return state;
  }

  fillListPanel(doc, 'wizardPanel', '5-Step Guided Setup', SETUP_STEPS, true);
  fillListPanel(
    doc,
    'archetypePanel',
    '5 Starter Blueprint Archetypes',
    ARCHETYPES.map((a) => `${a.id}: ${a.label}`),
  );
  fillListPanel(
    doc,
    'bossPanel',
    '5 Boss Audit Shields',
    BOSS_AUDITS.map((b) => `[${b.shield}] ${b.title} (+${b.xp} XP)`),
  );
  fillListPanel(doc, 'ossPanel', 'Non-PRC Open-Weight Default Stack ($0)', OSS_PIPELINES, false, 'badge-oss');
  fillListPanel(
    doc,
    'paidPanel',
    'Optional Paid BYO Add-ons (Disabled)',
    PAID_BYO_ADAPTERS.map((p) => p.label),
    false,
    'badge-off',
  );

  const canvas = doc.getElementById('stageCanvas');
  drawStageFrame(canvas, state.angle, state.mode);

  const sampleBtn = doc.getElementById('sampleToggle');
  sampleBtn?.addEventListener('click', () => {
    state.mode = state.mode === 'sample' ? 'live' : 'sample';
    sampleBtn.textContent = state.mode === 'sample' ? 'Sample Mode: On ($0)' : 'Sample Mode: Live';
    drawStageFrame(canvas, state.angle, state.mode);
  });

  const motionBtn = doc.getElementById('motionToggle');
  motionBtn?.addEventListener('click', () => {
    state.motionPaused = !state.motionPaused;
    motionBtn.textContent = state.motionPaused ? 'Resume motion' : 'Pause motion';
  });

  const muteBtn = doc.getElementById('muteToggle');
  muteBtn?.addEventListener('click', () => {
    state.muted = !state.muted;
    muteBtn.textContent = state.muted ? 'Unmute audio' : 'Mute audio';
  });

  if (typeof globalThis.setInterval === 'function' && canvas) {
    state.timerId = globalThis.setInterval(() => {
      if (state.motionPaused) return;
      state.angle += 0.04;
      drawStageFrame(canvas, state.angle, state.mode);
    }, 50);
  }

  return state;
}

if (typeof globalThis.document !== 'undefined') {
  bootGameiaStage(globalThis.document);
}
