/**
 * Cloudflare D1 Adapter for Research-Backed Bingo Studio
 * Implements the exact window.BingoOnline contract (Zero changes to app.js / player.js / bingo-engine.js)
 * - Atomic card allocation (#33+) via SQLite UPDATE ... RETURNING on /api/bingo
 * - Zero Firebase setup needed (always ready!)
 * - Preserves Offline QR fallback encoding/decoding
 */
(function (global) {
  'use strict';

  const PLAYER_SESSION_PREFIX = 'bingo_player_session_d1_v1_';
  const POLL_MS = 2500;

  function getFirebaseConfig() { return { provider: 'cloudflare-d1' }; }
  function saveFirebaseConfig() { return { provider: 'cloudflare-d1' }; }
  function clearFirebaseConfig() {}
  function isFirebaseConfigured() { return true; }

  function generateRoomCode(length = 6) {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < length; i++) {
      out += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return out;
  }

  function generateToken() {
    return `tok_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }

  function extractDeckConfig(deck, options) {
    const opts = options || {};
    const meta = deck.meta || {};
    return {
      seed: Number(deck.seed) || 1,
      size: Number(deck.geom.size) || 5,
      hasFreeCenter: deck.geom.freeIdx >= 0,
      freeText: opts.freeText || 'FREE ★',
      numCards: Number(deck.cards.length) || 25,
      words: deck.words.slice(),
      useBalancedFrequency: meta.useBalancedFrequency !== false,
      useStratification: Boolean(meta.useStratification),
      maxLineOverlap:
        typeof meta.targetMaxLineOverlap === 'number'
          ? meta.targetMaxLineOverlap
          : deck.geom.size === 5 ? 3 : deck.geom.size === 4 ? 2 : 1,
      maxCardOverlapPct:
        typeof meta.targetMaxCardOverlapPct === 'number' ? meta.targetMaxCardOverlapPct : 75,
    };
  }

  function buildPlayUrl(params) {
    const url = new URL('play.html', global.location.href);
    if (params && params.room) url.searchParams.set('room', String(params.room).toUpperCase());
    if (params && params.cardId) url.searchParams.set('card', String(params.cardId));
    if (params && params.offlineHash) url.hash = `offline=${params.offlineHash}`;
    return url.toString();
  }

  async function apiPost(payload) {
    const resp = await fetch('/api/bingo', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await resp.json().catch(() => ({ ok: false, error: 'Invalid server response' }));
    if (!resp.ok || !data.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }
    return data;
  }

  async function apiGetRoom(roomCode) {
    const resp = await fetch(`/api/bingo?room=${encodeURIComponent(roomCode)}`, { cache: 'no-store' });
    const data = await resp.json().catch(() => ({ ok: false, error: 'Invalid server response' }));
    if (!resp.ok || !data.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }
    return data;
  }

  async function createRoom(deck, options) {
    const opts = options || {};
    const deckConfig = extractDeckConfig(deck, opts);
    const startCardId = Math.max(1, Math.min(deckConfig.numCards, Number(opts.onlineStartCardId) || 1));
    const hostToken = generateToken();
    const roomCode = generateRoomCode(6);

    await apiPost({
      action: 'create',
      roomCode,
      hostToken,
      title: opts.title || 'BINGO!',
      headerTag: opts.headerTag || '#Technology',
      strictDaub: opts.strictDaub !== false,
      onlineStartCardId: startCardId,
      calledIds: Array.isArray(opts.calledIds) ? opts.calledIds : [],
      currentWordId: typeof opts.currentWordId === 'number' ? opts.currentWordId : null,
      roundVersion: 1,
      deckConfig,
    });

    return { roomCode, hostToken, startCardId, roundVersion: 1 };
  }

  async function syncCalledWords(roomCode, calledIds, currentWordId) {
    await apiPost({
      action: 'sync',
      roomCode,
      calledIds: Array.isArray(calledIds) ? calledIds : [],
      currentWordId: typeof currentWordId === 'number' ? currentWordId : null,
    });
  }

  async function resetRoomCalls(roomCode, nextRoundVersion) {
    await apiPost({ action: 'reset', roomCode, roundVersion: nextRoundVersion });
  }

  async function updateRoomSettings(roomCode, patch) {
    await apiPost({ action: 'patch', roomCode, patch: patch || {} });
  }

  async function closeRoom(roomCode) {
    await apiPost({ action: 'close', roomCode });
  }

  function subscribeRoom(roomCode, onUpdate, onError) {
    let stopped = false;
    let lastJson = '';
    async function tick() {
      if (stopped) return;
      try {
        const data = await apiGetRoom(roomCode);
        const sig = JSON.stringify(data.room);
        if (sig !== lastJson) {
          lastJson = sig;
          onUpdate(data.room);
        }
      } catch (err) {
        if (onError) onError(err);
      }
    }
    tick();
    const timer = setInterval(tick, POLL_MS);
    return function unsubscribe() {
      stopped = true;
      clearInterval(timer);
    };
  }

  function subscribeClaims(roomCode, onUpdate, onError) {
    let stopped = false;
    let lastJson = '';
    async function tick() {
      if (stopped) return;
      try {
        const data = await apiGetRoom(roomCode);
        const list = data.claims || [];
        const sig = JSON.stringify(list);
        if (sig !== lastJson) {
          lastJson = sig;
          onUpdate(list);
        }
      } catch (err) {
        if (onError) onError(err);
      }
    }
    tick();
    const timer = setInterval(tick, POLL_MS);
    return function unsubscribe() {
      stopped = true;
      clearInterval(timer);
    };
  }

  function getSavedPlayerSession(roomCode) {
    try {
      const raw = localStorage.getItem(`${PLAYER_SESSION_PREFIX}${roomCode}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.cardId && parsed.sessionId) return parsed;
    } catch (_) {}
    return null;
  }

  function savePlayerSession(roomCode, session) {
    try {
      localStorage.setItem(`${PLAYER_SESSION_PREFIX}${roomCode}`, JSON.stringify(session));
    } catch (_) {}
  }

  async function joinRoomAndClaimCard(roomCode, playerName) {
    const cleanCode = String(roomCode || '').trim().toUpperCase();
    const cleanName = String(playerName || '').trim() || 'ผู้เล่น';
    if (cleanCode.length < 3) throw new Error('กรุณากรอกรหัสห้องให้ถูกต้อง');

    const existing = getSavedPlayerSession(cleanCode);
    if (existing) {
      const data = await apiGetRoom(cleanCode);
      const roomData = data.room;
      if (roomData.status === 'closed') throw new Error('ห้องนี้ปิดการเล่นไปแล้วครับ');
      const maxCards = roomData.deckConfig && roomData.deckConfig.numCards ? roomData.deckConfig.numCards : 25;
      if (existing.cardId >= 1 && existing.cardId <= maxCards) {
        existing.playerName = cleanName;
        savePlayerSession(cleanCode, existing);
        return {
          roomCode: cleanCode,
          roomData,
          cardId: existing.cardId,
          sessionId: existing.sessionId,
          playerName: cleanName,
          restored: true,
        };
      }
    }

    const joined = await apiPost({ action: 'join', roomCode: cleanCode });
    const sessionId = generateToken();
    savePlayerSession(cleanCode, {
      sessionId,
      cardId: joined.assignedCardId,
      playerName: cleanName,
      joinedAt: Date.now(),
    });

    return {
      roomCode: cleanCode,
      roomData: joined.roomData,
      cardId: joined.assignedCardId,
      sessionId,
      playerName: cleanName,
      restored: false,
    };
  }

  async function submitBingoClaim(roomCode, claim) {
    const res = await apiPost({ action: 'claim', roomCode, claim });
    return res.id;
  }

  /* ---------------- Offline QR Fallback (preserved) ---------------- */
  function uint8ToBase64Url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function base64UrlToUint8(str) {
    const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  async function encodeOfflinePayload(deck, options) {
    const cfg = extractDeckConfig(deck, options);
    const compact = {
      t: (options && options.title) || 'BINGO!',
      tag: (options && options.headerTag) || '#Technology',
      sc: Math.max(1, Number((options && options.onlineStartCardId) || 1)),
      s: cfg.seed, g: cfg.size, f: cfg.hasFreeCenter ? 1 : 0, ft: cfg.freeText,
      n: cfg.numCards, w: cfg.words, b: cfg.useBalancedFrequency ? 1 : 0,
      st: cfg.useStratification ? 1 : 0, ml: cfg.maxLineOverlap, mc: cfg.maxCardOverlapPct,
    };
    return 'u.' + uint8ToBase64Url(new TextEncoder().encode(JSON.stringify(compact)));
  }
  async function decodeOfflinePayload(encoded) {
    const raw = encoded.startsWith('u.') ? encoded.slice(2) : encoded;
    const compact = JSON.parse(new TextDecoder().decode(base64UrlToUint8(raw)));
    return {
      title: compact.t || 'BINGO!',
      headerTag: compact.tag || '#Technology',
      onlineStartCardId: Number(compact.sc) || 1,
      deckConfig: {
        seed: Number(compact.s), size: Number(compact.g) || 5,
        hasFreeCenter: Boolean(compact.f), freeText: compact.ft || 'FREE ★',
        numCards: Number(compact.n) || 25, words: Array.isArray(compact.w) ? compact.w : [],
        useBalancedFrequency: compact.b !== 0, useStratification: Boolean(compact.st),
        maxLineOverlap: typeof compact.ml === 'number' ? compact.ml : 3,
        maxCardOverlapPct: typeof compact.mc === 'number' ? compact.mc : 75,
      },
    };
  }

  global.BingoOnline = {
    getFirebaseConfig, saveFirebaseConfig, clearFirebaseConfig, isFirebaseConfigured,
    generateRoomCode, extractDeckConfig, buildPlayUrl,
    createRoom, syncCalledWords, resetRoomCalls, updateRoomSettings, closeRoom,
    subscribeRoom, subscribeClaims, joinRoomAndClaimCard, submitBingoClaim,
    encodeOfflinePayload, decodeOfflinePayload,
  };
})(window);
