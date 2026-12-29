/*!
 * version-badge.js — Research-backed subtle version chip + non-intrusive update prompt
 * Basis: Mathur et al. (SOUPS 2016) — never auto-reload; inform user and let them trigger reload.
 */
(function () {
  'use strict';
  if (window.__samchukVersionBadge) return;
  window.__samchukVersionBadge = true;

  const CHECK_MS = 60000;
  let loadedVersion = null;
  let latestNote = '';

  const chip = document.createElement('button');
  chip.type = 'button';
  chip.setAttribute('aria-live', 'polite');
  chip.style.cssText = [
    'position:fixed', 'right:12px', 'bottom:10px', 'z-index:9999',
    'font-family:"Sarabun",Tahoma,sans-serif', 'font-size:12px', 'font-weight:700',
    'line-height:1.2', 'padding:6px 11px', 'min-height:28px', 'border-radius:999px',
    'border:1px solid #cbd5e1', 'background:rgba(255,255,255,0.9)', 'color:#334155',
    'box-shadow:0 2px 8px rgba(15,23,42,0.1)', 'cursor:pointer', 'opacity:0.82',
    'transition:opacity .15s ease, background .15s ease'
  ].join(';');
  chip.textContent = 'v…';
  chip.onmouseenter = () => { chip.style.opacity = '1'; };
  chip.onmouseleave = () => { if (!chip.dataset.stale) chip.style.opacity = '0.82'; };

  let hasUpdate = false;
  chip.onclick = () => {
    if (hasUpdate) {
      location.reload();
    } else if (loadedVersion) {
      chip.textContent = `${loadedVersion} (ล่าสุด ✓)`;
      setTimeout(() => { if (!hasUpdate) chip.textContent = loadedVersion; }, 2200);
    }
  };

  async function checkVersion() {
    if (document.visibilityState === 'hidden') return;
    try {
      const resp = await fetch('/version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!resp.ok) return;
      const data = await resp.json();
      if (!data || !data.version) return;
      latestNote = data.note || '';
      if (!loadedVersion) {
        loadedVersion = data.version;
        chip.textContent = loadedVersion;
        chip.title = `${loadedVersion} (${data.updatedAt || ''}) ${latestNote}`.trim();
      } else if (data.version !== loadedVersion) {
        hasUpdate = true;
        chip.dataset.stale = '1';
        chip.style.opacity = '1';
        chip.style.background = '#1d4ed8';
        chip.style.color = '#ffffff';
        chip.style.borderColor = '#1e40af';
        chip.textContent = `มีเวอร์ชันใหม่ ${data.version} · กดโหลดใหม่`;
        chip.title = `หน้านี้ยังเป็น ${loadedVersion} — กดเพื่ออัปเดตเป็น ${data.version}`;
      }
    } catch (_e) {}
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.body.appendChild(chip);
    checkVersion();
    setInterval(checkVersion, CHECK_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkVersion();
    });
  });
})();
