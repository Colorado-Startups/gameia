// SPDX-License-Identifier: Apache-2.0
const statusEl = document.getElementById('seal-status');
const payloadEl = document.getElementById('seal-payload');
const approveBtn = document.getElementById('btn-approve');
const cancelBtn = document.getElementById('btn-cancel');
let currentDigest = '';

async function computeSha256Hex(payload) {
  const bytes = new TextEncoder().encode(String(payload ?? ''));
  const buffer = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
}

function getCoreInvoke() {
  const core = globalThis.__TAURI__?.core;
  return core && typeof core.invoke === 'function' ? core.invoke.bind(core) : null;
}

const invoke = getCoreInvoke();
if (invoke) {
  invoke('plugin:character-kit|approve_ready').then(async (view) => {
    const payload = typeof view?.payload === 'string' ? view.payload : '';
    const expected = typeof view?.digest === 'string' ? view.digest.trim().toLowerCase() : '';
    const computed = await computeSha256Hex(payload);
    if (payloadEl) payloadEl.textContent = payload;
    if (/^[0-9a-f]{64}$/.test(expected) && computed === expected) {
      currentDigest = computed;
      if (approveBtn) approveBtn.disabled = false;
      if (statusEl) statusEl.textContent = 'Wax Seal digest verified.';
    } else if (statusEl) {
      statusEl.textContent = 'Wax Seal digest verification failed.';
    }
  }).catch((err) => {
    if (payloadEl) payloadEl.textContent = 'Unable to load Wax Seal payload.';
    if (statusEl) statusEl.textContent = `Wax Seal unavailable: ${String(err)}`;
  });
} else if (statusEl) {
  statusEl.textContent = 'Wax Seal unavailable: tauri_unavailable';
}

approveBtn?.addEventListener('click', () => {
  if (!invoke || !currentDigest) return;
  approveBtn.disabled = true;
  invoke('plugin:character-kit|approve_answer', { approved: true, digest: currentDigest }).catch((err) => {
    approveBtn.disabled = false;
    if (statusEl) statusEl.textContent = `Approval failed: ${String(err)}`;
  });
});

cancelBtn?.addEventListener('click', () => {
  if (!invoke) {
    globalThis.close?.();
    return;
  }
  invoke('plugin:character-kit|approve_answer', { approved: false, digest: currentDigest }).catch(() => globalThis.close?.());
});
