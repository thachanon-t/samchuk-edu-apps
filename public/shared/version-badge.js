/*!
 * version-badge.js — Research-backed subtle version chip, Changelog panel & update prompt
 * Basis: Mathur et al. (SOUPS 2016) & W3C ARIA APG Disclosure Pattern — never auto-reload.
 */
(function () {
  'use strict';
  if (window.__samchukVersionBadge) return;
  window.__samchukVersionBadge = true;

  const CHECK_MS = 30000;
  let loadedVersion = null;
  let latestData = null;
  let hasUpdate = false;

  const chip = document.createElement('button');
  chip.type = 'button';
  chip.setAttribute('aria-live', 'polite');
  chip.setAttribute('aria-expanded', 'false');
  chip.style.cssText = [
    'position:fixed', 'right:12px', 'bottom:10px', 'z-index:9999',
    'font-family:"Sarabun",Tahoma,sans-serif', 'font-size:12px', 'font-weight:700',
    'line-height:1.2', 'padding:6px 12px', 'min-height:30px', 'border-radius:999px',
    'border:1px solid #cbd5e1', 'background:rgba(255,255,255,0.94)', 'color:#334155',
    'box-shadow:0 2px 10px rgba(15,23,42,0.14)', 'cursor:pointer', 'opacity:0.86',
    'transition:opacity .15s ease, background .15s ease'
  ].join(';');
  chip.textContent = 'v…';

  const panel = document.createElement('div');
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-label', 'ประวัติการเปลี่ยนแปลงเวอร์ชัน');
  panel.style.cssText = [
    'position:fixed', 'right:12px', 'bottom:48px', 'z-index:9999', 'width:min(360px, calc(100vw - 24px))',
    'max-height:60vh', 'overflow-y:auto', 'display:none', 'padding:14px 16px', 'border-radius:14px',
    'font-family:"Sarabun",Tahoma,sans-serif', 'font-size:14px', 'line-height:1.5',
    'background:#ffffff', 'color:#0f172a', 'border:1px solid #cbd5e1',
    'box-shadow:0 14px 36px rgba(15,23,42,0.22)'
  ].join(';');

  function renderPanel() {
    if (!latestData) return;
    panel.textContent = '';
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;';
    const title = document.createElement('strong');
    title.style.cssText = 'font-size:16px;color:#1b365d;';
    title.textContent = hasUpdate
      ? `มีเวอร์ชันใหม่ ${latestData.version} (หน้านี้ ${loadedVersion})`
      : `ประวัติเวอร์ชัน (ปัจจุบัน ${loadedVersion})`;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = '✕';
    closeBtn.style.cssText = 'border:none;background:#e2e8f0;color:#334155;border-radius:6px;padding:2px 8px;cursor:pointer;font-weight:700;min-height:26px;';
    closeBtn.onclick = () => togglePanel(false);
    head.append(title, closeBtn);
    panel.appendChild(head);

    if (hasUpdate) {
      const reloadBtn = document.createElement('button');
      reloadBtn.type = 'button';
      reloadBtn.textContent = `โหลดหน้าใหม่เพื่ออัปเดตเป็น ${latestData.version}`;
      reloadBtn.style.cssText = 'width:100%;margin-bottom:10px;padding:8px 12px;border:none;border-radius:8px;background:#1d4ed8;color:#fff;font-weight:700;cursor:pointer;font-family:inherit;min-height:38px;';
      reloadBtn.onclick = () => location.reload();
      panel.appendChild(reloadBtn);
    }

    const list = Array.isArray(latestData.history) ? latestData.history : [];
    list.forEach((item) => {
      const block = document.createElement('div');
      block.style.cssText = 'padding:8px 0;border-top:1px solid #e2e8f0;';
      const vHead = document.createElement('div');
      vHead.style.cssText = 'font-weight:700;color:#1e3a8a;';
      vHead.textContent = `${item.version} · ${item.date || ''}${item.version === loadedVersion ? ' (หน้านี้)' : ''}`;
      block.appendChild(vHead);
      const ul = document.createElement('ul');
      ul.style.cssText = 'margin:4px 0 0;padding-left:18px;color:#334155;font-size:13px;';
      (item.changes || []).forEach((c) => {
        const li = document.createElement('li');
        li.textContent = c;
        ul.appendChild(li);
      });
      block.appendChild(ul);
      panel.appendChild(block);
    });
  }

  function togglePanel(force) {
    const open = typeof force === 'boolean' ? force : panel.style.display === 'none';
    if (open) renderPanel();
    panel.style.display = open ? 'block' : 'none';
    chip.setAttribute('aria-expanded', String(open));
  }

  chip.onclick = () => togglePanel();
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') togglePanel(false); });

  async function checkVersion() {
    if (document.visibilityState === 'hidden') return;
    try {
      const resp = await fetch('/version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!resp.ok) return;
      const data = await resp.json();
      if (!data || !data.version) return;
      latestData = data;
      if (!loadedVersion) {
        loadedVersion = data.version;
        chip.textContent = `${loadedVersion} ▾`;
      } else if (data.version !== loadedVersion) {
        hasUpdate = true;
        chip.style.opacity = '1';
        chip.style.background = '#1d4ed8';
        chip.style.color = '#ffffff';
        chip.style.borderColor = '#1e40af';
        chip.textContent = `มีเวอร์ชันใหม่ ${data.version} · กดดู/โหลดใหม่`;
      }
    } catch (_e) {}
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.body.append(panel, chip);
    checkVersion();
    setInterval(checkVersion, CHECK_MS);
    window.addEventListener('focus', checkVersion);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkVersion();
    });
  });
})();
