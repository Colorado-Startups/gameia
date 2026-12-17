// SPDX-License-Identifier: Apache-2.0
// Interactive 5-Step Guided Onboarding Wizard (zero static AI client lists).

export const WIZARD_STEPS = Object.freeze([
  { id: 'ai_client', label: '1 AI Desktop', summary: 'Configure one of 14 supported AI desktop or IDE clients.' },
  { id: 'github_repo', label: '2 GitHub Repo', summary: 'Generate Apache-2.0 engine + Store companion blueprints.' },
  { id: 'cloudflare_mcp', label: '3 Cloudflare /mcp', summary: 'Deploy $0 Workers Assets + /mcp endpoint.' },
  { id: 'live_check', label: '4 Live Check', summary: 'Verify /health and MCP JSON-RPC initialize handshake.' },
  { id: 'play_forge', label: '5 Play & Forge', summary: 'Preview archetype quests, XP, and Wax Seal readiness.' },
]);

const DEFAULT_PREFS = Object.freeze({
  stepIndex: 0,
  clientId: '',
  slug: 'solforge',
  name: 'Solforge',
  archetype: 'workflow',
  workersAi: false,
  mcpUrl: '',
  completedSteps: [],
});

const STORAGE_KEY = 'gameia.wizard.v1';
const FALLBACK_ORIGIN = 'https://gameia-demo.coloradostartups.workers.dev';

function sanitizeSlug(raw) {
  return String(raw || '').toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/^-+|-+$/g, '') || 'my-character';
}

function getCoreInvoke() {
  const core = globalThis.__TAURI__?.core;
  return core && typeof core.invoke === 'function' ? core.invoke.bind(core) : null;
}

export async function loadWizardPrefs() {
  const invoke = getCoreInvoke();
  if (invoke) {
    try {
      const raw = await invoke('plugin:character-kit|state_load');
      if (typeof raw === 'string' && raw.trim()) {
        const saved = JSON.parse(raw);
        if (saved && typeof saved === 'object') return { ...DEFAULT_PREFS, ...saved };
      }
    } catch { /* fallback */ }
  }
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { ...DEFAULT_PREFS };
}

export async function saveWizardPrefs(prefs) {
  const payload = { ...DEFAULT_PREFS, ...prefs };
  const stateJson = JSON.stringify(payload);
  const invoke = getCoreInvoke();
  if (invoke) {
    try { await invoke('plugin:character-kit|state_save', { stateJson }); } catch { /* ignore */ }
  }
  try { globalThis.localStorage?.setItem(STORAGE_KEY, stateJson); } catch { /* ignore */ }
  return payload;
}

export async function loadDynamicClients({ slug, name, mcpUrl }, fetchFn = globalThis.fetch) {
  if (typeof fetchFn !== 'function') return { source: 'cli', clients: [] };
  const qs = new URLSearchParams({ slug: sanitizeSlug(slug), name: String(name || 'Gameia'), mcpUrl: String(mcpUrl || '') });
  try {
    const r = await fetchFn(`./api/clients?${qs.toString()}`);
    if (r?.ok) {
      const j = await r.json();
      if (Array.isArray(j?.clients) && j.clients.length > 0) return { source: 'worker', mcpUrl: j.mcpUrl || mcpUrl, clients: j.clients };
    }
  } catch { /* fallback */ }
  try {
    const r = await fetchFn('./generated/ai-clients.json');
    if (r?.ok) {
      const j = await r.json();
      const list = Array.isArray(j?.clients) ? j.clients : [];
      if (list.length > 0) return { source: 'generated', mcpUrl: j.mcpUrl || mcpUrl, clients: list };
    }
  } catch { /* fallback */ }
  return { source: 'cli', clients: [] };
}

export function buildForgeCommands(prefs) {
  const slug = sanitizeSlug(prefs.slug);
  const name = String(prefs.name || 'Gameia').replace(/"/g, '');
  const arch = ['directory', 'calendar', 'community', 'workflow', 'custom'].includes(prefs.archetype) ? prefs.archetype : 'workflow';
  const aiFlag = prefs.workersAi ? ' --workers-ai' : '';
  return {
    localCli: `node src/cli.mjs forge --id ${slug} --name "${name}" --archetype ${arch}${aiFlag}`,
    githubCli: `npx --yes github:Colorado-Startups/gameia forge --id ${slug} --name "${name}" --archetype ${arch}${aiFlag}`,
    wranglerJson: JSON.stringify({
      name: `${slug}-app`,
      main: 'src/index.mjs',
      compatibility_date: '2026-12-01',
      assets: { directory: '../game/public', binding: 'ASSETS', run_worker_first: ['/mcp', '/mcp/server-card', '/api/*', '/health', '/.well-known/*'] },
      ...(prefs.workersAi ? { ai: { binding: 'AI' } } : {}),
    }, null, 2),
  };
}

function el(doc, tag, attrs = {}, text = '') {
  const node = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'className') node.className = v;
    else if (v != null) node.setAttribute(k, String(v));
  }
  if (text) node.textContent = text;
  return node;
}

function formatDownloadJson(client, snippet) {
  try {
    const parsed = JSON.parse(snippet);
    if (parsed && typeof parsed === 'object') return `${JSON.stringify(parsed, null, 2)}\n`;
  } catch { /* wrap text snippet */ }
  return `${JSON.stringify({ client: client.id, name: client.name, configPath: client.configPath || null, content: snippet }, null, 2)}\n`;
}

export async function mountOnboardingWizard(doc, stageState = null, opts = {}) {
  const panel = doc.getElementById('wizardPanel');
  if (!panel) return null;
  const fetchFn = opts.fetchFn ?? globalThis.fetch?.bind(globalThis);
  const origin = opts.origin || globalThis.location?.origin || FALLBACK_ORIGIN;
  const defaultMcpUrl = `${origin.startsWith('https://') ? origin : FALLBACK_ORIGIN}/mcp`;
  const prefs = await loadWizardPrefs();
  if (!prefs.mcpUrl) prefs.mcpUrl = defaultMcpUrl;

  let clientData = await loadDynamicClients(prefs, fetchFn);
  if (!prefs.clientId && clientData.clients.length > 0) prefs.clientId = clientData.clients[0].id;
  let verifyStatus = 'Click Verify /mcp to run an initialize check.';

  async function saveAndRender() { await saveWizardPrefs(prefs); render(); }

  async function triggerDownload(client, snippet) {
    const name = `${sanitizeSlug(client.id)}-mcp.json`;
    const jsonText = formatDownloadJson(client, snippet);
    const invoke = getCoreInvoke();
    if (invoke) {
      try {
        await invoke('plugin:character-kit|save_download', { name, bytes: Array.from(new TextEncoder().encode(jsonText)) });
        verifyStatus = `Saved ${name} via native dialog.`;
        render();
        return;
      } catch { /* blob fallback */ }
    }
    const url = URL.createObjectURL(new Blob([jsonText], { type: 'application/json;charset=utf-8' }));
    const a = el(doc, 'a', { href: url, download: name });
    doc.body?.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    verifyStatus = `Downloaded ${name}.`;
    render();
  }

  async function verifyEndpoint() {
    const target = String(prefs.mcpUrl || '').trim();
    let parsed;
    try { parsed = new URL(target); } catch { verifyStatus = 'Enter a valid https:// URL.'; render(); return; }
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      verifyStatus = `Localhost uses CLI under CSP: curl -s -X POST ${target} -H "content-type: application/json" -d '{"jsonrpc":"2.0","id":1,"method":"initialize"}'`;
      render();
      return;
    }
    verifyStatus = `Checking ${target}...`;
    render();
    try {
      const sameOrigin = parsed.origin === origin && parsed.pathname === '/mcp' && origin.startsWith('https://');
      const rpc = { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'gameia-wizard', version: '0.1.0' } } };
      const res = sameOrigin
        ? await fetchFn('./mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(rpc) })
        : await fetchFn('./api/verify-mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mcpUrl: target }) });
      const json = await res.json();
      const errMsg = typeof json?.error === 'string' ? json.error : json?.error?.message;
      if (sameOrigin && json?.result?.serverInfo) {
        verifyStatus = `Verified /mcp: ${json.result.serverInfo.name} v${json.result.serverInfo.version || '0.1.0'}`;
      } else if (!sameOrigin && json?.ok) {
        verifyStatus = `Verified remote /mcp (HTTP ${json.status}): ${json.serverInfo?.name || 'ok'} (${json.protocolVersion || 'MCP'})`;
      } else {
        verifyStatus = `Check failed: ${errMsg || `HTTP ${res.status}`}`;
      }
    } catch (err) { verifyStatus = `Verify error: ${String(err)}`; }
    await saveWizardPrefs(prefs);
    render();
  }

  function render() {
    panel.replaceChildren();
    const head = el(doc, 'div', { className: 'panel-head' });
    head.append(el(doc, 'h2', {}, '5-Step Guided Onboarding'), el(doc, 'span', { className: 'muted' }, `${prefs.completedSteps.length}/5 complete`));
    panel.appendChild(head);

    const tabs = el(doc, 'div', { className: 'wizard-tabs', role: 'tablist' });
    WIZARD_STEPS.forEach((step, idx) => {
      const done = prefs.completedSteps.includes(step.id);
      const btn = el(doc, 'button', { type: 'button', className: 'btn btn-sm', 'aria-pressed': String(idx === prefs.stepIndex), 'data-wizard-step': step.id }, `${done ? '[done] ' : ''}${step.label}`);
      btn.addEventListener('click', () => { prefs.stepIndex = idx; saveAndRender(); });
      tabs.appendChild(btn);
    });
    panel.append(tabs, el(doc, 'p', { className: 'muted wizard-summary' }, (WIZARD_STEPS[prefs.stepIndex] || WIZARD_STEPS[0]).summary));

    const body = el(doc, 'div', { className: 'wizard-body' });
    const stepId = (WIZARD_STEPS[prefs.stepIndex] || WIZARD_STEPS[0]).id;

    if (stepId === 'ai_client') {
      if (clientData.clients.length > 0) {
        const select = el(doc, 'select', { id: 'wizardClientSelect', className: 'wizard-input', 'aria-label': 'AI Client' });
        for (const c of clientData.clients) {
          const opt = el(doc, 'option', { value: c.id }, `${c.name} (${c.configFormat || c.transport || 'mcp'})`);
          if (c.id === prefs.clientId) opt.selected = true;
          select.appendChild(opt);
        }
        select.addEventListener('change', () => { prefs.clientId = select.value; saveAndRender(); });
        const sel = clientData.clients.find((c) => c.id === prefs.clientId) || clientData.clients[0];
        const snippet = sel.remoteConfig || sel.remoteCli || sel.content || sel.cliCommand || JSON.stringify(sel, null, 2);
        const actions = el(doc, 'div', { className: 'preset-row' });
        const copyBtn = el(doc, 'button', { type: 'button', className: 'btn btn-sm' }, 'Copy Snippet');
        copyBtn.addEventListener('click', () => globalThis.navigator?.clipboard?.writeText(snippet).catch(() => {}));
        const dlBtn = el(doc, 'button', { type: 'button', className: 'btn btn-sm', id: 'wizardDownloadBtn' }, 'Download JSON');
        dlBtn.addEventListener('click', () => triggerDownload(sel, snippet));
        actions.append(copyBtn, dlBtn);
        body.append(select, el(doc, 'p', { className: 'muted' }, `Source: ${clientData.source} · ${sel.configPath || 'CLI'}`), el(doc, 'pre', { className: 'code-box' }, snippet), actions);
      } else {
        body.appendChild(el(doc, 'pre', { className: 'code-box' }, 'node scripts/package-packs.mjs --public\n# Builds 14 client configs in game/public/generated/'));
      }
    } else if (stepId === 'github_repo') {
      const form = el(doc, 'div', { className: 'wizard-form' });
      const slugIn = el(doc, 'input', { className: 'wizard-input', value: prefs.slug, 'aria-label': 'App slug' });
      const nameIn = el(doc, 'input', { className: 'wizard-input', value: prefs.name, 'aria-label': 'App display name' });
      const archSel = el(doc, 'select', { className: 'wizard-input', 'aria-label': 'Archetype' });
      for (const a of ['workflow', 'directory', 'calendar', 'community', 'custom']) {
        const o = el(doc, 'option', { value: a }, a);
        if (a === prefs.archetype) o.selected = true;
        archSel.appendChild(o);
      }
      const aiChk = el(doc, 'input', { type: 'checkbox', id: 'wizardWorkersAi' });
      aiChk.checked = Boolean(prefs.workersAi);
      const aiLbl = el(doc, 'label', { className: 'wizard-check', for: 'wizardWorkersAi' });
      aiLbl.append(aiChk, doc.createTextNode(' Opt-in cardless Workers AI (--workers-ai)'));
      const applyBtn = el(doc, 'button', { type: 'button', className: 'btn btn-sm' }, 'Apply Inputs');
      applyBtn.addEventListener('click', async () => {
        prefs.slug = sanitizeSlug(slugIn.value);
        prefs.name = String(nameIn.value || 'Gameia').slice(0, 64);
        prefs.archetype = archSel.value;
        prefs.workersAi = aiChk.checked;
        clientData = await loadDynamicClients(prefs, fetchFn);
        saveAndRender();
      });
      form.append(slugIn, nameIn, archSel, aiLbl, applyBtn);
      const cmds = buildForgeCommands(prefs);
      body.append(form, el(doc, 'pre', { className: 'code-box' }, `${cmds.localCli}\n# GitHub:\n${cmds.githubCli}`));
    } else if (stepId === 'cloudflare_mcp') {
      const cmds = buildForgeCommands(prefs);
      body.append(el(doc, 'p', { className: 'muted' }, 'Free Tier $0 Wrangler config (zero account_id, zero crons):'), el(doc, 'pre', { className: 'code-box' }, `${cmds.wranglerJson}\n\ncd worker && npx wrangler deploy`));
    } else if (stepId === 'live_check') {
      const row = el(doc, 'div', { className: 'wizard-form' });
      const urlIn = el(doc, 'input', { className: 'wizard-input', id: 'wizardMcpUrl', value: prefs.mcpUrl, 'aria-label': 'MCP URL' });
      const verifyBtn = el(doc, 'button', { type: 'button', className: 'btn btn-sm btn-primary', id: 'wizardVerifyBtn' }, 'Verify /mcp');
      verifyBtn.addEventListener('click', () => { prefs.mcpUrl = urlIn.value; verifyEndpoint(); });
      row.append(urlIn, verifyBtn);
      body.append(row, el(doc, 'p', { className: 'muted', id: 'wizardVerifyStatus' }, verifyStatus));
    } else {
      const isSample = stageState ? (stageState.sampleMode ?? stageState.mode === 'sample') : true;
      const xp = stageState ? `Mode: ${isSample ? 'Sample ($0)' : 'Live'} · Theme: ${stageState.theme}` : 'Sample mode ($0) ready';
      body.append(el(doc, 'p', { className: 'muted' }, `${xp}. Apache-2.0 engine + Store companion blueprint ready.`), el(doc, 'p', { className: 'muted' }, 'Native desktop builds use Wax Seal SHA-256 verification before approvals.'));
    }

    const footer = el(doc, 'div', { className: 'preset-row wizard-footer' });
    const markBtn = el(doc, 'button', { type: 'button', className: 'btn btn-sm', id: 'wizardCompleteStep' }, prefs.completedSteps.includes(stepId) ? 'Step Completed' : 'Mark Step Complete');
    markBtn.addEventListener('click', () => {
      if (!prefs.completedSteps.includes(stepId)) prefs.completedSteps.push(stepId);
      if (prefs.stepIndex < WIZARD_STEPS.length - 1) prefs.stepIndex += 1;
      saveAndRender();
    });
    const resetBtn = el(doc, 'button', { type: 'button', className: 'btn btn-sm' }, 'Reset Wizard');
    resetBtn.addEventListener('click', () => { Object.assign(prefs, DEFAULT_PREFS, { mcpUrl: defaultMcpUrl, completedSteps: [] }); saveAndRender(); });
    footer.append(markBtn, resetBtn);
    panel.append(body, footer);
  }

  render();
  return { getPrefs: () => ({ ...prefs }), dispose: () => panel.replaceChildren() };
}
