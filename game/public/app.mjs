// SPDX-License-Identifier: Apache-2.0
// Zero-bundler Mother Gaia 3D Forge UI (strict CSP + GLB 2.0 loader + safe DOM APIs).
// v1 ships Sample Mode + 8-triangle wireframe stage; onboarding wizard (#10) and PBR 3D stage (#11) follow next.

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
  'blender-3d (GPL-3.0)',
  'blender-mcp (MIT / MCP)',
  'blender-rigify (GPL-3.0)',
  'gltf-transform (MIT)',
  'meshoptimizer (MIT)',
  'ktx2-basis (Apache-2.0)',
  'comfyui-flux2-klein-4b (Apache-2.0)',
  'material-maker (MIT)',
  'comfyui-mochi-1 (Apache-2.0)',
  'threejs-webgl (MIT)',
  'pixijs-2d (MIT)',
  'godot-mcp (MIT)',
  'kokoro-webaudio (Apache-2.0)',
];

const PAID_BYO_ADAPTERS = [
  { id: 'meshy3d', label: 'Meshy 3D (Optional BYO key · Off by default)' },
  { id: 'riveEditor', label: 'Rive Paid Editor (Optional seat · Off by default)' },
  { id: 'elevenLabs', label: 'ElevenLabs Voice (Optional API · Off by default)' },
  { id: 'suno', label: 'Suno Soundtrack (Optional SaaS · Off by default)' },
  { id: 'briaFibo2', label: 'Bria Fibo 2.0 (2,000 free/mo w/ card · Off by default)' },
];

const GLTF_MAGIC = 0x46546c67;

export function extractGlbWireframe(buffer) {
  const view = new DataView(buffer);
  if (buffer.byteLength < 20 || view.getUint32(0, true) !== GLTF_MAGIC) {
    throw new Error('Invalid GLB header');
  }
  const jsonLen = view.getUint32(12, true);
  const jsonBytes = new Uint8Array(buffer, 20, jsonLen);
  const gltf = JSON.parse(new TextDecoder().decode(jsonBytes));
  const binHeaderOffset = 20 + jsonLen;
  if (binHeaderOffset + 8 > buffer.byteLength) {
    throw new Error('Missing GLB binary chunk');
  }
  const binLen = view.getUint32(binHeaderOffset, true);
  const binStart = binHeaderOffset + 8;

  const prim = gltf.meshes?.[0]?.primitives?.[0];
  const posIdx = prim?.attributes?.POSITION;
  if (typeof posIdx !== 'number') {
    throw new Error('GLB primitive missing POSITION attribute');
  }
  const posAcc = gltf.accessors[posIdx];
  const posBv = gltf.bufferViews[posAcc.bufferView];
  const posByteOffset = binStart + (posBv.byteOffset ?? 0) + (posAcc.byteOffset ?? 0);
  const vertices = [];
  for (let i = 0; i < posAcc.count; i += 1) {
    const base = posByteOffset + i * 12;
    vertices.push([
      view.getFloat32(base, true),
      view.getFloat32(base + 4, true),
      view.getFloat32(base + 8, true),
    ]);
  }

  const edges = [];
  if (typeof prim.indices === 'number') {
    const idxAcc = gltf.accessors[prim.indices];
    const idxBv = gltf.bufferViews[idxAcc.bufferView];
    const idxStart = binStart + (idxBv.byteOffset ?? 0) + (idxAcc.byteOffset ?? 0);
    const readIdx = idxAcc.componentType === 5125
      ? (k) => view.getUint32(idxStart + k * 4, true)
      : (k) => view.getUint16(idxStart + k * 2, true);
    for (let i = 0; i + 2 < idxAcc.count; i += 3) {
      const a = readIdx(i);
      const b = readIdx(i + 1);
      const c = readIdx(i + 2);
      edges.push([a, b], [b, c], [c, a]);
    }
  }
  if (binLen <= 0 || vertices.length === 0) {
    throw new Error('Empty GLB mesh');
  }
  return { vertices, edges, triangles: Math.floor(edges.length / 3) };
}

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

function drawMeshFrame(canvas, mesh, angleRad, mode) {
  if (!canvas || typeof canvas.getContext !== 'function') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#0b1437';
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h / 2 + 6;
  const scale = 72;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  if (mesh && mesh.vertices.length > 0) {
    const projected = mesh.vertices.map(([vx, vy, vz]) => {
      const rx = vx * cosA - vz * sinA;
      const rz = vx * sinA + vz * cosA;
      const py = vy * 0.9 - rz * 0.25;
      return [cx + rx * scale, cy - py * scale];
    });
    ctx.strokeStyle = mode === 'live' ? '#34d399' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [a, b] of mesh.edges) {
      const p1 = projected[a];
      const p2 = projected[b];
      if (!p1 || !p2) continue;
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
    }
    ctx.stroke();
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 13px system-ui, sans-serif';
  const statusLabel = mesh
    ? `gameia.glb (${mesh.triangles} tris) · ${mode.toUpperCase()}`
    : `Loading gameia.glb... · ${mode.toUpperCase()}`;
  ctx.fillText(statusLabel, 14, 24);
}

export function bootGameiaStage(doc = globalThis.document) {
  const prefersReducedMotion = Boolean(
    globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches,
  );
  const state = {
    mode: 'sample',
    motionPaused: prefersReducedMotion,
    muted: false,
    selectedArchetype: 'workflow',
    angle: 0.45,
    mesh: null,
    timerId: null,
    serverConnected: false,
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
  const stageMeta = doc.getElementById('stageMeta');
  const sampleBtn = doc.getElementById('sampleToggle');
  const motionBtn = doc.getElementById('motionToggle');
  const muteBtn = doc.getElementById('muteToggle');

  if (motionBtn) {
    motionBtn.textContent = state.motionPaused ? 'Resume motion' : 'Pause motion';
  }
  drawMeshFrame(canvas, state.mesh, state.angle, state.mode);

  const syncMotionLoop = () => {
    if (state.motionPaused) {
      if (state.timerId !== null && typeof globalThis.clearInterval === 'function') {
        globalThis.clearInterval(state.timerId);
        state.timerId = null;
      }
      return;
    }
    if (state.timerId === null && canvas && typeof globalThis.setInterval === 'function') {
      state.timerId = globalThis.setInterval(() => {
        if (state.motionPaused) return;
        state.angle += 0.035;
        drawMeshFrame(canvas, state.mesh, state.angle, state.mode);
      }, 50);
    }
  };

  if (typeof globalThis.fetch === 'function') {
    void globalThis
      .fetch('./assets/gameia.glb')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((buf) => {
        state.mesh = extractGlbWireframe(buf);
        if (stageMeta) {
          stageMeta.textContent = `Loaded gameia.glb (${state.mesh.triangles} triangles · <=25,000 budget · ${state.mode} mode)`;
        }
        drawMeshFrame(canvas, state.mesh, state.angle, state.mode);
      })
      .catch(() => {
        if (stageMeta) {
          stageMeta.textContent = 'Sample preview active (gameia.glb offline fallback)';
        }
      });
  }

  sampleBtn?.addEventListener('click', async () => {
    if (state.mode === 'sample') {
      if (typeof globalThis.fetch === 'function') {
        try {
          const res = await globalThis.fetch('/.well-known/mcp/server-card.json');
          if (res.ok) {
            const card = await res.json();
            if (card && typeof card === 'object' && (card.serverInfo?.name || card.name || card.protocolVersion)) {
              state.mode = 'live';
              state.serverConnected = true;
              sampleBtn.textContent = 'Live /mcp: Connected';
              if (stageMeta) stageMeta.textContent = 'Connected to live Gameia /mcp Worker endpoint.';
              drawMeshFrame(canvas, state.mesh, state.angle, state.mode);
              return;
            }
          }
        } catch {
          // Stay cleanly in Sample Mode if no Worker /mcp endpoint responds with valid JSON.
        }
      }
      state.serverConnected = false;
      sampleBtn.textContent = 'Sample Mode: On (No /mcp Paired)';
      if (stageMeta) {
        stageMeta.textContent = 'No live /mcp endpoint paired yet; staying safely in Sample Mode ($0).';
      }
      return;
    }
    state.mode = 'sample';
    state.serverConnected = false;
    sampleBtn.textContent = 'Sample Mode: On ($0)';
    if (stageMeta) {
      stageMeta.textContent = state.mesh
        ? `Loaded gameia.glb (${state.mesh.triangles} triangles · <=25,000 budget · sample mode)`
        : 'Sample Mode active ($0).';
    }
    drawMeshFrame(canvas, state.mesh, state.angle, state.mode);
  });

  motionBtn?.addEventListener('click', () => {
    state.motionPaused = !state.motionPaused;
    motionBtn.textContent = state.motionPaused ? 'Resume motion' : 'Pause motion';
    syncMotionLoop();
  });

  muteBtn?.addEventListener('click', () => {
    state.muted = !state.muted;
    muteBtn.textContent = state.muted ? 'Unmute audio' : 'Mute audio';
  });

  syncMotionLoop();

  return state;
}

if (typeof globalThis.document !== 'undefined') {
  bootGameiaStage(globalThis.document);
}
