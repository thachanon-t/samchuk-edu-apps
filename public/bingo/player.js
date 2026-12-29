(function () {
  'use strict';

  const MARKS_STORAGE_PREFIX = 'research_bingo_player_marks_v1_';
  const PLAYER_NAME_KEY = 'research_bingo_last_player_name_v1';

  const $ = (id) => document.getElementById(id);

  const pState = {
    mode: 'online', // 'online' | 'offline'
    roomCode: '',
    playerName: '',
    sessionId: '',
    cardId: 1,
    roundVersion: 1,
    strictDaub: true,
    title: 'BINGO!',
    headerTag: '#Technology',
    freeText: 'FREE ★',

    deck: null,
    card: null,
    calledIds: [],
    calledSet: new Set(),
    markedWordIds: new Set(), // Player's manually daubed wordIds
    claimedRoundVersion: 0,
    unsubRoom: null,
    wakeLock: null,

    offlinePayload: null,
  };

  let toastTimer = null;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg, durationMs = 2200) {
    const el = $('playerToast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), durationMs);
  }

  function vibrate(pattern) {
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch (_) {}
  }

  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator && !pState.wakeLock) {
        pState.wakeLock = await navigator.wakeLock.request('screen');
        pState.wakeLock.addEventListener('release', () => {
          pState.wakeLock = null;
        });
      }
    } catch (_) {}
  }

  function getMarksKey() {
    const scope =
      pState.mode === 'online'
        ? `room_${pState.roomCode}_r${pState.roundVersion}_c${pState.cardId}`
        : `offline_${pState.deck ? pState.deck.seed : 0}_c${pState.cardId}`;
    return `${MARKS_STORAGE_PREFIX}${scope}`;
  }

  function saveMarks() {
    try {
      localStorage.setItem(getMarksKey(), JSON.stringify(Array.from(pState.markedWordIds)));
    } catch (_) {}
  }

  function loadMarks() {
    try {
      const raw = localStorage.getItem(getMarksKey());
      if (!raw) return new Set();
      const arr = JSON.parse(raw);
      return new Set(Array.isArray(arr) ? arr.map(Number) : []);
    } catch (_) {
      return new Set();
    }
  }

  function rebuildDeterministicCard(deckConfig, cardId) {
    const deck = BingoEngine.generateDeck({
      words: deckConfig.words,
      size: deckConfig.size,
      hasFreeCenter: deckConfig.hasFreeCenter,
      numCards: deckConfig.numCards,
      useBalancedFrequency: deckConfig.useBalancedFrequency !== false,
      useStratification: Boolean(deckConfig.useStratification),
      maxLineOverlap: deckConfig.maxLineOverlap,
      maxCardOverlapPct: deckConfig.maxCardOverlapPct,
      seed: deckConfig.seed,
    });
    if (!deck.ok) {
      throw new Error(deck.error || 'ไม่สามารถสร้างการ์ดจากรหัสชุดได้');
    }
    const card = deck.cards.find((c) => c.id === cardId) || deck.cards[0];
    return { deck, card };
  }

  function showScreen(name) {
    $('joinScreen').classList.toggle('active', name === 'join');
    $('gameScreen').classList.toggle('active', name === 'game');
  }

  function setJoinError(msg) {
    const el = $('joinError');
    if (!msg) {
      el.textContent = '';
      el.classList.add('hidden');
    } else {
      el.textContent = msg;
      el.classList.remove('hidden');
    }
  }

  function renderBoard() {
    if (!pState.deck || !pState.card) return;

    const geom = pState.deck.geom;
    const card = pState.card;

    // Evaluate based on player's active daubed marks
    const daubEval = BingoEngine.evaluateCardBingo(card, geom, pState.markedWordIds);
    // In online mode, official verification also checks against host's calledSet
    const officialEval =
      pState.mode === 'online'
        ? BingoEngine.evaluateCardBingo(card, geom, pState.calledSet)
        : daubEval;

    const canClaimBingo = daubEval.isBingo && (pState.mode === 'offline' || officialEval.isBingo);

    $('boardTitle').textContent = pState.title || 'BINGO!';
    $('boardTag').textContent = pState.headerTag || '';
    $('gameCardBadge').textContent = `ใบ #${String(card.id).padStart(2, '0')}`;
    $('gamePlayerName').textContent = pState.playerName;

    const gridEl = $('playerGrid');
    gridEl.style.gridTemplateColumns = `repeat(${geom.size}, 1fr)`;
    gridEl.style.gridTemplateRows = `repeat(${geom.size}, 1fr)`;

    gridEl.innerHTML = card.cells
      .map((wid, idx) => {
        const isFree = wid === -1;
        const text = isFree ? pState.freeText || 'FREE ★' : pState.deck.words[wid];
        const isMarked = isFree || pState.markedWordIds.has(wid);
        const isWinCell = daubEval.winningCells.has(idx);
        const lenCls = text.length > 14 ? ' cell-long' : text.length > 9 ? ' cell-med' : '';
        const stateCls = isFree
          ? ' free marked'
          : isWinCell
          ? ' marked winning'
          : isMarked
          ? ' marked'
          : '';
        return `<button type="button" class="p-cell${lenCls}${stateCls}" data-cell-idx="${idx}" data-word-id="${wid}">${escapeHtml(
          text
        )}</button>`;
      })
      .join('');

    // Progress text
    $('daubProgressText').textContent = `ติ๊กแล้ว ${daubEval.markedCount} / ${geom.totalCells} ช่อง`;
    $('strictModeHint').textContent =
      pState.mode === 'online'
        ? pState.strictDaub
          ? '🔒 ติ๊กได้เฉพาะคำที่ขานแล้ว'
          : '✏️ แตะติ๊กได้อิสระ'
        : '📴 โหมดออฟไลน์';

    // Near-miss / Bingo status strip
    const strip = $('statusStrip');
    if (canClaimBingo) {
      strip.className = 'status-strip bingo';
      strip.textContent = `🎉 ครบ ${daubEval.bingoLines} แถวแล้ว! กดปุ่ม "กดบิงโก!" ด้านล่างเลย`;
    } else if (daubEval.isNearMiss) {
      strip.className = 'status-strip nearmiss';
      strip.textContent = `🔥 ลุ้นแล้ว! รออีกแค่ 1 ช่องจะบิงโก (${daubEval.nearMissLines} ทาง)`;
    } else {
      strip.className = 'status-strip hidden';
      strip.textContent = '';
    }

    // BINGO! button state
    const btn = $('btnClaimBingo');
    const alreadyClaimed =
      pState.mode === 'online' && pState.claimedRoundVersion === pState.roundVersion;

    if (alreadyClaimed) {
      btn.disabled = false;
      btn.className = 'p-btn-bingo claimed';
      btn.textContent = '✅ ส่งบิงโกแล้ว — แตะเพื่อดูบัตรยืนยัน';
    } else if (canClaimBingo) {
      btn.disabled = false;
      btn.className = 'p-btn-bingo ready';
      btn.textContent = '🎉 กดบิงโก! (BINGO!)';
    } else {
      btn.disabled = true;
      btn.className = 'p-btn-bingo';
      btn.textContent = '🎉 กดบิงโก! (เมื่อครบ 1 แถว)';
    }
  }

  function renderOnlineTicker(roomData, animateNewWord) {
    const calledIds = Array.isArray(roomData.calledIds) ? roomData.calledIds : [];
    const totalWords = pState.deck ? pState.deck.words.length : 0;

    $('liveRoomText').textContent = `ห้อง ${pState.roomCode}`;
    $('historyCountLabel').textContent = String(calledIds.length);
    $('modalHistoryCount').textContent = String(calledIds.length);

    if (calledIds.length === 0) {
      $('liveRoundText').textContent = `รอพิธีกรเริ่มขานคำ (ทั้งหมด ${totalWords} คำ)`;
      $('liveCurrentWord').textContent = 'เตรียมพร้อม!';
      $('modalHistoryList').innerHTML = '<p class="p-hint">ยังไม่มีคำที่ถูกขาน</p>';
      return;
    }

    const latestId =
      typeof roomData.currentWordId === 'number'
        ? roomData.currentWordId
        : calledIds[calledIds.length - 1];
    const latestWord = pState.deck.words[latestId] || '-';

    $('liveRoundText').textContent = `คำที่ ${calledIds.length} / ${totalWords}`;
    const wordEl = $('liveCurrentWord');
    wordEl.textContent = latestWord;
    if (animateNewWord) {
      wordEl.classList.remove('pop');
      void wordEl.offsetWidth;
      wordEl.classList.add('pop');
      vibrate(25);
    }

    // History modal (newest first)
    const chips = [];
    for (let i = calledIds.length - 1; i >= 0; i--) {
      const wid = calledIds[i];
      const latestCls = i === calledIds.length - 1 ? ' latest' : '';
      chips.push(
        `<span class="p-history-chip${latestCls}">${i + 1}. ${escapeHtml(
          pState.deck.words[wid] || ''
        )}</span>`
      );
    }
    $('modalHistoryList').innerHTML = chips.join('');
  }

  function handleCellClick(e) {
    const btn = e.target.closest('.p-cell');
    if (!btn) return;
    const wid = Number(btn.getAttribute('data-word-id'));
    if (wid === -1) return; // FREE cell always marked

    if (pState.markedWordIds.has(wid)) {
      pState.markedWordIds.delete(wid);
      vibrate(10);
      saveMarks();
      renderBoard();
      return;
    }

    // Active Daubing validation in Online Strict Mode
    if (pState.mode === 'online' && pState.strictDaub && !pState.calledSet.has(wid)) {
      btn.classList.remove('shake');
      void btn.offsetWidth;
      btn.classList.add('shake');
      vibrate([30, 30, 30]);
      showToast('คำนี้พิธีกรยังไม่ได้ขานครับ');
      return;
    }

    pState.markedWordIds.add(wid);
    vibrate(20);
    saveMarks();
    renderBoard();
  }

  async function handleClaimBingo() {
    if (!pState.deck || !pState.card) return;

    const daubEval = BingoEngine.evaluateCardBingo(
      pState.card,
      pState.deck.geom,
      pState.markedWordIds
    );

    if (pState.mode === 'offline') {
      if (!daubEval.isBingo) return;
      vibrate([60, 40, 120]);
      showBingoModal({
        lines: daubEval.bingoLines,
        statusText: 'โหมดออฟไลน์ — ชูหน้าจอให้พิธีกรตรวจ',
      });
      return;
    }

    // Online mode: if already claimed this round, just re-open ticket modal
    if (pState.claimedRoundVersion === pState.roundVersion) {
      showBingoModal({
        lines: daubEval.bingoLines,
        statusText: 'ส่งถึงหน้าจอพิธีกรแล้ว ✓',
      });
      return;
    }

    const officialEval = BingoEngine.evaluateCardBingo(
      pState.card,
      pState.deck.geom,
      pState.calledSet
    );
    if (!officialEval.isBingo) {
      showToast('ยังไม่มีแถวที่ครบตามคำที่ขานจริงครับ');
      return;
    }

    const btn = $('btnClaimBingo');
    btn.disabled = true;
    btn.textContent = 'กำลังส่งคำร้องบิงโก...';

    try {
      await BingoOnline.submitBingoClaim(pState.roomCode, {
        playerName: pState.playerName,
        cardId: pState.card.id,
        sessionId: pState.sessionId,
        bingoLines: officialEval.bingoLines,
        calledCountAtClaim: pState.calledIds.length,
        roundVersion: pState.roundVersion,
        verified: true,
      });

      pState.claimedRoundVersion = pState.roundVersion;
      vibrate([60, 40, 120, 40, 150]);
      renderBoard();
      showBingoModal({
        lines: officialEval.bingoLines,
        statusText: 'ยืนยันคณิตศาสตร์แล้ว & ส่งถึงพิธีกร ✓',
      });
    } catch (err) {
      showToast('ส่งคำร้องไม่สำเร็จ: ' + err.message, 3500);
      renderBoard();
    }
  }

  function showBingoModal({ lines, statusText }) {
    $('ticketName').textContent = pState.playerName;
    $('ticketCardId').textContent = `#${String(pState.card.id).padStart(2, '0')}`;
    $('ticketLines').textContent = `${lines} แถว`;
    $('ticketStatus').textContent = statusText;
    $('bingoModal').classList.remove('hidden');
  }

  function enterOnlineGame(joinRes) {
    const roomData = joinRes.roomData;
    pState.mode = 'online';
    pState.roomCode = joinRes.roomCode;
    pState.playerName = joinRes.playerName;
    pState.sessionId = joinRes.sessionId;
    pState.cardId = joinRes.cardId;
    pState.roundVersion = Number(roomData.roundVersion || 1);
    pState.strictDaub = roomData.strictDaub !== false;
    pState.title = roomData.title || 'BINGO!';
    pState.headerTag = roomData.headerTag || '#Technology';
    pState.freeText = (roomData.deckConfig && roomData.deckConfig.freeText) || 'FREE ★';

    const { deck, card } = rebuildDeterministicCard(roomData.deckConfig, joinRes.cardId);
    pState.deck = deck;
    pState.card = card;
    pState.calledIds = Array.isArray(roomData.calledIds) ? roomData.calledIds : [];
    pState.calledSet = new Set(pState.calledIds);
    pState.markedWordIds = loadMarks();

    $('liveWordBanner').classList.remove('hidden');
    $('offlineGameBanner').classList.add('hidden');
    $('btnShowHistory').classList.remove('hidden');
    $('connStatusPill').className = 'conn-dot online';
    $('connStatusPill').textContent = '● ออนไลน์';

    renderOnlineTicker(roomData, false);
    renderBoard();
    showScreen('game');
    requestWakeLock();

    if (joinRes.restored) {
      showToast(`กู้คืนการ์ดใบเดิม #${String(card.id).padStart(2, '0')} สำเร็จ`);
    }

    // Subscribe to real-time room updates
    if (pState.unsubRoom) pState.unsubRoom();
    pState.unsubRoom = BingoOnline.subscribeRoom(
      pState.roomCode,
      (updated) => {
        if (!updated) {
          $('connStatusPill').className = 'conn-dot error';
          $('connStatusPill').textContent = '● ห้องปิดแล้ว';
          showToast('ห้องนี้ถูกปิดโดยพิธีกรแล้ว', 3500);
          return;
        }
        if (updated.status === 'closed') {
          $('connStatusPill').className = 'conn-dot error';
          $('connStatusPill').textContent = '● จบเกมแล้ว';
        } else {
          $('connStatusPill').className = 'conn-dot online';
          $('connStatusPill').textContent = '● ออนไลน์';
        }

        const prevLen = pState.calledIds.length;
        const newRoundVer = Number(updated.roundVersion || 1);
        pState.strictDaub = updated.strictDaub !== false;
        pState.calledIds = Array.isArray(updated.calledIds) ? updated.calledIds : [];
        pState.calledSet = new Set(pState.calledIds);

        // If host reset game for a new round
        if (newRoundVer !== pState.roundVersion) {
          pState.roundVersion = newRoundVer;
          pState.markedWordIds = new Set();
          pState.claimedRoundVersion = 0;
          saveMarks();
          showToast('🔄 พิธีกรเริ่มเกมรอบใหม่แล้ว! ล้างรอยติ๊กให้เรียบร้อย', 3000);
        }

        const hasNewWord = pState.calledIds.length > prevLen;
        renderOnlineTicker(updated, hasNewWord);
        renderBoard();
      },
      () => {
        $('connStatusPill').className = 'conn-dot error';
        $('connStatusPill').textContent = '● กำลังต่อใหม่...';
      }
    );
  }

  function enterOfflineGame(payload, playerName, cardId) {
    pState.mode = 'offline';
    pState.playerName = playerName || 'ผู้เล่น';
    pState.cardId = cardId;
    pState.title = payload.title || 'BINGO!';
    pState.headerTag = payload.headerTag || '#Technology';
    pState.freeText = (payload.deckConfig && payload.deckConfig.freeText) || 'FREE ★';

    const { deck, card } = rebuildDeterministicCard(payload.deckConfig, cardId);
    pState.deck = deck;
    pState.card = card;
    pState.calledIds = [];
    pState.calledSet = new Set();
    pState.markedWordIds = loadMarks();

    $('liveWordBanner').classList.add('hidden');
    $('offlineGameBanner').classList.remove('hidden');
    $('btnShowHistory').classList.add('hidden');
    $('connStatusPill').className = 'conn-dot offline';
    $('connStatusPill').textContent = '● ออฟไลน์';

    renderBoard();
    showScreen('game');
    requestWakeLock();
  }

  async function init() {
    // Restore last player name
    try {
      const savedName = localStorage.getItem(PLAYER_NAME_KEY);
      if (savedName) $('inputPlayerName').value = savedName;
    } catch (_) {}

    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash || '';

    // Check Offline Fallback Mode (#offline=...)
    if (hash.startsWith('#offline=')) {
      const encoded = hash.slice('#offline='.length);
      try {
        const payload = await BingoOnline.decodeOfflinePayload(encoded);
        pState.mode = 'offline';
        pState.offlinePayload = payload;

        $('modeBadge').className = 'mode-pill offline';
        $('modeBadge').textContent = '📴 โหมดออฟไลน์ (ไม่ต้องใช้เซิร์ฟเวอร์)';
        $('joinSubtitle').textContent = 'เลือกหมายเลขใบบิงโกแล้วเริ่มเล่นตามเสียงพิธีกรได้เลย';
        $('roomCodeField').classList.add('hidden');
        $('inputRoomCode').required = false;
        $('offlineCardField').classList.remove('hidden');
        $('offlineModeNote').classList.remove('hidden');

        const minId = Math.max(1, payload.onlineStartCardId || 1);
        const maxId = payload.deckConfig.numCards;
        $('offlineCardRange').textContent = `${minId}–${maxId}`;
        $('inputOfflineCardId').min = minId;
        $('inputOfflineCardId').max = maxId;

        const urlCard = Number(params.get('card'));
        const defaultCard =
          urlCard >= 1 && urlCard <= maxId
            ? urlCard
            : Math.floor(minId + Math.random() * Math.max(1, maxId - minId + 1));
        $('inputOfflineCardId').value = defaultCard;
      } catch (err) {
        setJoinError('ไม่สามารถอ่านข้อมูลการ์ดออฟไลน์ได้: ' + err.message);
      }
    } else {
      // Online Room Mode
      const roomParam = (params.get('room') || '').trim().toUpperCase();
      if (roomParam) {
        $('inputRoomCode').value = roomParam;
      }
      if (!BingoOnline.isFirebaseConfigured()) {
        setJoinError(
          'ยังไม่ได้ตั้งค่า Firebase ในไฟล์ firebase-config.js (หากไม่มีเน็ต ให้สแกน QR โหมดออฟไลน์จากพิธีกรแทน)'
        );
      }
    }

    // Bind events
    $('btnRandomOfflineCard').addEventListener('click', () => {
      const min = Number($('inputOfflineCardId').min) || 1;
      const max = Number($('inputOfflineCardId').max) || 25;
      $('inputOfflineCardId').value = Math.floor(min + Math.random() * (max - min + 1));
    });

    $('joinForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      setJoinError('');

      const playerName = $('inputPlayerName').value.trim() || 'ผู้เล่น';
      try {
        localStorage.setItem(PLAYER_NAME_KEY, playerName);
      } catch (_) {}

      if (pState.mode === 'offline') {
        if (!pState.offlinePayload) {
          setJoinError('ไม่พบข้อมูลชุดการ์ดออฟไลน์');
          return;
        }
        const maxId = pState.offlinePayload.deckConfig.numCards;
        const cardId = Math.max(1, Math.min(maxId, Number($('inputOfflineCardId').value) || 1));
        try {
          enterOfflineGame(pState.offlinePayload, playerName, cardId);
        } catch (err) {
          setJoinError(err.message);
        }
        return;
      }

      // Online join
      const roomCode = $('inputRoomCode').value.trim().toUpperCase();
      const btn = $('btnJoinGame');
      btn.disabled = true;
      btn.textContent = 'กำลังเข้าห้อง...';

      try {
        const joinRes = await BingoOnline.joinRoomAndClaimCard(roomCode, playerName);
        enterOnlineGame(joinRes);
      } catch (err) {
        setJoinError(err.message || 'ไม่สามารถเข้าห้องได้ กรุณาลองใหม่');
      } finally {
        btn.disabled = false;
        btn.textContent = 'เข้าร่วมเกม';
      }
    });

    $('playerGrid').addEventListener('click', handleCellClick);
    $('btnClaimBingo').addEventListener('click', handleClaimBingo);

    $('btnResetOfflineMarks').addEventListener('click', () => {
      pState.markedWordIds = new Set();
      saveMarks();
      renderBoard();
      showToast('ล้างรอยติ๊กทั้งหมดแล้ว');
    });

    $('btnShowHistory').addEventListener('click', () => {
      $('historyModal').classList.remove('hidden');
    });
    $('btnCloseHistory').addEventListener('click', () => {
      $('historyModal').classList.add('hidden');
    });
    $('historyModal').addEventListener('click', (e) => {
      if (e.target === $('historyModal')) $('historyModal').classList.add('hidden');
    });

    $('btnCloseBingoModal').addEventListener('click', () => {
      $('bingoModal').classList.add('hidden');
    });
    $('bingoModal').addEventListener('click', (e) => {
      if (e.target === $('bingoModal')) $('bingoModal').classList.add('hidden');
    });

    $('btnLeaveGame').addEventListener('click', () => {
      if (pState.unsubRoom) {
        pState.unsubRoom();
        pState.unsubRoom = null;
      }
      showScreen('join');
    });

    // Re-acquire Wake Lock when returning to tab
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && $('gameScreen').classList.contains('active')) {
        requestWakeLock();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
