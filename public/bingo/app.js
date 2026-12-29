(function () {
  'use strict';

  const STORAGE_KEY = 'research_bingo_studio_v5_d1';
  const DECK_STORAGE_KEY = 'research_bingo_saved_deck_v5_d1';
  const PROJECTOR_STORAGE_KEY = 'samchuk_bingo_projector_state_v1';
  const projectorChannel = typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('samchuk_bingo_projector_v1')
    : null;

  function broadcastToProjector() {
    if (!state.deck) return;
    const calledIds = state.callerOrder.slice(0, state.callerCursor);
    const payload = {
      title: state.cardTitle || 'BINGO!',
      headerTag: state.headerTag || '#Technology',
      words: state.deck.words || [],
      calledIds,
      roomCode: state.online && state.online.activeRoomCode ? state.online.activeRoomCode : '',
      onlineStartCardId: Number($('onlineStartCardInput')?.value) || 33,
      joinedCount: state.online ? Number(state.online.joinedCount || 0) : 0,
      claims: state.online && Array.isArray(state.online.claims) ? state.online.claims : [],
      ts: Date.now()
    };
    try { localStorage.setItem(PROJECTOR_STORAGE_KEY, JSON.stringify(payload)); } catch (_) {}
    if (projectorChannel) {
      try { projectorChannel.postMessage({ type: 'STATE', payload }); } catch (_) {}
    }
  }

  if (projectorChannel) {
    projectorChannel.onmessage = (ev) => {
      if (ev && ev.data && ev.data.type === 'REQUEST_STATE') broadcastToProjector();
    };
  }
  const DECK_HISTORY_KEY = 'research_bingo_deck_history_v4';

  // คำศัพท์ 25 คำเดิมจากไฟล์ บิงโกงานคอม.docx
  const DOCX_WORDS_25 = [
    'จอคอมพิวเตอร์', 'เมาส์', 'คีย์บอร์ด', 'ลำโพง', 'หูฟัง',
    'ไมโครโฟน', 'เครื่องพิมพ์', 'กล้องเว็บแคม', 'แฟลชไดรฟ์', 'สายชาร์จ',
    'สาย USB', 'แผ่นรองเมาส์', 'หูฟังไร้สาย', 'เครื่องสแกน', 'เคสคอมพิวเตอร์',
    'หน้าจอสัมผัส', 'เมาส์ไร้สาย', 'คีย์บอร์ดไร้สาย', 'สาย HDMI', 'สาย LAN',
    'เราเตอร์', 'เครื่องสำรองไฟ', 'พัดลมคอมพิวเตอร์', 'แผ่นซีดี', 'ฮาร์ดดิสก์',
  ];

  // คำแนะนำเพิ่มเติม 25 คำ หมวดอุปกรณ์คอมพิวเตอร์และเทคโนโลยี (รวมเป็น 50 คำ Optimal)
  const SUGGESTED_COM_WORDS_25 = [
    'ซีพียู (CPU)', 'แรม (RAM)', 'การ์ดจอ', 'เมนบอร์ด', 'SSD',
    'โน้ตบุ๊ก', 'แท็บเล็ต', 'สมาร์ตโฟน', 'โปรเจกเตอร์', 'พาวเวอร์แบงก์',
    'ไวไฟ (Wi-Fi)', 'บลูทูธ', 'คลาวด์', 'ปลั๊กพ่วง', 'ปากกาสไตลัส',
    'จอยเกม', 'แว่น VR', 'เมมโมรีการ์ด', 'การ์ดรีดเดอร์', 'สวิตช์ฮับ',
    'แท่นวางโน้ตบุ๊ก', 'พาวเวอร์ซัพพลาย', 'สแกนบาร์โค้ด', 'สมาร์ตวอตช์', 'ไมโครชิป',
  ];

  // คำเพิ่มเติมอีก 25 คำ สำหรับชุดมาตรฐานสากล 75 คำ
  const EXTRA_COM_WORDS_25 = [
    'สาย Type-C', 'สาย VGA', 'อแดปเตอร์', 'แทร็กแพด', 'ลำโพงบลูทูธ',
    'ไมค์ตั้งโต๊ะ', 'จอมอนิเตอร์โค้ง', 'คีย์แคป', 'ชุดน้ำระบายความร้อน', 'ซิลิโคนซีพียู',
    'ไดรฟ์ดีวีดี', 'เซิร์ฟเวอร์', 'ไฟร์วอลล์', 'ซอฟต์แวร์', 'ระบบปฏิบัติการ',
    'เบราว์เซอร์', 'คิวอาร์โค้ด', 'สแกนลายนิ้วมือ', 'หุ่นยนต์', 'โดรน',
    'เครื่องพิมพ์ 3 มิติ', 'บอร์ด Arduino', 'บอร์ด Micro:bit', 'เซนเซอร์', 'ปัญญาประดิษฐ์ (AI)',
  ];

  const PRESET_WORDS_50 = DOCX_WORDS_25.concat(SUGGESTED_COM_WORDS_25);
  const PRESET_WORDS_75 = PRESET_WORDS_50.concat(EXTRA_COM_WORDS_25);

  // App State
  const state = {
    size: 5,
    hasFreeCenter: false,
    freeText: 'FREE ★',
    numCards: 100,
    useBalancedFrequency: true,
    useStratification: false,
    maxLineOverlap: 3,
    maxCardOverlapPct: 75,

    // Print settings
    headerStyle: 'tech',
    cardsPerPage: 8,
    orientation: 'landscape',
    cardTitle: 'BINGO!',
    headerTag: '#Technology',
    colHeaders: '',
    cardFooter: '',
    accentColor: '#111827',
    fontScale: 1,
    showCutLines: true,
    showCardId: true,

    // Generated deck & sim
    deck: null,
    lastSim: null,

    // Live caller state
    callerOrder: [],
    callerCursor: 0,
    calledSet: new Set(),
    hideSpoilerIds: true,

    // Online Hybrid Room state
    online: {
      activeRoomCode: null,
      hostToken: null,
      roundVersion: 1,
      startCardId: 1,
      joinedCount: 0,
      strictDaub: true,
      unsubRoom: null,
      unsubClaims: null,
      claims: [],
    },
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  function parseWords(rawText) {
    if (!rawText) return [];
    const tokens = rawText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    // Deduplicate preserving order
    const seen = new Set();
    const unique = [];
    for (const t of tokens) {
      if (!seen.has(t)) {
        seen.add(t);
        unique.push(t);
      }
    }
    return unique;
  }

  function hexToLightTint(hex) {
    const map = {
      '#111827': '#f1f5f9',
      '#1e40af': '#eff6ff',
      '#0f766e': '#f0fdfa',
      '#7c3aed': '#f5f3ff',
      '#be123c': '#fff1f2',
      '#c2410c': '#fff7ed',
      '#1e293b': '#f1f5f9',
    };
    return map[hex] || '#f1f5f9';
  }

  function buildTechCircuitSvg() {
    return `<svg class="tech-circuit-svg" viewBox="0 0 86 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="6" y="34" width="24" height="24" rx="2.5" stroke="currentColor" stroke-width="2.2" fill="#fff"/>
      <rect x="11" y="39" width="14" height="14" rx="1" stroke="currentColor" stroke-width="1.4"/>
      <line x1="11" y1="34" x2="11" y2="27" stroke="currentColor" stroke-width="1.6"/>
      <line x1="16" y1="34" x2="16" y2="24" stroke="currentColor" stroke-width="1.6"/>
      <line x1="21" y1="34" x2="21" y2="27" stroke="currentColor" stroke-width="1.6"/>
      <line x1="26" y1="34" x2="26" y2="29" stroke="currentColor" stroke-width="1.6"/>
      <circle cx="16" cy="22" r="2.2" stroke="currentColor" stroke-width="1.5" fill="#fff"/>
      <path d="M11 27 L11 16 L24 9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="26" cy="8" r="2.3" stroke="currentColor" stroke-width="1.5" fill="#fff"/>
      <line x1="6" y1="39" x2="0" y2="39" stroke="currentColor" stroke-width="1.6"/>
      <line x1="6" y1="45" x2="0" y2="45" stroke="currentColor" stroke-width="1.6"/>
      <line x1="6" y1="51" x2="0" y2="51" stroke="currentColor" stroke-width="1.6"/>
      <line x1="30" y1="39" x2="39" y2="39" stroke="currentColor" stroke-width="1.6"/>
      <path d="M39 39 L47 32 L56 32" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="58" cy="32" r="2.2" stroke="currentColor" stroke-width="1.5" fill="#fff"/>
      <line x1="30" y1="46" x2="45" y2="46" stroke="currentColor" stroke-width="1.6"/>
      <circle cx="47.5" cy="46" r="2.2" stroke="currentColor" stroke-width="1.5" fill="#fff"/>
      <path d="M30 53 L42 53 L50 58 L64 58" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="66.5" cy="58" r="2.2" stroke="currentColor" stroke-width="1.5" fill="#fff"/>
      <line x1="12" y1="58" x2="12" y2="64" stroke="currentColor" stroke-width="1.6"/>
      <line x1="18" y1="58" x2="18" y2="64" stroke="currentColor" stroke-width="1.6"/>
      <line x1="24" y1="58" x2="24" y2="64" stroke="currentColor" stroke-width="1.6"/>
    </svg>`;
  }

  function buildTechLogoSvg(titleText) {
    const label = escapeHtml(titleText || 'BINGO!');
    const fontSize = label.length <= 6 ? 44 : label.length <= 9 ? 34 : 26;
    return `<svg class="tech-logo-svg" viewBox="0 0 210 74" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <g transform="rotate(-8 105 38)">
        <text x="108" y="55" text-anchor="middle"
          font-family="'Fredoka', 'Prompt', 'Arial Rounded MT Bold', sans-serif"
          font-weight="800" font-size="${fontSize}" letter-spacing="1.5"
          fill="currentColor" stroke="currentColor" stroke-width="10" stroke-linejoin="round">${label}</text>
        <text x="105" y="51" text-anchor="middle"
          font-family="'Fredoka', 'Prompt', 'Arial Rounded MT Bold', sans-serif"
          font-weight="800" font-size="${fontSize}" letter-spacing="1.5"
          fill="#ffffff" stroke="currentColor" stroke-width="5.2" paint-order="stroke" stroke-linejoin="round">${label}</text>
      </g>
    </svg>`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function generateSeedCode() {
    return Math.floor(100000 + Math.random() * 900000);
  }

  function getDeckShortCode(seed) {
    return String(seed || 0);
  }

  function compactDeck(deck, extra) {
    return {
      version: 1,
      savedAt: (extra && extra.savedAt) || deck.savedAt || new Date().toISOString(),
      printed: Boolean((extra && extra.printed) || deck.printed),
      seed: deck.seed,
      words: deck.words,
      size: deck.geom.size,
      hasFreeCenter: deck.geom.freeIdx >= 0,
      cards: deck.cards.map((c) => ({ id: c.id, cells: c.cells })),
      audit: deck.audit,
      meta: deck.meta,
    };
  }

  function loadDeckHistory() {
    try {
      const raw = localStorage.getItem(DECK_HISTORY_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveDeckToHistory(deck) {
    if (!deck || !deck.ok) return;
    try {
      const history = loadDeckHistory();
      const idx = history.findIndex((item) => item.seed === deck.seed);
      const existingPrinted = idx >= 0 ? Boolean(history[idx].printed) : false;
      const entry = compactDeck(deck, { printed: existingPrinted || Boolean(deck.printed) });
      if (idx >= 0) {
        history[idx] = entry;
      } else {
        history.unshift(entry);
      }
      // Keep up to 15 decks, always prioritizing printed decks
      const trimmed = history.slice(0, 15);
      localStorage.setItem(DECK_HISTORY_KEY, JSON.stringify(trimmed));
      renderDeckHistorySelectors();
    } catch (_) {}
  }

  function markCurrentDeckPrinted() {
    if (!state.deck) return;
    state.deck.printed = true;
    saveDeckToStorage(state.deck);
    saveDeckToHistory(state.deck);
  }

  function renderDeckHistorySelectors() {
    const history = loadDeckHistory();
    const activeSeed = state.deck ? state.deck.seed : null;
    const selects = [$('deckHistoryPreviewSelect'), $('deckHistoryCallerSelect')];

    selects.forEach((sel) => {
      if (!sel) return;
      if (history.length === 0) {
        sel.innerHTML = '<option value="">ยังไม่มีชุดการ์ด</option>';
        return;
      }
      sel.innerHTML = history
        .map((item) => {
          const code = getDeckShortCode(item.seed);
          const tag = item.printed ? '🖨️ พิมพ์แล้ว' : 'ชุดสุ่ม';
          const count = Array.isArray(item.cards) ? item.cards.length : 0;
          const sz = item.size || 5;
          const nWords = Array.isArray(item.words) ? item.words.length : 0;
          const timeStr = item.savedAt
            ? new Date(item.savedAt).toLocaleTimeString('th-TH', {
                hour: '2-digit',
                minute: '2-digit',
              })
            : '';
          return `<option value="${item.seed}"${
            item.seed === activeSeed ? ' selected' : ''
          }>${tag} #${code} (${count} ใบ · ${sz}×${sz} · ${nWords} คำ ${timeStr})</option>`;
        })
        .join('');
    });
  }

  function saveDeckToStorage(deck) {
    if (!deck || !deck.ok) return;
    try {
      localStorage.setItem(DECK_STORAGE_KEY, JSON.stringify(compactDeck(deck)));
    } catch (_) {}
  }

  function hydrateDeck(raw) {
    if (!raw || !Array.isArray(raw.words) || !Array.isArray(raw.cards)) return null;
    const size = Number(raw.size || raw.gridSize) || 5;
    const hasFreeCenter = Boolean(raw.hasFreeCenter);
    const geom = BingoEngine.getGridGeometry(size, hasFreeCenter);
    const words = raw.words.slice();

    // Support both compact {id, cells} and exported JSON {id, grid}
    const wordToId = new Map();
    words.forEach((w, idx) => wordToId.set(w, idx));

    const cards = raw.cards.map((c, idx) => {
      let cells = null;
      if (Array.isArray(c.cells)) {
        cells = c.cells.slice();
      } else if (Array.isArray(c.grid)) {
        cells = c.grid.map((label, cellIdx) => {
          if (cellIdx === geom.freeIdx) return -1;
          return wordToId.has(label) ? wordToId.get(label) : -1;
        });
      }
      const lines = geom.lineTemplates.map((tpl) => {
        const ids = [];
        for (let j = 0; j < tpl.length; j++) {
          const wid = cells[tpl[j]];
          if (wid >= 0) ids.push(wid);
        }
        ids.sort((a, b) => a - b);
        return ids;
      });
      return { id: c.id || idx + 1, cells, lines };
    });

    // Recompute usageCounts & audit if missing
    const usageCounts = new Array(words.length).fill(0);
    cards.forEach((c) => {
      c.cells.forEach((wid) => {
        if (wid >= 0 && wid < usageCounts.length) usageCounts[wid]++;
      });
    });

    const audit = raw.audit || {
      poolSize: words.length,
      numCards: cards.length,
      wordsPerCard: geom.wordsPerCard,
      coverageRatioPct: (geom.wordsPerCard / words.length) * 100,
      idealFreq: (cards.length * geom.wordsPerCard) / words.length,
      minFreq: Math.min(...usageCounts),
      maxFreq: Math.max(...usageCounts),
      freqSpread: Math.max(...usageCounts) - Math.min(...usageCounts),
      usageCounts,
      sharedLinesCount: 0,
      maxLineOverlapObserved: 0,
      avgCardOverlapPct: 0,
      maxCardOverlapPctObserved: 0,
      pigeonholeMaxRound: words.length - geom.size + 1,
    };

    return {
      ok: true,
      seed: raw.seed || 0,
      printed: Boolean(raw.printed),
      savedAt: raw.savedAt || new Date().toISOString(),
      geom,
      words,
      cards,
      audit,
      meta: raw.meta || { relaxedCards: 0, totalAttempts: 0 },
    };
  }

  function loadDeckFromStorage() {
    try {
      const raw = localStorage.getItem(DECK_STORAGE_KEY);
      if (!raw) return null;
      return hydrateDeck(JSON.parse(raw));
    } catch (_) {
      return null;
    }
  }

  function applyLoadedDeck(deck, sourceLabel) {
    if (!deck || !deck.ok) return false;
    state.deck = deck;
    state.size = deck.geom.size;
    state.hasFreeCenter = deck.geom.freeIdx >= 0;
    state.numCards = deck.cards.length;
    $('wordInput').value = deck.words.join('\n');
    syncControlsFromState();
    updateAdvisor();
    saveToStorage();
    saveDeckToStorage(deck);
    saveDeckToHistory(deck);

    $('badgeCardCount').textContent = `${deck.cards.length} ใบ`;
    const shortCode = getDeckShortCode(deck.seed);
    if ($('seedInput')) $('seedInput').value = deck.seed || '';
    if ($('restoreSeedInput')) $('restoreSeedInput').value = deck.seed || '';
    $('generateStatus').textContent = `✅ โหลดชุดการ์ด #${shortCode} สำเร็จ (${deck.cards.length} ใบ) ${sourceLabel || ''}`;
    $('generateStatus').style.color = 'var(--success)';

    const infoEl = $('callerDeckInfo');
    if (infoEl) {
      infoEl.textContent = `กำลังตรวจบนชุดการ์ด #${shortCode} (${deck.cards.length} ใบ | ${deck.geom.size}×${deck.geom.size})${
        deck.printed ? ' — 🖨️ ชุดที่สั่งพิมพ์แล้ว' : ''
      }`;
    }

    const stopSlider = $('simStopRoundInput');
    stopSlider.max = Math.max(10, deck.words.length);
    if (Number(stopSlider.value) > deck.words.length) {
      stopSlider.value = Math.min(10, deck.words.length);
    }
    $('simStopRoundVal').textContent = `รอบที่ ${stopSlider.value}`;

    renderPreview();
    renderCallerSheetPrint();
    runAndRenderSimulation();
    resetCallerGame();
    return true;
  }

  function saveToStorage() {
    try {
      const payload = {
        wordText: $('wordInput').value,
        size: state.size,
        hasFreeCenter: state.hasFreeCenter,
        freeText: state.freeText,
        numCards: state.numCards,
        useBalancedFrequency: state.useBalancedFrequency,
        useStratification: state.useStratification,
        maxLineOverlap: state.maxLineOverlap,
        maxCardOverlapPct: state.maxCardOverlapPct,
        headerStyle: state.headerStyle,
        cardsPerPage: state.cardsPerPage,
        orientation: state.orientation,
        cardTitle: state.cardTitle,
        headerTag: state.headerTag,
        colHeaders: state.colHeaders,
        cardFooter: state.cardFooter,
        accentColor: state.accentColor,
        fontScale: state.fontScale,
        showCutLines: state.showCutLines,
        showCardId: state.showCardId,
        hideSpoilerIds: state.hideSpoilerIds,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  function loadFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (typeof saved.wordText === 'string' && saved.wordText.trim().length > 0) {
        $('wordInput').value = saved.wordText;
      } else {
        $('wordInput').value = PRESET_WORDS_50.join('\n');
      }
      Object.assign(state, {
        size: saved.size || 5,
        hasFreeCenter: Boolean(saved.hasFreeCenter),
        freeText: saved.freeText || 'FREE ★',
        numCards: saved.numCards || 100,
        useBalancedFrequency: saved.useBalancedFrequency !== false,
        useStratification: Boolean(saved.useStratification),
        maxLineOverlap: saved.maxLineOverlap || 3,
        maxCardOverlapPct: saved.maxCardOverlapPct || 75,
        headerStyle: saved.headerStyle || 'tech',
        cardsPerPage: saved.cardsPerPage || 8,
        orientation: saved.orientation || 'landscape',
        cardTitle: saved.cardTitle ?? 'BINGO!',
        headerTag: saved.headerTag ?? '#Technology',
        colHeaders: saved.colHeaders ?? '',
        cardFooter: saved.cardFooter ?? '',
        accentColor: saved.accentColor || '#111827',
        fontScale: saved.fontScale || 1,
        showCutLines: saved.showCutLines !== false,
        showCardId: saved.showCardId !== false,
        hideSpoilerIds: saved.hideSpoilerIds !== false,
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  function syncControlsFromState() {
    document.querySelectorAll('#gridSizeGroup .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.size) === state.size);
    });
    $('numCardsInput').value = state.numCards;
    $('freeTextInput').value = state.freeText;
    $('chkFreeCenter').checked = state.hasFreeCenter;
    $('chkFreeCenter').disabled = state.size % 2 === 0;
    $('freeCenterRow').style.opacity = state.size % 2 === 0 ? '0.5' : '1';

    $('chkBibd').checked = state.useBalancedFrequency;
    $('chkStratify').checked = state.useStratification;
    $('maxLineOverlapInput').value = String(state.maxLineOverlap);
    $('maxCardOverlapInput').value = state.maxCardOverlapPct;

    const recT = state.size === 5 ? 3 : state.size === 4 ? 2 : 1;
    $('recommendedTBadge').textContent = `แนะนำ: ${recT}`;

    document.querySelectorAll('#cardsPerPageGroup .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.perpage) === state.cardsPerPage);
    });
    $('headerStyleSelect').value = state.headerStyle;
    $('orientationSelect').value = state.orientation;
    $('cardTitleInput').value = state.cardTitle;
    $('headerTagInput').value = state.headerTag;
    $('colHeadersInput').value = state.colHeaders;
    $('cardFooterInput').value = state.cardFooter;
    $('accentColorInput').value = state.accentColor;
    $('fontScaleInput').value = state.fontScale;
    $('fontScaleVal').textContent = `${Math.round(state.fontScale * 100)}%`;
    $('chkCutLines').checked = state.showCutLines;
    $('chkShowCardId').checked = state.showCardId;
    if ($('chkHideSpoiler')) {
      $('chkHideSpoiler').checked = state.hideSpoilerIds;
      $('spoilerSwitchLabel').textContent = state.hideSpoilerIds
        ? '🙈 ซ่อนเลขใบ (กันสปอยล์)'
        : '👁️ แสดงเลขใบ';
    }
  }

  function setWordsList(wordsArray) {
    const clean = parseWords(wordsArray.join('\n'));
    $('wordInput').value = clean.join('\n');
    updateAdvisor();
    saveToStorage();
  }

  function addWord(rawWord) {
    const incoming = parseWords(rawWord);
    if (incoming.length === 0) return;
    const current = parseWords($('wordInput').value);
    setWordsList(current.concat(incoming));
  }

  function removeWord(wordToRemove) {
    const current = parseWords($('wordInput').value);
    setWordsList(current.filter((w) => w !== wordToRemove));
  }

  function renderWordChips(words) {
    const box = $('wordChipsBox');
    if (!box) return;
    if (words.length === 0) {
      box.innerHTML = '<span class="field-hint">ยังไม่มีคำศัพท์ — พิมพ์เพิ่มด้านบนหรือคลิกคำแนะนำด้านล่าง</span>';
      return;
    }
    box.innerHTML = words
      .map(
        (w, i) => `
      <span class="word-chip">
        <span>${i + 1}. ${escapeHtml(w)}</span>
        <button type="button" class="word-chip-remove" data-remove-word="${escapeHtml(w)}" title="ลบคำนี้">×</button>
      </span>`
      )
      .join('');
  }

  function renderSuggestionBank(currentWords) {
    const container = $('suggestChips');
    const bank = $('suggestBank');
    if (!container || !bank) return;
    const currentSet = new Set(currentWords);
    const remaining = SUGGESTED_COM_WORDS_25.filter((w) => !currentSet.has(w));
    if (remaining.length === 0) {
      container.innerHTML = '<span class="field-hint">เพิ่มคำแนะนำครบทั้ง 25 คำแล้ว!</span>';
      $('btnAddAllSuggested').style.display = 'none';
      return;
    }
    $('btnAddAllSuggested').style.display = '';
    const needTo50 = Math.max(0, 50 - currentWords.length);
    $('btnAddAllSuggested').textContent =
      needTo50 > 0
        ? `+ เพิ่มทั้งหมดให้ครบ 50 คำ (+${Math.min(needTo50, remaining.length)} คำ)`
        : `+ เพิ่มคำแนะนำที่เหลือ (+${remaining.length} คำ)`;

    container.innerHTML = remaining
      .map(
        (w) => `<button type="button" class="suggest-chip" data-add-word="${escapeHtml(w)}">+ ${escapeHtml(w)}</button>`
      )
      .join('');
  }

  function updateAdvisor() {
    const words = parseWords($('wordInput').value);
    const N = words.length;
    $('wordCountBadge').textContent = `${N} คำ`;
    $('poolStatsHint').textContent = `คำที่ไม่ซ้ำพร้อมใช้งาน: ${N} คำ`;

    renderWordChips(words);
    renderSuggestionBank(words);

    const advice = BingoEngine.getResearchAdvice(
      state.size,
      state.hasFreeCenter,
      N,
      state.numCards
    );

    const box = $('researchAdvisor');
    box.className = `advisor-box ${advice.level}`;
    const icons = { optimal: '✅', warning: '⚠️', caution: '💡', error: '⛔', info: 'ℹ️' };
    box.querySelector('.advisor-icon').textContent = icons[advice.level] || '📊';
    $('advisorTitle').textContent = advice.title;
    $('advisorDetail').textContent = advice.detail;
  }

  function generateCurrentDeck(switchToPreview, requireConfirmIfPrinted, explicitSeed) {
    if (requireConfirmIfPrinted && state.deck && state.deck.printed) {
      const code = getDeckShortCode(state.deck.seed);
      const ok = window.confirm(
        `ชุดการ์ดปัจจุบัน (#${code}) ถูกสั่งพิมพ์ไว้แล้ว!\nต้องการสร้างชุดใหม่หรือไม่?\n\n(ไม่ต้องห่วง: ชุด #${code} จะยังถูกเก็บไว้ในประวัติชุดการ์ด และสามารถพิมพ์รหัส ${code} เพื่อกู้คืนได้ตลอด)`
      );
      if (!ok) return false;
    }

    const words = parseWords($('wordInput').value);
    const seedToUse =
      typeof explicitSeed === 'number' && explicitSeed > 0 ? explicitSeed : generateSeedCode();
    const result = BingoEngine.generateDeck({
      words,
      size: state.size,
      hasFreeCenter: state.hasFreeCenter,
      numCards: state.numCards,
      useBalancedFrequency: state.useBalancedFrequency,
      useStratification: state.useStratification,
      maxLineOverlap: state.maxLineOverlap,
      maxCardOverlapPct: state.maxCardOverlapPct,
      seed: seedToUse,
    });

    if (!result.ok) {
      $('generateStatus').textContent = `❌ ${result.error}`;
      $('generateStatus').style.color = 'var(--danger)';
      return false;
    }

    state.deck = result;
    state.deck.printed = false;
    state.deck.savedAt = new Date().toISOString();
    saveDeckToStorage(result);
    saveDeckToHistory(result);
    $('badgeCardCount').textContent = `${result.cards.length} ใบ`;

    const shortCode = getDeckShortCode(result.seed);
    if ($('seedInput')) $('seedInput').value = result.seed || '';
    if ($('restoreSeedInput')) $('restoreSeedInput').value = result.seed || '';
    const infoEl = $('callerDeckInfo');
    if (infoEl) {
      infoEl.textContent = `กำลังตรวจบนชุดการ์ด #${shortCode} (${result.cards.length} ใบ | ${result.geom.size}×${result.geom.size}) — บันทึกอัตโนมัติแล้ว`;
    }

    const relaxedMsg =
      result.meta.relaxedCards > 0
        ? ` (ผ่อนปรนเกณฑ์ซ้ำบางส่วน ${result.meta.relaxedCards} ใบเนื่องจากคลังคำแน่น)`
        : ' (ผ่านเกณฑ์ Anti-Collision เข้มงวด 100%)';

    $('generateStatus').textContent = `✅ สร้างสำเร็จ ${result.cards.length} ใบ (รหัสชุด #${shortCode}) | แถวซ้ำ 100%: ${result.audit.sharedLinesCount} คู่ | ความถี่คำ ${result.audit.minFreq}–${result.audit.maxFreq} ครั้ง${relaxedMsg}`;
    $('generateStatus').style.color = 'var(--success)';

    // Update simulation stop round slider max
    const stopSlider = $('simStopRoundInput');
    stopSlider.max = Math.max(10, result.words.length);
    if (Number(stopSlider.value) > result.words.length) {
      stopSlider.value = Math.min(10, result.words.length);
    }
    $('simStopRoundVal').textContent = `รอบที่ ${stopSlider.value}`;

    renderPreview();
    renderCallerSheetPrint();
    runAndRenderSimulation();
    resetCallerGame();

    if (switchToPreview) {
      switchTab('preview');
    }
    return true;
  }

  function applyThemeStyles() {
    const root = document.documentElement;
    root.style.setProperty('--card-accent', state.accentColor);
    root.style.setProperty('--card-accent-light', hexToLightTint(state.accentColor));
    root.style.setProperty('--card-font-scale', String(state.fontScale));

    const pageStyle = $('dynamicPageStyle');
    pageStyle.textContent = `@page { size: A4 ${state.orientation}; margin: 0; }`;
  }

  function renderPreview() {
    applyThemeStyles();
    const stage = $('previewStage');
    stage.innerHTML = '';

    if (!state.deck) {
      stage.innerHTML = '<p style="color:#334155;">ยังไม่ได้สร้างชุดใบบิงโก</p>';
      return;
    }

    const { cards, words, geom } = state.deck;
    const perPage = state.cardsPerPage;
    const totalPages = Math.ceil(cards.length / perPage);

    $('printSummaryText').textContent =
      `ทั้งหมด ${cards.length} ใบ (${geom.size}×${geom.size}) | จัดวาง ${perPage} ใบ/แผ่น (${
        state.orientation === 'portrait' ? 'แนวตั้ง' : 'แนวนอน'
      }) → ใช้กระดาษ A4 ทั้งหมด ${totalPages} แผ่น`;

    const colHeaderList = state.colHeaders
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    const showColHeaders = colHeaderList.length === geom.size;

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      const sheet = document.createElement('div');
      sheet.className = `a4-sheet ${state.orientation} layout-${perPage}${
        state.showCutLines ? ' cut-lines' : ''
      }`;

      const start = pageIdx * perPage;
      const end = Math.min(cards.length, start + perPage);

      for (let i = start; i < end; i++) {
        const card = cards[i];
        const cardEl = document.createElement('div');
        cardEl.className = `bingo-card style-${state.headerStyle}`;

        const shortCode = getDeckShortCode(state.deck.seed);
        const idLabel = `#${String(card.id).padStart(2, '0')} · ${shortCode}`;
        let headerHtml = '';
        if (state.headerStyle === 'tech') {
          const tagHtml = state.headerTag
            ? `<span class="tech-hashtag">${escapeHtml(state.headerTag)}</span>`
            : '';
          const idHtml = state.showCardId
            ? `<span class="tech-card-id">${idLabel}</span>`
            : '';
          headerHtml = `<div class="bingo-card-header">
            ${buildTechCircuitSvg()}
            ${buildTechLogoSvg(state.cardTitle || 'BINGO!')}
            <div class="tech-header-right">${tagHtml}${idHtml}</div>
          </div>`;
        } else if (state.cardTitle || state.showCardId) {
          headerHtml = `<div class="bingo-card-header">
            <span class="bingo-card-title">${escapeHtml(state.cardTitle || 'BINGO')}</span>
            ${state.showCardId ? `<span class="bingo-card-id">${idLabel}</span>` : ''}
          </div>`;
        }

        const colHeadersHtml = showColHeaders
          ? `<div class="bingo-col-headers" style="grid-template-columns: repeat(${geom.size}, 1fr);">
              ${colHeaderList
                .map((h) => `<div class="bingo-col-header-cell">${escapeHtml(h)}</div>`)
                .join('')}
            </div>`
          : '';

        let cellsHtml = '';
        for (let cIdx = 0; cIdx < card.cells.length; cIdx++) {
          const wid = card.cells[cIdx];
          const isLastCol = (cIdx + 1) % geom.size === 0;
          const isLastRow = cIdx >= geom.totalCells - geom.size;
          const borderStyle = `${isLastCol ? 'border-right:none;' : ''}${
            isLastRow ? 'border-bottom:none;' : ''
          }`;
          if (wid === -1) {
            cellsHtml += `<div class="bingo-cell free-cell" style="${borderStyle}">${escapeHtml(
              state.freeText || 'FREE'
            )}</div>`;
          } else {
            const wordStr = words[wid];
            const lenClass =
              wordStr.length >= 13 ? ' cell-long' : wordStr.length >= 10 ? ' cell-med' : '';
            cellsHtml += `<div class="bingo-cell${lenClass}" style="${borderStyle}">${escapeHtml(
              wordStr
            )}</div>`;
          }
        }

        const footerHtml = state.cardFooter
          ? `<div class="bingo-card-footer">${escapeHtml(state.cardFooter)}</div>`
          : '';

        cardEl.innerHTML = `
          ${headerHtml}
          ${colHeadersHtml}
          <div class="bingo-grid" style="grid-template-columns: repeat(${geom.size}, 1fr); grid-template-rows: repeat(${geom.size}, 1fr);">
            ${cellsHtml}
          </div>
          ${footerHtml}
        `;

        sheet.appendChild(cardEl);
      }

      stage.appendChild(sheet);
    }
  }

  function renderCallerSheetPrint() {
    const container = $('callerSheetPrint');
    if (!state.deck) {
      container.innerHTML = '';
      return;
    }

    const { words, geom, cards } = state.deck;
    container.innerHTML = `
      <div class="caller-sheet-page">
        <div style="display:flex; justify-content:space-between; align-items:flex-end; border-bottom:2px solid #0f172a; padding-bottom:8px;">
          <div>
            <h2 style="margin:0; font-size:16pt;">ใบขานคำสำหรับพิธีกร — ${escapeHtml(
              state.cardTitle || 'BINGO'
            )}</h2>
            <p style="margin:2px 0 0; font-size:9.5pt; color:#475569;">
              ตาราง ${geom.size}×${geom.size} | คลังคำ ${words.length} คำ | จำนวนผู้เล่น ${
      cards.length
    } ใบ | Seed: ${state.deck.seed}
            </p>
          </div>
          <div style="font-size:9pt; color:#475569;">ติ๊กช่อง □ เมื่อขานคำแล้ว</div>
        </div>
        <div class="caller-sheet-grid">
          ${words
            .map(
              (w, idx) => `
            <div class="caller-sheet-item">
              <div class="caller-check-box"></div>
              <span style="color:#64748b; font-size:8.5pt; min-width:20px;">${idx + 1}.</span>
              <span>${escapeHtml(w)}</span>
            </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  function runAndRenderSimulation() {
    if (!state.deck) return;
    const trials = Number($('simTrialsInput').value) || 3000;
    const stopRound = Number($('simStopRoundInput').value) || 10;

    const sim = BingoEngine.runMonteCarlo(state.deck, { trials, stopRound });
    state.lastSim = sim;

    const audit = state.deck.audit;
    const geom = state.deck.geom;

    $('simDeckSummary').innerHTML = `
      <span class="pill">ตาราง ${geom.size}×${geom.size} (${audit.wordsPerCard} คำ/ใบ)</span>
      <span class="pill">คลังคำ ${audit.poolSize} คำ</span>
      <span class="pill">${audit.numCards} ใบ</span>
      <span class="pill">M/N = ${audit.coverageRatioPct.toFixed(0)}%</span>
    `;

    // KPI 1: Tie Rate
    $('kpiTieRate').textContent = `${sim.tieRatePct.toFixed(1)}%`;
    $('kpiTieSub').textContent = `เฉลี่ยผู้ชนะรอบแรก ${sim.avgWinnersOnFirst.toFixed(
      2
    )} คน (สูงสุด ${sim.maxTieSize} คน)`;
    const tieCard = $('kpiTieRate').closest('.kpi-card');
    tieCard.className = `kpi-card ${
      sim.tieRatePct <= 15 ? 'good' : sim.tieRatePct <= 24 ? 'warn' : 'bad'
    }`;

    // KPI 2: Avg First Round
    $('kpiAvgRound').textContent = `${sim.avgFirstRound.toFixed(1)} รอบ`;
    $('kpiRoundSub').textContent = `มัธยฐานรอบที่ ${sim.medianFirstRound} | 95% จบในรอบที่ ${sim.p95FirstRound}`;

    // KPI 3: No Bingo by Stop Round
    $('kpiNoBingoLabel').textContent = `โอกาสไม่บิงเลย (ถ้าหยุดรอบ ${stopRound})`;
    $('kpiNoBingo').textContent = `${sim.noBingoByStopPct.toFixed(1)}%`;
    $('kpiPigeonhole').textContent = `การันตีบิง 100% ภายในรอบที่ ${audit.pigeonholeMaxRound} (Pigeonhole)`;

    // KPI 4: Anti-Collision Audit
    $('kpiSharedLines').textContent = `${audit.sharedLinesCount} แถวซ้ำ`;
    $('kpiOverlapSub').textContent = `ซ้ำสูงสุดต่อแถว ${audit.maxLineOverlapObserved}/${geom.size} คำ | ซ้ำเฉลี่ยทั้งใบ ${audit.avgCardOverlapPct.toFixed(
      0
    )}%`;
    const auditCard = $('kpiSharedLines').closest('.kpi-card');
    auditCard.className = `kpi-card ${audit.sharedLinesCount === 0 ? 'good' : 'warn'}`;

    // Render Round Distribution Bar Chart
    const chartEl = $('roundDistChart');
    chartEl.innerHTML = '';
    let maxCount = 1;
    for (let r = sim.minFirstRound; r <= sim.maxFirstRound; r++) {
      if (sim.roundHist[r] > maxCount) maxCount = sim.roundHist[r];
    }

    const startR = Math.max(1, sim.minFirstRound);
    const endR = Math.min(audit.poolSize, sim.maxFirstRound);

    for (let r = startR; r <= endR; r++) {
      const count = sim.roundHist[r];
      const pct = (count / sim.trials) * 100;
      const heightPct = Math.max(2, (count / maxCount) * 100);
      const isAfterStop = r > stopRound;

      const col = document.createElement('div');
      col.className = 'bar-col';
      col.title = `รอบที่ ${r}: ${pct.toFixed(2)}% (${count} เกม)`;
      col.innerHTML = `
        <span class="bar-pct">${pct >= 1 ? `${pct.toFixed(0)}%` : ''}</span>
        <div class="bar-fill ${isAfterStop ? 'cutoff' : ''}" style="height:${heightPct}%"></div>
        <span class="bar-label">${r}</span>
      `;
      chartEl.appendChild(col);
    }

    // Render BIBD Word Frequency Audit
    $('bibdAuditSubtitle').textContent = `เป้าหมายเฉลี่ย ${audit.idealFreq.toFixed(
      1
    )} ใบ/คำ | จริง: ${audit.minFreq}–${audit.maxFreq} ใบ (ต่างกัน ${audit.freqSpread})`;

    const freqGrid = $('wordFreqGrid');
    freqGrid.innerHTML = state.deck.words
      .map(
        (w, idx) => `
      <div class="freq-item">
        <span class="freq-word" title="${escapeHtml(w)}">${idx + 1}. ${escapeHtml(w)}</span>
        <span class="freq-count">${audit.usageCounts[idx]} ใบ</span>
      </div>`
      )
      .join('');
  }

  // LIVE CALLER MODE
  function resetCallerGame() {
    if (!state.deck) return;
    const N = state.deck.words.length;
    const arr = Array.from({ length: N }, (_, i) => i);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    state.callerOrder = arr;
    state.callerCursor = 0;
    state.calledSet = new Set();

    $('callerRoundLabel').textContent = `พร้อมเริ่มเกม — เหลือ ${N} คำ`;
    $('callerCurrentWord').textContent = 'กดปุ่มเพื่อสุ่มขานคำ';
    $('calledCountBadge').textContent = '0';
    $('calledHistoryChips').innerHTML = '<span class="field-hint">ยังไม่มีคำที่ถูกขาน</span>';
    $('verifyCardIdInput').max = state.deck.cards.length;
    if ($('onlineStartCardInput')) {
      $('onlineStartCardInput').max = state.deck.cards.length;
    }
    renderLiveRadar();
    renderVerifyCard();
    broadcastToProjector();

    // Sync reset to active online room (increments roundVersion so players clear marks)
    if (state.online.activeRoomCode && window.BingoOnline) {
      state.online.roundVersion += 1;
      state.online.claims = [];
      renderOnlineClaims();
      BingoOnline.resetRoomCalls(state.online.activeRoomCode, state.online.roundVersion).catch(
        (err) => setOnlineHostAlert('⚠️ ซิงก์การรีเซ็ตไม่สำเร็จ: ' + err.message, true)
      );
    }
  }

  function drawNextWord() {
    if (!state.deck) return;
    const N = state.deck.words.length;
    if (state.callerCursor >= N) {
      $('callerRoundLabel').textContent = `ขานครบทั้ง ${N} คำแล้ว!`;
      return;
    }

    const wid = state.callerOrder[state.callerCursor];
    state.callerCursor++;
    state.calledSet.add(wid);

    const remaining = N - state.callerCursor;
    $('callerRoundLabel').textContent = `รอบที่ ${state.callerCursor} / ${N} — เหลือ ${remaining} คำ`;
    $('callerCurrentWord').textContent = state.deck.words[wid];
    $('calledCountBadge').textContent = String(state.callerCursor);

    // Render history newest first
    const chips = [];
    for (let i = state.callerCursor - 1; i >= 0; i--) {
      const id = state.callerOrder[i];
      const latestClass = i === state.callerCursor - 1 ? ' latest' : '';
      chips.push(
        `<span class="history-chip${latestClass}">${i + 1}. ${escapeHtml(
          state.deck.words[id]
        )}</span>`
      );
    }
    $('calledHistoryChips').innerHTML = chips.join('');
    renderLiveRadar();
    renderVerifyCard();
    broadcastToProjector();

    // Sync drawn word to active online room
    if (state.online.activeRoomCode && window.BingoOnline) {
      const calledList = state.callerOrder.slice(0, state.callerCursor);
      BingoOnline.syncCalledWords(state.online.activeRoomCode, calledList, wid).catch((err) =>
        setOnlineHostAlert('⚠️ ซิงก์คำที่ขานไม่สำเร็จ: ' + err.message, true)
      );
    }
  }

  function renderVerifyCard() {
    if (!state.deck) return;
    const idNum = Number($('verifyCardIdInput').value) || 1;
    const card = state.deck.cards.find((c) => c.id === idNum);
    const gridEl = $('verifyCardGrid');
    const banner = $('verifyResultBanner');

    if (!card) {
      banner.className = 'advisor-box error';
      $('verifyResultTitle').textContent = `ไม่พบใบหมายเลข #${idNum}`;
      $('verifyResultDetail').textContent = `ชุดนี้มีใบหมายเลข 1 ถึง ${state.deck.cards.length}`;
      gridEl.innerHTML = '';
      return;
    }

    const evalRes = BingoEngine.evaluateCardBingo(card, state.deck.geom, state.calledSet);
    if (evalRes.isBingo) {
      banner.className = 'advisor-box optimal';
      banner.querySelector('.advisor-icon').textContent = '🎉';
      $('verifyResultTitle').textContent = `ใบ #${String(card.id).padStart(
        2,
        '0'
      )} — บิงโกจริง! (${evalRes.bingoLines} แถว)`;
      $('verifyResultDetail').textContent = `กากบาทได้ทั้งหมด ${evalRes.markedCount}/${state.deck.geom.totalCells} ช่อง`;
    } else {
      banner.className = 'advisor-box info';
      banner.querySelector('.advisor-icon').textContent = '🔍';
      $('verifyResultTitle').textContent = `ใบ #${String(card.id).padStart(2, '0')} — ยังไม่บิงโก`;
      $('verifyResultDetail').textContent = `กากบาทได้แล้ว ${evalRes.markedCount}/${state.deck.geom.totalCells} ช่อง`;
    }

    gridEl.style.gridTemplateColumns = `repeat(${state.deck.geom.size}, 1fr)`;
    gridEl.innerHTML = card.cells
      .map((wid, idx) => {
        const isWin = evalRes.winningCells.has(idx);
        const isMarked = wid === -1 || state.calledSet.has(wid);
        const cls = isWin ? ' winning' : isMarked ? ' marked' : '';
        const text = wid === -1 ? state.freeText || 'FREE' : state.deck.words[wid];
        return `<div class="verify-cell${cls}">${escapeHtml(text)}</div>`;
      })
      .join('');
  }

  function renderLiveRadar() {
    if (!state.deck) return;
    const winners = [];
    const nearMisses = [];

    for (const card of state.deck.cards) {
      const ev = BingoEngine.evaluateCardBingo(card, state.deck.geom, state.calledSet);
      if (ev.isBingo) {
        winners.push({ id: card.id, bingoLines: ev.bingoLines });
      } else if (ev.isNearMiss) {
        nearMisses.push({ id: card.id, nearMissLines: ev.nearMissLines });
      }
    }

    winners.sort((a, b) => b.bingoLines - a.bingoLines || a.id - b.id);

    const totalBadge = $('radarTotalCardsBadge');
    if (totalBadge) totalBadge.textContent = `${state.deck.cards.length} ใบ`;

    const winCountEl = $('radarWinnerCount');
    const nearCountEl = $('radarNearMissCount');
    const winStatEl = $('radarWinnerStat');
    const nearStatEl = $('radarNearMissStat');
    const detailsEl = $('radarDetails');

    if (winCountEl) winCountEl.textContent = `${winners.length} ใบ`;
    if (nearCountEl) nearCountEl.textContent = `${nearMisses.length} ใบ`;
    if (winStatEl) winStatEl.classList.toggle('has-winners', winners.length > 0);
    if (nearStatEl) nearStatEl.classList.toggle('has-nearmiss', nearMisses.length > 0);

    if (!detailsEl) return;

    if (winners.length === 0 && nearMisses.length === 0) {
      detailsEl.innerHTML =
        state.callerCursor === 0
          ? ''
          : '<div class="radar-spoiler-notice">ยังไม่มีใบที่บิงโกหรือรออีก 1 ช่องในรอบนี้</div>';
      return;
    }

    if (state.hideSpoilerIds) {
      detailsEl.innerHTML =
        '<div class="radar-spoiler-notice">🙈 กำลังซ่อนเลขใบกันสปอยล์ — ปิดสวิตช์ด้านบนเพื่อดูเลขใบและคลิกตรวจสอบ</div>';
      return;
    }

    let html = '';
    if (winners.length > 0) {
      html += `<div class="radar-group">
        <div class="radar-group-label">🏆 ใบที่บิงโกแล้ว (คลิกเพื่อเปิดดูตาราง):</div>
        <div class="radar-chips">${winners
          .map(
            (w) =>
              `<button type="button" class="radar-chip winner" data-inspect-card="${w.id}">#${String(
                w.id
              ).padStart(2, '0')} (${w.bingoLines} แถว)</button>`
          )
          .join('')}</div>
      </div>`;
    }
    if (nearMisses.length > 0) {
      html += `<div class="radar-group">
        <div class="radar-group-label">🔥 ใบที่รออีก 1 ช่อง (${nearMisses.length} ใบ):</div>
        <div class="radar-chips">${nearMisses
          .map(
            (n) =>
              `<button type="button" class="radar-chip nearmiss" data-inspect-card="${n.id}">#${String(
                n.id
              ).padStart(2, '0')}${n.nearMissLines > 1 ? ` (${n.nearMissLines} ทาง)` : ''}</button>`
          )
          .join('')}</div>
      </div>`;
    }
    detailsEl.innerHTML = html;
  }

  function switchTab(tabName) {
    document.querySelectorAll('.nav-tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.id === `tab-${tabName}`);
    });
  }

  function bindEvents() {
    // Tabs
    document.querySelectorAll('.nav-tab').forEach((tab) => {
      tab.addEventListener('click', () => switchTab(tab.dataset.tab));
    });

    // Research Plan Quick Actions
    $('btnPlanA').addEventListener('click', () => {
      const current = parseWords($('wordInput').value);
      const merged = current.concat(SUGGESTED_COM_WORDS_25);
      state.size = 5;
      state.hasFreeCenter = false;
      state.maxLineOverlap = 3;
      setWordsList(merged.slice(0, Math.max(50, current.length)));
      syncControlsFromState();
      generateCurrentDeck(false);
    });

    $('btnPlanB').addEventListener('click', () => {
      state.size = 4;
      state.hasFreeCenter = false;
      state.maxLineOverlap = 2;
      setWordsList(DOCX_WORDS_25);
      syncControlsFromState();
      generateCurrentDeck(false);
    });

    $('btnPlanOriginal').addEventListener('click', () => {
      state.size = 5;
      state.hasFreeCenter = false;
      state.maxLineOverlap = 3;
      setWordsList(DOCX_WORDS_25);
      syncControlsFromState();
      generateCurrentDeck(false);
    });

    // Presets
    $('btnPresetDocx25').addEventListener('click', () => {
      setWordsList(DOCX_WORDS_25);
    });
    $('btnPresetCom50').addEventListener('click', () => {
      setWordsList(PRESET_WORDS_50);
    });
    $('btnPreset75').addEventListener('click', () => {
      setWordsList(PRESET_WORDS_75);
    });

    // Interactive Add / Remove Word Chips
    const handleAddInput = () => {
      const val = $('newWordInput').value.trim();
      if (!val) return;
      addWord(val);
      $('newWordInput').value = '';
      $('newWordInput').focus();
    };
    $('btnAddWord').addEventListener('click', handleAddInput);
    $('newWordInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleAddInput();
      }
    });

    $('wordChipsBox').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-remove-word]');
      if (!btn) return;
      removeWord(btn.getAttribute('data-remove-word'));
    });

    $('suggestChips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add-word]');
      if (!btn) return;
      addWord(btn.getAttribute('data-add-word'));
    });

    $('btnAddAllSuggested').addEventListener('click', () => {
      const current = parseWords($('wordInput').value);
      const currentSet = new Set(current);
      const remaining = SUGGESTED_COM_WORDS_25.filter((w) => !currentSet.has(w));
      const needTo50 = Math.max(0, 50 - current.length);
      const toAdd = needTo50 > 0 ? remaining.slice(0, needTo50) : remaining;
      setWordsList(current.concat(toAdd));
    });

    $('btnDedup').addEventListener('click', () => {
      const words = parseWords($('wordInput').value);
      $('wordInput').value = words.join('\n');
      updateAdvisor();
      saveToStorage();
    });

    $('btnClearWords').addEventListener('click', () => {
      $('wordInput').value = '';
      updateAdvisor();
      saveToStorage();
    });

    $('fileImport').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const words = parseWords(String(reader.result || ''));
        $('wordInput').value = words.join('\n');
        updateAdvisor();
        saveToStorage();
      };
      reader.readAsText(file, 'utf-8');
      e.target.value = '';
    });

    $('wordInput').addEventListener('input', () => {
      updateAdvisor();
      saveToStorage();
    });

    // Grid size
    document.querySelectorAll('#gridSizeGroup .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.size = Number(btn.dataset.size);
        if (state.size % 2 === 0) state.hasFreeCenter = false;
        state.maxLineOverlap = state.size === 5 ? 3 : state.size === 4 ? 2 : 1;
        syncControlsFromState();
        updateAdvisor();
        saveToStorage();
      });
    });

    $('numCardsInput').addEventListener('input', (e) => {
      state.numCards = Math.max(1, Math.min(500, Number(e.target.value) || 1));
      updateAdvisor();
      saveToStorage();
    });

    $('freeTextInput').addEventListener('input', (e) => {
      state.freeText = e.target.value;
      renderPreview();
      saveToStorage();
    });

    $('chkFreeCenter').addEventListener('change', (e) => {
      state.hasFreeCenter = e.target.checked;
      updateAdvisor();
      saveToStorage();
    });

    $('chkBibd').addEventListener('change', (e) => {
      state.useBalancedFrequency = e.target.checked;
      saveToStorage();
    });

    $('chkStratify').addEventListener('change', (e) => {
      state.useStratification = e.target.checked;
      saveToStorage();
    });

    $('maxLineOverlapInput').addEventListener('change', (e) => {
      state.maxLineOverlap = Number(e.target.value);
      saveToStorage();
    });

    $('maxCardOverlapInput').addEventListener('input', (e) => {
      state.maxCardOverlapPct = Math.max(20, Math.min(100, Number(e.target.value) || 75));
      saveToStorage();
    });

    // Generate buttons
    $('btnRandomSeed').addEventListener('click', () => {
      $('seedInput').value = generateSeedCode();
    });

    $('btnGenerate').addEventListener('click', () => {
      const typedSeed = Number($('seedInput').value);
      const useSeed = typedSeed > 0 ? typedSeed : generateSeedCode();
      generateCurrentDeck(true, true, useSeed);
    });
    $('btnRegeneratePreview').addEventListener('click', () =>
      generateCurrentDeck(false, true, generateSeedCode())
    );

    const handleDeckHistorySwitch = (e) => {
      const targetSeed = Number(e.target.value);
      if (!targetSeed) return;
      const history = loadDeckHistory();
      const found = history.find((item) => item.seed === targetSeed);
      if (!found) return;
      const hydrated = hydrateDeck(found);
      if (hydrated) applyLoadedDeck(hydrated, '(สลับจากประวัติชุดการ์ด)');
    };
    $('deckHistoryPreviewSelect').addEventListener('change', handleDeckHistorySwitch);
    $('deckHistoryCallerSelect').addEventListener('change', handleDeckHistorySwitch);

    $('btnRestoreBySeed').addEventListener('click', () => {
      const seedVal = Number($('restoreSeedInput').value);
      if (!seedVal || seedVal <= 0) {
        alert('กรุณากรอกรหัสชุดตัวเลข (เช่น 482915) ที่พิมพ์อยู่บนหัวการ์ด');
        return;
      }
      // First check if exact deck is already in history
      const history = loadDeckHistory();
      const found = history.find((item) => Number(item.seed) === seedVal);
      if (found) {
        const hydrated = hydrateDeck(found);
        if (hydrated) {
          applyLoadedDeck(hydrated, '(กู้คืนจากประวัติด้วยรหัสชุด)');
          return;
        }
      }
      // Otherwise regenerate deterministically with the exact seed
      const ok = generateCurrentDeck(false, false, seedVal);
      if (ok) {
        $('callerDeckInfo').textContent = `✅ กู้คืนชุดการ์ด #${getDeckShortCode(
          seedVal
        )} สำเร็จ (สร้างซ้ำจากรหัสชุดแบบ 100% Deterministic)`;
      }
    });

    // Print Layout Controls
    document.querySelectorAll('#cardsPerPageGroup .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.cardsPerPage = Number(btn.dataset.perpage);
        syncControlsFromState();
        renderPreview();
        saveToStorage();
      });
    });

    $('headerStyleSelect').addEventListener('change', (e) => {
      state.headerStyle = e.target.value;
      renderPreview();
      saveToStorage();
    });

    $('orientationSelect').addEventListener('change', (e) => {
      state.orientation = e.target.value;
      renderPreview();
      saveToStorage();
    });

    $('cardTitleInput').addEventListener('input', (e) => {
      state.cardTitle = e.target.value;
      renderPreview();
      renderCallerSheetPrint();
      saveToStorage();
    });

    $('headerTagInput').addEventListener('input', (e) => {
      state.headerTag = e.target.value;
      renderPreview();
      saveToStorage();
    });

    $('colHeadersInput').addEventListener('input', (e) => {
      state.colHeaders = e.target.value;
      renderPreview();
      saveToStorage();
    });

    $('cardFooterInput').addEventListener('input', (e) => {
      state.cardFooter = e.target.value;
      renderPreview();
      saveToStorage();
    });

    $('accentColorInput').addEventListener('change', (e) => {
      state.accentColor = e.target.value;
      renderPreview();
      saveToStorage();
    });

    $('fontScaleInput').addEventListener('input', (e) => {
      state.fontScale = Number(e.target.value);
      $('fontScaleVal').textContent = `${Math.round(state.fontScale * 100)}%`;
      applyThemeStyles();
      saveToStorage();
    });

    $('chkCutLines').addEventListener('change', (e) => {
      state.showCutLines = e.target.checked;
      renderPreview();
      saveToStorage();
    });

    $('chkShowCardId').addEventListener('change', (e) => {
      state.showCardId = e.target.checked;
      renderPreview();
      saveToStorage();
    });

    // Printing & Export
    $('btnPrintCards').addEventListener('click', () => {
      markCurrentDeckPrinted();
      document.body.className = 'print-mode-cards';
      applyThemeStyles();
      window.print();
    });

    $('btnPrintCallerSheet').addEventListener('click', () => {
      document.body.className = 'print-mode-caller';
      $('dynamicPageStyle').textContent = '@page { size: A4 portrait; margin: 0; }';
      window.print();
      setTimeout(() => {
        document.body.className = 'print-mode-cards';
        applyThemeStyles();
      }, 400);
    });

    $('btnExportJson').addEventListener('click', () => {
      if (!state.deck) return;
      const exportData = {
        title: state.cardTitle,
        seed: state.deck.seed,
        gridSize: state.deck.geom.size,
        hasFreeCenter: state.deck.geom.freeIdx >= 0,
        words: state.deck.words,
        audit: state.deck.audit,
        meta: state.deck.meta,
        cards: state.deck.cards.map((c) => ({
          id: c.id,
          cells: c.cells,
          grid: c.cells.map((wid) => (wid === -1 ? state.freeText : state.deck.words[wid])),
        })),
      };
      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const shortSeed = getDeckShortCode(state.deck.seed);
      a.download = `bingo-deck-${state.deck.geom.size}x${state.deck.geom.size}-${state.deck.cards.length}cards-${shortSeed}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    const handleDeckImportFile = (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || '{}'));
          const hydrated = hydrateDeck(parsed);
          if (!hydrated) {
            alert('ไฟล์ JSON ไม่ถูกต้องหรือไม่ใช่ไฟล์ชุดการ์ดบิงโก');
            return;
          }
          if (parsed.title) state.cardTitle = parsed.title;
          applyLoadedDeck(hydrated, `(นำเข้าจาก ${file.name})`);
        } catch (err) {
          alert('ไม่สามารถอ่านไฟล์ JSON ได้: ' + err.message);
        }
      };
      reader.readAsText(file, 'utf-8');
      e.target.value = '';
    };

    $('fileImportDeckPreview').addEventListener('change', handleDeckImportFile);
    $('fileImportDeckCaller').addEventListener('change', handleDeckImportFile);

    // Simulation controls
    $('btnRunSim').addEventListener('click', runAndRenderSimulation);
    $('simTrialsInput').addEventListener('change', runAndRenderSimulation);
    $('simStopRoundInput').addEventListener('input', (e) => {
      $('simStopRoundVal').textContent = `รอบที่ ${e.target.value}`;
      runAndRenderSimulation();
    });

    // Caller controls
    $('btnDrawWord').addEventListener('click', drawNextWord);
    $('btnResetCaller').addEventListener('click', resetCallerGame);
    $('btnVerifyCard').addEventListener('click', renderVerifyCard);
    $('verifyCardIdInput').addEventListener('change', renderVerifyCard);

    $('chkHideSpoiler').addEventListener('change', (e) => {
      state.hideSpoilerIds = e.target.checked;
      $('spoilerSwitchLabel').textContent = state.hideSpoilerIds
        ? '🙈 ซ่อนเลขใบ (กันสปอยล์)'
        : '👁️ แสดงเลขใบ';
      renderLiveRadar();
      saveToStorage();
    });

    $('radarDetails').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-inspect-card]');
      if (!chip) return;
      const cardId = Number(chip.getAttribute('data-inspect-card'));
      if (!cardId) return;
      $('verifyCardIdInput').value = cardId;
      renderVerifyCard();
    });

    bindOnlineEvents();
  }

  /* ---------------- ONLINE HYBRID ROOM & QR CODE ---------------- */

  function setOnlineHostAlert(msg, isError) {
    const el = $('onlineHostAlert');
    if (!el) return;
    el.textContent = msg || '';
    el.style.color = isError ? 'var(--danger, #dc2626)' : 'var(--success, #059669)';
  }

  function renderOnlineHostUI() {
    const isLive = Boolean(state.online.activeRoomCode);
    const badge = $('onlineStatusBadge');
    if (badge) {
      if (isLive) {
        badge.className = 'online-status-pill live';
        badge.textContent = `🟢 ออนไลน์ ห้อง ${state.online.activeRoomCode} (${state.online.joinedCount} คน)`;
      } else {
        const fbReady = window.BingoOnline && BingoOnline.isFirebaseConfigured();
        badge.className = 'online-status-pill idle';
        badge.textContent = fbReady
          ? '⚪ พร้อมเปิดห้องออนไลน์ (Firebase พร้อม)'
          : '⚪ ยังไม่ได้ตั้งค่า Firebase (ใช้โหมด QR ออฟไลน์ได้)';
      }
    }

    $('onlineSetupRow').classList.toggle('hidden', isLive);
    $('onlineActiveBar').classList.toggle('hidden', !isLive);
    $('onlineClaimsBox').classList.toggle('hidden', !isLive);

    if (isLive) {
      $('onlineRoomCodeDisplay').textContent = state.online.activeRoomCode;
      $('onlineJoinedCount').textContent = `${state.online.joinedCount} คน`;
      const maxId = state.deck ? state.deck.cards.length : 25;
      $('onlineCardRangeDisplay').textContent = `#${String(state.online.startCardId).padStart(
        2,
        '0'
      )}–#${String(maxId).padStart(2, '0')}`;
    }
  }

  function renderOnlineClaims() {
    broadcastToProjector();
    const listEl = $('onlineClaimsList');
    const countEl = $('onlineClaimsCount');
    if (!listEl || !countEl) return;

    const currentClaims = (state.online.claims || []).filter(
      (c) => Number(c.roundVersion || 1) === Number(state.online.roundVersion || 1)
    );
    countEl.textContent = `${currentClaims.length} คน`;

    if (currentClaims.length === 0) {
      listEl.innerHTML = '<span class="field-hint">ยังไม่มีผู้เล่นกดปุ่ม BINGO! ในรอบนี้</span>';
      return;
    }

    listEl.innerHTML = currentClaims
      .map((c, idx) => {
        // Double-check against host's authoritative calledSet
        let hostVerified = false;
        if (state.deck) {
          const card = state.deck.cards.find((x) => x.id === Number(c.cardId));
          if (card) {
            const ev = BingoEngine.evaluateCardBingo(card, state.deck.geom, state.calledSet);
            hostVerified = ev.isBingo;
          }
        }
        const statusTag = hostVerified ? '✅ บิงโกจริง' : '⚠️ รอตรวจซ้ำ';
        return `<div class="claim-item">
          <div class="claim-item-info">
            <span class="claim-rank">#${idx + 1}</span>
            <strong>${escapeHtml(c.playerName || 'ผู้เล่น')}</strong>
            <span>ใบ #${String(c.cardId).padStart(2, '0')} (${c.bingoLines || 1} แถว)</span>
            <span>${statusTag}</span>
          </div>
          <button type="button" class="btn btn-primary btn-sm" data-claim-card="${c.cardId}">ตรวจใบนี้</button>
        </div>`;
      })
      .join('');
  }

  function renderQrSvg(text) {
    if (typeof window.qrcode !== 'function') {
      return '<div class="field-hint">ไม่สามารถโหลดตัวสร้าง QR Code ได้ (กรุณาตรวจสอบอินเทอร์เน็ต หรือคัดลอกลิงก์ด้านล่างแทน)</div>';
    }
    try {
      const qr = window.qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      return qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
    } catch (err) {
      return `<div class="field-hint">ข้อมูลยาวเกินขนาด QR Code (${text.length} ตัวอักษร) กรุณาคัดลอกลิงก์ด้านล่างแทน</div>`;
    }
  }

  function openQrModal({ title, subtitle, roomCode, url }) {
    $('qrModalTitle').textContent = title;
    $('qrModalSubtitle').textContent = subtitle;
    if (roomCode) {
      $('qrRoomCodeBanner').classList.remove('hidden');
      $('qrModalRoomCode').textContent = roomCode;
    } else {
      $('qrRoomCodeBanner').classList.add('hidden');
    }
    $('qrSvgWrap').innerHTML = renderQrSvg(url);
    $('qrUrlInput').value = url;
    $('qrTestLink').href = url;
    $('qrFileProtocolWarn').classList.toggle('hidden', window.location.protocol !== 'file:');
    $('qrModal').classList.remove('hidden');
  }

  function parseFirebaseConfigInput(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return null;
    // Try strict JSON first
    try {
      return JSON.parse(text);
    } catch (_) {}

    // Extract object body if user pasted "const firebaseConfig = { ... };"
    const braceStart = text.indexOf('{');
    const braceEnd = text.lastIndexOf('}');
    if (braceStart >= 0 && braceEnd > braceStart) {
      const body = text.slice(braceStart, braceEnd + 1);
      // Convert JS object keys to valid JSON (apiKey: "..." -> "apiKey": "...")
      const jsonish = body
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '')
        .replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":')
        .replace(/'/g, '"')
        .replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(jsonish);
    }
    throw new Error('รูปแบบข้อมูลไม่ถูกต้อง กรุณาวางอ็อบเจกต์ firebaseConfig ให้ครบตั้งแต่ { ถึง }');
  }

  function bindOnlineEvents() {
    if (!window.BingoOnline) return;

    $('btnCreateOnlineRoom').addEventListener('click', async () => {
      if (!state.deck) {
        alert('กรุณาสร้างชุดใบบิงโกก่อนเปิดห้องครับ');
        return;
      }
      if (!BingoOnline.isFirebaseConfigured()) {
        openFirebaseConfigModal();
        setOnlineHostAlert('กรุณากรอก Firebase Config ก่อนเปิดห้องออนไลน์ Real-time', true);
        return;
      }

      const btn = $('btnCreateOnlineRoom');
      btn.disabled = true;
      btn.textContent = 'กำลังเปิดห้อง...';
      setOnlineHostAlert('');

      try {
        const startCardId = Math.max(
          1,
          Math.min(state.deck.cards.length, Number($('onlineStartCardInput').value) || 1)
        );
        const strictDaub = Boolean($('chkStrictDaub').checked);
        const calledList = state.callerOrder.slice(0, state.callerCursor);
        const currentWordId =
          state.callerCursor > 0 ? state.callerOrder[state.callerCursor - 1] : null;

        const created = await BingoOnline.createRoom(state.deck, {
          title: state.cardTitle,
          headerTag: state.headerTag,
          freeText: state.freeText,
          onlineStartCardId: startCardId,
          strictDaub,
          calledIds: calledList,
          currentWordId,
        });

        state.online.activeRoomCode = created.roomCode;
        state.online.hostToken = created.hostToken;
        state.online.roundVersion = created.roundVersion;
        state.online.startCardId = created.startCardId;
        state.online.strictDaub = strictDaub;
        state.online.joinedCount = 0;
        state.online.claims = [];

        // Subscribe to room doc (for live joinedCount) and claims subcollection
        if (state.online.unsubRoom) state.online.unsubRoom();
        state.online.unsubRoom = BingoOnline.subscribeRoom(created.roomCode, (data) => {
          if (!data) return;
          state.online.joinedCount = Number(data.joinedCount || 0);
          renderOnlineHostUI();
        });

        if (state.online.unsubClaims) state.online.unsubClaims();
        state.online.unsubClaims = BingoOnline.subscribeClaims(created.roomCode, (claims) => {
          state.online.claims = claims;
          renderOnlineClaims();
        });

        renderOnlineHostUI();
        renderOnlineClaims();
        setOnlineHostAlert(
          `✅ เปิดห้องออนไลน์ ${created.roomCode} สำเร็จ! กด "แสดง QR ขึ้นจอใหญ่" เพื่อให้ผู้เล่นสแกนเข้าห้อง`,
          false
        );

        const url = BingoOnline.buildPlayUrl({ room: created.roomCode });
        openQrModal({
          title: '🌐 สแกน QR Code เพื่อเข้าห้องบิงโกออนไลน์',
          subtitle: 'ระบบจะแจกใบบิงโกที่ไม่ซ้ำกันอัตโนมัติ และอัปเดตคำที่ขานแบบ Real-time',
          roomCode: created.roomCode,
          url,
        });
      } catch (err) {
        setOnlineHostAlert('❌ เปิดห้องไม่สำเร็จ: ' + err.message, true);
      } finally {
        btn.disabled = false;
        btn.textContent = '🌐 เปิดห้องออนไลน์ (Real-time)';
      }
    });

    const handleShowOfflineQr = async () => {
      if (!state.deck) {
        alert('กรุณาสร้างชุดใบบิงโกก่อนครับ');
        return;
      }
      try {
        const startCardId = Math.max(
          1,
          Math.min(state.deck.cards.length, Number($('onlineStartCardInput').value) || 1)
        );
        const encoded = await BingoOnline.encodeOfflinePayload(state.deck, {
          title: state.cardTitle,
          headerTag: state.headerTag,
          freeText: state.freeText,
          onlineStartCardId: startCardId,
        });
        const url = BingoOnline.buildPlayUrl({ offlineHash: encoded });
        openQrModal({
          title: '📴 QR Code โหมดออฟไลน์ (ไม่ต้องใช้เซิร์ฟเวอร์)',
          subtitle: 'ผู้เล่นสแกนเพื่อเปิดการ์ดดิจิทัลจากสำรับเดียวกันและแตะติ๊กเองตามเสียงพิธีกร',
          roomCode: null,
          url,
        });
      } catch (err) {
        setOnlineHostAlert('❌ สร้างลิงก์ออฟไลน์ไม่สำเร็จ: ' + err.message, true);
      }
    };

    $('btnShowOfflineQr').addEventListener('click', handleShowOfflineQr);
    $('btnShowOfflineQrActive').addEventListener('click', handleShowOfflineQr);

    $('btnShowOnlineQr').addEventListener('click', () => {
      if (!state.online.activeRoomCode) return;
      const url = BingoOnline.buildPlayUrl({ room: state.online.activeRoomCode });
      openQrModal({
        title: '🌐 สแกน QR Code เพื่อเข้าห้องบิงโกออนไลน์',
        subtitle: 'ระบบจะแจกใบบิงโกที่ไม่ซ้ำกันอัตโนมัติ และอัปเดตคำที่ขานแบบ Real-time',
        roomCode: state.online.activeRoomCode,
        url,
      });
    });

    $('btnCopyOnlineUrl').addEventListener('click', async () => {
      if (!state.online.activeRoomCode) return;
      const url = BingoOnline.buildPlayUrl({ room: state.online.activeRoomCode });
      try {
        await navigator.clipboard.writeText(url);
        setOnlineHostAlert('📋 คัดลอกลิงก์ห้องออนไลน์แล้ว: ' + url, false);
      } catch (_) {
        window.prompt('คัดลอกลิงก์นี้ส่งให้ผู้เล่น:', url);
      }
    });

    $('btnCloseOnlineRoom').addEventListener('click', async () => {
      const code = state.online.activeRoomCode;
      if (!code) return;
      if (!confirm(`ต้องการปิดห้องออนไลน์ ${code} ใช่หรือไม่?`)) return;
      try {
        await BingoOnline.closeRoom(code);
      } catch (_) {}
      if (state.online.unsubRoom) state.online.unsubRoom();
      if (state.online.unsubClaims) state.online.unsubClaims();
      state.online.activeRoomCode = null;
      state.online.unsubRoom = null;
      state.online.unsubClaims = null;
      state.online.claims = [];
      renderOnlineHostUI();
      setOnlineHostAlert(`ปิดห้อง ${code} เรียบร้อยแล้ว`, false);
    });

    $('onlineClaimsList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-claim-card]');
      if (!btn) return;
      const cardId = Number(btn.getAttribute('data-claim-card'));
      if (!cardId) return;
      $('verifyCardIdInput').value = cardId;
      renderVerifyCard();
      $('verifyCardGrid').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    // QR Modal
    $('btnCloseQrModal').addEventListener('click', () => $('qrModal').classList.add('hidden'));
    $('qrModal').addEventListener('click', (e) => {
      if (e.target === $('qrModal')) $('qrModal').classList.add('hidden');
    });
    $('btnCopyQrUrl').addEventListener('click', async () => {
      const url = $('qrUrlInput').value;
      try {
        await navigator.clipboard.writeText(url);
        $('btnCopyQrUrl').textContent = 'คัดลอกแล้ว ✓';
        setTimeout(() => ($('btnCopyQrUrl').textContent = 'คัดลอกลิงก์'), 1800);
      } catch (_) {
        $('qrUrlInput').select();
        document.execCommand('copy');
      }
    });

    // Firebase Config Modal
    function openFirebaseConfigModal() {
      const existing = BingoOnline.getFirebaseConfig();
      $('firebaseConfigTextarea').value = existing ? JSON.stringify(existing, null, 2) : '';
      $('firebaseConfigStatus').textContent = existing
        ? `สถานะปัจจุบัน: เชื่อมต่อโปรเจกต์ "${existing.projectId}"`
        : 'สถานะปัจจุบัน: ยังไม่ได้ตั้งค่า Firebase';
      $('firebaseConfigModal').classList.remove('hidden');
    }

    $('btnOpenFirebaseModal').addEventListener('click', openFirebaseConfigModal);
    $('btnCloseFirebaseModal').addEventListener('click', () =>
      $('firebaseConfigModal').classList.add('hidden')
    );
    $('btnCancelFirebaseModal').addEventListener('click', () =>
      $('firebaseConfigModal').classList.add('hidden')
    );
    $('firebaseConfigModal').addEventListener('click', (e) => {
      if (e.target === $('firebaseConfigModal')) $('firebaseConfigModal').classList.add('hidden');
    });

    $('btnSaveFirebaseConfig').addEventListener('click', () => {
      try {
        const parsed = parseFirebaseConfigInput($('firebaseConfigTextarea').value);
        const saved = BingoOnline.saveFirebaseConfig(parsed);
        $('firebaseConfigStatus').textContent = `✅ บันทึกโปรเจกต์ "${saved.projectId}" เรียบร้อยแล้ว`;
        $('firebaseConfigStatus').style.color = 'var(--success, #059669)';
        renderOnlineHostUI();
        setTimeout(() => $('firebaseConfigModal').classList.add('hidden'), 600);
      } catch (err) {
        $('firebaseConfigStatus').textContent = '❌ ' + err.message;
        $('firebaseConfigStatus').style.color = 'var(--danger, #dc2626)';
      }
    });

    $('btnClearFirebaseConfig').addEventListener('click', () => {
      BingoOnline.clearFirebaseConfig();
      $('firebaseConfigTextarea').value = '';
      $('firebaseConfigStatus').textContent = 'ล้างค่าที่บันทึกไว้ในเบราว์เซอร์แล้ว';
      renderOnlineHostUI();
    });

    renderOnlineHostUI();
  }

  function init() {
    const loaded = loadFromStorage();
    if (!loaded) {
      $('wordInput').value = PRESET_WORDS_50.join('\n');
    }
    syncControlsFromState();
    bindEvents();
    updateAdvisor();

    const savedDeck = loadDeckFromStorage();
    if (savedDeck) {
      applyLoadedDeck(savedDeck, '(กู้คืนอัตโนมัติจากเบราว์เซอร์)');
    } else {
      generateCurrentDeck(false);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
