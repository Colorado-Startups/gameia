// SPDX-License-Identifier: Apache-2.0
// Zero-bundler Mother Gaia 3D Forge UI (strict CSP, click-to-load WebGL PBR, Canvas 2D fallback).

const SETUP_STEPS = ['1 AI Desktop', '2 GitHub Repo', '3 Cloudflare /mcp', '4 Live Check', '5 Play & Forge'];
const ARCHETYPES = [['directory', 'Resource Directory & Atlas', '#0ea5e9'], ['calendar', 'Topic & Region Calendar', '#8b5cf6'], ['community', 'Gamified Community Guild', '#10b981'], ['workflow', 'AI Assistant & Workflow Hub', '#38bdf8'], ['custom', 'Custom Character App', '#f59e0b']];
const BOSS_AUDITS = ['[Security] Strict CSP + Zero Secrets (+100 XP)', '[Privacy] AI Agent Disclosure (+100 XP)', '[Reliability] Dual-Spec MCP (+100 XP)', '[Budget] 0 Crons & GLB <= 25k Tris (+100 XP)', '[Licensing] Non-PRC Open Stack (+100 XP)'];
const OSS_PIPELINES = [
  'blender-3d (GPL-3.0-or-later)', 'blender-mcp (GPL-3.0-or-later)', 'blender-rigify (GPL-3.0-or-later)',
  'gltf-transform (MIT)', 'meshoptimizer (MIT)', 'ktx2-basis (Apache-2.0)',
  'comfyui-flux2-klein-4b (Apache-2.0)', 'material-maker (MIT)', 'comfyui-mochi-1 (Apache-2.0)',
  'threejs-webgl (MIT)', 'pixijs-2d (MIT)', 'godot-mcp (MIT)', 'kokoro-webaudio (Apache-2.0)',
];
const PAID_BYO = ['Meshy 3D (Off)', 'Rive Editor (Off)', 'ElevenLabs (Off)', 'Suno (Off)', 'Bria Fibo 2.0 (2k/mo w/ card, Off)'];
const CAMERA_PRESETS = { hero: [25, 12, 1], orbit: [135, 18, 1.15], inspect: [240, -8, 1.65] };
const CUE_TONES = { click: [660, 0.04], chime: [880, 0.12], seal: [523.25, 0.16] };
const FALLBACK_MESH = {
  vertices: [[0, 0.95, 0], [0.85, 0, 0], [0, 0, 0.85], [-0.85, 0, 0], [0, 0, -0.85], [0, -0.95, 0]],
  edges: [[0, 1], [1, 2], [2, 0], [0, 2], [2, 3], [3, 0], [0, 3], [3, 4], [4, 0], [0, 4], [4, 1], [1, 0], [5, 2], [2, 1], [1, 5], [5, 3], [3, 2], [2, 5], [5, 4], [4, 3], [3, 5], [5, 1], [1, 4], [4, 5]],
  triangles: 8,
};

export function extractGlbWireframe(buffer) {
  const v = new DataView(buffer);
  if (buffer.byteLength < 20 || v.getUint32(0, true) !== 0x46546c67) throw new Error('Invalid GLB header');
  const jl = v.getUint32(12, true), g = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jl)));
  if (28 + jl > buffer.byteLength) throw new Error('Missing GLB binary chunk');
  const bl = v.getUint32(20 + jl, true), bs = 28 + jl, p = g.meshes?.[0]?.primitives?.[0];
  if (typeof p?.attributes?.POSITION !== 'number') throw new Error('GLB primitive missing POSITION');
  const pa = g.accessors[p.attributes.POSITION], po = bs + (g.bufferViews[pa.bufferView].byteOffset ?? 0) + (pa.byteOffset ?? 0);
  const vertices = Array.from({ length: pa.count }, (_, i) => [v.getFloat32(po + i * 12, true), v.getFloat32(po + i * 12 + 4, true), v.getFloat32(po + i * 12 + 8, true)]);
  const edges = [];
  if (typeof p.indices === 'number') {
    const ia = g.accessors[p.indices], io = bs + (g.bufferViews[ia.bufferView].byteOffset ?? 0) + (ia.byteOffset ?? 0);
    const r = ia.componentType === 5125 ? (k) => v.getUint32(io + k * 4, true) : (k) => v.getUint16(io + k * 2, true);
    for (let i = 0; i + 2 < ia.count; i += 3) { const a = r(i), b = r(i + 1), c = r(i + 2); edges.push([a, b], [b, c], [c, a]); }
  }
  if (bl <= 0 || vertices.length === 0) throw new Error('Empty GLB mesh');
  return { vertices, edges, triangles: Math.floor(edges.length / 3) };
}

function fillListPanel(doc, id, title, items, ordered = false, badge = '') {
  const host = doc.getElementById(id);
  if (!host) return;
  host.textContent = '';
  const h2 = doc.createElement('h2'); h2.textContent = title; host.appendChild(h2);
  const list = doc.createElement(ordered ? 'ol' : 'ul');
  list.className = ordered ? 'step-list' : 'chip-list';
  for (const label of items) { const li = doc.createElement('li'); if (badge) li.className = badge; li.textContent = label; list.appendChild(li); }
  host.appendChild(list);
}

function createCuePlayer(isMuted) {
  let ctx = null;
  return (cueId) => {
    const Ctor = !isMuted() && (globalThis.AudioContext || globalThis.webkitAudioContext);
    if (typeof Ctor !== 'function') return false;
    try {
      ctx = ctx || new Ctor();
      const [freq, dur] = CUE_TONES[cueId] ?? CUE_TONES.click;
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.value = freq; gain.gain.value = 0.08;
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + dur);
      return true;
    } catch { return false; }
  };
}

function drawMeshFrame(canvas, s) {
  const ctx = canvas?.getContext?.('2d');
  if (!ctx) return;
  const w = canvas.width, h = canvas.height, mesh = s.mesh ?? FALLBACK_MESH;
  const arch = ARCHETYPES.find((a) => a[0] === s.selectedArchetype) ?? ARCHETYPES[3];
  ctx.fillStyle = s.theme === 'dark' ? '#020617' : '#0b1437';
  ctx.fillRect(0, 0, w, h);
  const y = (s.cameraYawDeg * Math.PI) / 180, p = (s.cameraPitchDeg * Math.PI) / 180;
  const cY = Math.cos(y), sY = Math.sin(y), cP = Math.cos(p), sP = Math.sin(p), sc = 68 * s.cameraZoom;
  const pts = mesh.vertices.map(([vx, vy, vz]) => { const rx = vx * cY - vz * sY, rz = vx * sY + vz * cY; return [w / 2 + rx * sc, h / 2 + 8 - (vy * cP - rz * sP) * sc]; });
  ctx.strokeStyle = s.mode === 'live' ? '#34d399' : arch[2];
  ctx.lineWidth = 2; ctx.beginPath();
  for (const [a, b] of mesh.edges) if (pts[a] && pts[b]) { ctx.moveTo(pts[a][0], pts[a][1]); ctx.lineTo(pts[b][0], pts[b][1]); }
  ctx.stroke();
  ctx.fillStyle = '#f8fafc'; ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(`${arch[0].toUpperCase()} (${mesh.triangles} tris) · ${s.lightingPreset} · ${s.mode.toUpperCase()}`, 14, 24);
}

export function bootGameiaStage(doc = globalThis.document) {
  const reduced = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  const state = {
    mode: 'sample', theme: 'light', motionPaused: reduced, muted: false, selectedArchetype: 'workflow',
    lightingPreset: 'studio', cameraPreset: 'hero', cameraYawDeg: 25, cameraPitchDeg: 12, cameraZoom: 1,
    angle: 0.45, stageLoaded: false, renderMode: '2d', mesh: null, glbReport: null, glHandle: null, timerId: null, serverConnected: false,
  };
  if (!doc || typeof doc.getElementById !== 'function') return state;

  fillListPanel(doc, 'wizardPanel', '5-Step Guided Setup', SETUP_STEPS, true);
  fillListPanel(doc, 'archetypePanel', '5 Starter Blueprint Archetypes', ARCHETYPES.map((a) => `${a[0]}: ${a[1]}`));
  fillListPanel(doc, 'bossPanel', '5 Boss Audit Shields', BOSS_AUDITS);
  fillListPanel(doc, 'ossPanel', 'Non-PRC Open-Weight Stack ($0)', OSS_PIPELINES, false, 'badge-oss');
  fillListPanel(doc, 'paidPanel', 'Optional Paid BYO Add-ons (Disabled)', PAID_BYO, false, 'badge-off');

  const g = (id) => doc.getElementById(id), q = (s) => (typeof doc.querySelectorAll === 'function' ? [...doc.querySelectorAll(s)] : []);
  const canvas = g('stageCanvas'), glCanvas = g('stageGlCanvas'), stageMeta = g('stageMeta'), camStatus = g('cameraStatus');
  const archNote = g('archetypeStageNote'), glbStats = g('glbStats'), loadBtn = g('load3dBtn'), glbFile = g('glbFileInput');
  const sampleBtn = g('sampleToggle'), motionBtn = g('motionToggle'), muteBtn = g('muteToggle'), cueBtn = g('audioCueBtn'), themeBtn = g('themeToggle');
  const yawIn = g('cameraYaw'), yawOut = g('cameraYawValue'), pitchIn = g('cameraPitch'), pitchOut = g('cameraPitchValue'), zoomIn = g('cameraZoom'), zoomOut = g('cameraZoomValue');
  const lightBtns = q('[data-lighting-preset]'), camBtns = q('[data-camera-preset]'), archBtns = q('[data-archetype-preview]');
  const playCue = createCuePlayer(() => state.muted);

  const renderAll = () => {
    doc.documentElement?.setAttribute?.('data-theme', state.theme);
    if (themeBtn) { themeBtn.textContent = `Theme: ${state.theme === 'dark' ? 'Dark' : 'Light'}`; themeBtn.setAttribute?.('aria-pressed', String(state.theme === 'dark')); }
    if (yawIn) yawIn.value = String(Math.round(state.cameraYawDeg));
    if (yawOut) yawOut.textContent = `${Math.round(state.cameraYawDeg)} deg`;
    if (pitchIn) pitchIn.value = String(Math.round(state.cameraPitchDeg));
    if (pitchOut) pitchOut.textContent = `${Math.round(state.cameraPitchDeg)} deg`;
    if (zoomIn) zoomIn.value = String(state.cameraZoom);
    if (zoomOut) zoomOut.textContent = `${state.cameraZoom.toFixed(2)}x`;
    if (camStatus) camStatus.textContent = `Lighting: ${state.lightingPreset} | Camera: ${state.cameraPreset} (${Math.round(state.cameraYawDeg)} deg, pitch ${Math.round(state.cameraPitchDeg)} deg, ${state.cameraZoom.toFixed(2)}x)`;
    for (const b of lightBtns) b.setAttribute?.('aria-pressed', String(b.dataset?.lightingPreset === state.lightingPreset));
    for (const b of camBtns) b.setAttribute?.('aria-pressed', String(b.dataset?.cameraPreset === state.cameraPreset));
    for (const b of archBtns) b.setAttribute?.('aria-pressed', String(b.dataset?.archetypePreview === state.selectedArchetype));
    if (state.glHandle?.ok) state.glHandle.update({ ...state, archetype: state.selectedArchetype });
    else drawMeshFrame(canvas, state);
  };

  let loadSeq = 0;
  state.loadStage = async (customBuf = null, customName = 'gameia.glb') => {
    const seq = ++loadSeq;
    try {
      const glMod = await import('./stage-gl.mjs');
      let buf = customBuf;
      if (!buf) { const res = await globalThis.fetch?.('./assets/gameia.glb'); if (!res?.ok) throw new Error(`HTTP ${res?.status ?? 'unavailable'}`); buf = await res.arrayBuffer(); }
      if (seq !== loadSeq) return { ok: false, aborted: true };
      const r = glMod.inspectGlbArrayBuffer(buf, customName);
      if (state.glHandle?.setMesh) state.glHandle.setMesh(r, { ...state, archetype: state.selectedArchetype });
      else {
        const mounted = glMod.mountPbrStage(glCanvas ?? canvas, r, { ...state, archetype: state.selectedArchetype });
        if (seq !== loadSeq) { mounted.dispose?.(); return { ok: false, aborted: true }; }
        state.glHandle = mounted.ok ? mounted : null; state.renderMode = mounted.ok ? 'webgl' : '2d';
        if (mounted.ok && glCanvas && canvas && glCanvas !== canvas) { glCanvas.hidden = false; canvas.hidden = true; }
      }
      state.stageLoaded = true; state.mesh = r; state.glbReport = r;
      if (loadBtn) { loadBtn.textContent = state.renderMode === 'webgl' ? '3D WebGL Active' : '3D Stage Loaded (2D Fallback)'; loadBtn.setAttribute?.('aria-pressed', 'true'); }
      if (glbStats) glbStats.textContent = `${r.name}: ${(r.byteLength / 1024).toFixed(2)} KiB (<= 8 MiB ok) | ${r.triangles} tris (<= 25,000 ok) | meshes: ${r.meshCount}, materials: ${r.materialCount}, nodes: ${r.nodeCount} | ${r.hasEmbeddedNormals ? 'embedded normals' : 'computed flat/vertex normals'}`;
      if (stageMeta) stageMeta.textContent = `Loaded ${r.name} (${r.triangles} tris · <=25k · ${state.renderMode.toUpperCase()} · ${state.mode})`;
      renderAll(); return { ok: true, renderMode: state.renderMode, report: r };
    } catch (err) {
      if (seq !== loadSeq) return { ok: false, aborted: true };
      state.glHandle?.dispose?.(); state.glHandle = null; state.stageLoaded = false; state.renderMode = '2d';
      if (glCanvas && canvas && glCanvas !== canvas) { glCanvas.hidden = true; canvas.hidden = false; }
      if (loadBtn) { loadBtn.textContent = 'Load 3D Stage'; loadBtn.setAttribute?.('aria-pressed', 'false'); }
      if (glbStats) glbStats.textContent = `GLB Inspector error: ${err.message}`;
      if (stageMeta) stageMeta.textContent = `Stage fallback (${err.message})`;
      renderAll(); return { ok: false, error: err.message };
    }
  };

  const syncMotion = () => {
    if (state.motionPaused) { if (state.timerId !== null) { globalThis.clearInterval?.(state.timerId); state.timerId = null; } return; }
    if (state.timerId === null && canvas && typeof globalThis.setInterval === 'function') {
      state.timerId = globalThis.setInterval(() => { if (!state.motionPaused) { state.cameraYawDeg = (state.cameraYawDeg + 2) % 360; state.angle = (state.cameraYawDeg * Math.PI) / 180; renderAll(); } }, 50);
    }
  };

  if (motionBtn) motionBtn.textContent = state.motionPaused ? 'Resume motion' : 'Pause motion';
  renderAll(); syncMotion();

  loadBtn?.addEventListener('click', () => { playCue('chime'); void state.loadStage(); });
  glbFile?.addEventListener('change', async () => { const f = glbFile.files?.[0]; if (f) await state.loadStage(await f.arrayBuffer(), f.name); });
  for (const b of lightBtns) b.addEventListener('click', () => { state.lightingPreset = b.dataset.lightingPreset; playCue('click'); renderAll(); });
  for (const b of camBtns) b.addEventListener('click', () => { const p = CAMERA_PRESETS[b.dataset.cameraPreset]; if (p) { state.cameraPreset = b.dataset.cameraPreset; [state.cameraYawDeg, state.cameraPitchDeg, state.cameraZoom] = p; playCue('click'); renderAll(); } });
  for (const b of archBtns) b.addEventListener('click', () => {
    state.selectedArchetype = b.dataset.archetypePreview;
    const arch = ARCHETYPES.find((a) => a[0] === state.selectedArchetype);
    if (archNote && arch) archNote.textContent = `Previewing ${arch[0]}: ${arch[1]} (<= 25,000 tris stage)`;
    playCue('seal'); renderAll();
  });
  for (const [el, key, lo, hi] of [[yawIn, 'cameraYawDeg', 0, 360], [pitchIn, 'cameraPitchDeg', -45, 60], [zoomIn, 'cameraZoom', 0.5, 3]]) {
    el?.addEventListener('input', () => { const n = Number(el.value); if (Number.isFinite(n)) { state[key] = Math.min(hi, Math.max(lo, n)); state.cameraPreset = 'custom'; renderAll(); } });
  }
  sampleBtn?.addEventListener('click', async () => {
    if (state.mode === 'sample') {
      try {
        const res = await globalThis.fetch?.('/.well-known/mcp/server-card.json');
        const card = res?.ok ? await res.json() : null;
        if (card && (card.serverInfo?.name || card.name || card.protocolVersion)) { state.mode = 'live'; state.serverConnected = true; sampleBtn.textContent = 'Live /mcp: Connected'; if (stageMeta) stageMeta.textContent = 'Connected to live Gameia /mcp Worker.'; renderAll(); return; }
      } catch {}
      state.serverConnected = false; sampleBtn.textContent = 'Sample Mode: On (No /mcp Paired)';
      if (stageMeta) stageMeta.textContent = 'No live /mcp endpoint paired yet; staying in Sample Mode ($0).'; return;
    }
    state.mode = 'sample'; state.serverConnected = false; sampleBtn.textContent = 'Sample Mode: On ($0)'; renderAll();
  });
  motionBtn?.addEventListener('click', () => { state.motionPaused = !state.motionPaused; motionBtn.textContent = state.motionPaused ? 'Resume motion' : 'Pause motion'; syncMotion(); });
  muteBtn?.addEventListener('click', () => { state.muted = !state.muted; muteBtn.textContent = state.muted ? 'Unmute audio' : 'Mute audio'; if (!state.muted) playCue('click'); });
  cueBtn?.addEventListener('click', () => { playCue('chime'); });
  themeBtn?.addEventListener('click', () => { state.theme = state.theme === 'light' ? 'dark' : 'light'; playCue('click'); renderAll(); });
  state.dispose = () => { if (state.timerId !== null) { globalThis.clearInterval?.(state.timerId); state.timerId = null; } state.glHandle?.dispose?.(); state.glHandle = null; };
  return state;
}

if (typeof globalThis.document !== 'undefined') bootGameiaStage(globalThis.document);
