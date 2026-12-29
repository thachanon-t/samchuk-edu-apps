// Cloudflare Pages Function: /api/bingo
// Unified D1 Backend for Research-Backed Bingo Studio (Paper #1..32 + Online #33+ Atomic Allocation)

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

function parseRoomRow(row) {
  const meta = JSON.parse(row.config_json || "{}");
  const calledIds = JSON.parse(row.drawn_items || "[]");
  const words = JSON.parse(row.words_json || "[]");
  const deckConfig = Object.assign(
    {
      seed: row.seed,
      size: 5,
      hasFreeCenter: false,
      freeText: "FREE ★",
      numCards: row.total_cards,
      words
    },
    meta.deckConfig || {},
    { words }
  );
  const onlineStartCardId = Number(meta.onlineStartCardId || row.paper_count + 1);
  return {
    roomCode: row.room_code,
    hostToken: meta.hostToken || "",
    status: row.status === "closed" ? "closed" : "active",
    roundVersion: Number(meta.roundVersion || 1),
    title: row.title || "BINGO!",
    headerTag: meta.headerTag || "#Technology",
    strictDaub: meta.strictDaub !== false,
    deckConfig,
    onlineStartCardId,
    nextCardId: Number(row.next_online_card),
    joinedCount: Math.max(0, Number(row.next_online_card) - onlineStartCardId),
    calledIds,
    currentWordId: typeof meta.currentWordId === "number" ? meta.currentWordId : (calledIds.length ? calledIds[calledIds.length - 1] : null),
    updatedAt: row.updated_at
  };
}

function parseClaimRow(r) {
  try {
    const parsed = JSON.parse(r.nickname);
    if (parsed && typeof parsed === "object" && parsed.playerName) {
      return Object.assign({ id: String(r.id), claimedAt: r.claimed_at }, parsed);
    }
  } catch (_e) {}
  return {
    id: String(r.id),
    playerName: r.nickname || "ผู้เล่น",
    cardId: Number(r.card_number),
    bingoLines: 1,
    calledCountAtClaim: 0,
    roundVersion: 1,
    verified: true,
    clientTimeMs: Date.parse(r.claimed_at) || Date.now(),
    claimedAt: r.claimed_at
  };
}

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env || !env.DB) return json({ ok: false, error: "D1 database is not bound" }, 500);

  const url = new URL(request.url);
  const roomCode = (url.searchParams.get("room") || "").trim().toUpperCase();
  if (!/^[A-Z0-9]{3,12}$/.test(roomCode)) {
    return json({ ok: false, error: "Invalid room code" }, 400);
  }

  const row = await env.DB.prepare("SELECT * FROM bingo_rooms WHERE room_code = ?").bind(roomCode).first();
  if (!row) return json({ ok: false, error: "Room not found" }, 404);

  const claimsRes = await env.DB.prepare(
    "SELECT id, card_number, nickname, claimed_at FROM bingo_claims WHERE room_code = ? ORDER BY id ASC LIMIT 60"
  ).bind(roomCode).all();

  const claimsList = (claimsRes.results || []).map(parseClaimRow);
  const etag = `W/"${row.updated_at}-${claimsList.length}-${row.next_online_card}"`;
  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, {
      status: 304,
      headers: { "etag": etag, "cache-control": "no-cache" }
    });
  }

  return new Response(
    JSON.stringify({ ok: true, room: parseRoomRow(row), claims: claimsList }),
    {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-cache",
        "etag": etag
      }
    }
  );
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env || !env.DB) return json({ ok: false, error: "D1 database is not bound" }, 500);

  let body;
  try {
    body = await request.json();
  } catch (_err) {
    return json({ ok: false, error: "Invalid JSON" }, 400);
  }

  const action = String(body.action || "");
  const roomCode = String(body.room_code || body.roomCode || "").trim().toUpperCase();
  if (!/^[A-Z0-9]{3,12}$/.test(roomCode)) {
    return json({ ok: false, error: "Invalid room_code (3-12 A-Z0-9)" }, 400);
  }

  if (action === "create") {
    const deckConfig = body.deckConfig || {};
    const words = Array.isArray(deckConfig.words) ? deckConfig.words.map(String) : [];
    const seed = Number(deckConfig.seed || 745481);
    const totalCards = Math.max(1, Math.min(500, Number(deckConfig.numCards || 100)));
    const startCardId = Math.max(1, Math.min(totalCards, Number(body.onlineStartCardId || 1)));
    const paperCount = Math.max(0, startCardId - 1);
    const title = String(body.title || "BINGO!").slice(0, 100);
    const calledIds = Array.isArray(body.calledIds) ? body.calledIds.map(Number) : [];

    if (!Number.isInteger(seed) || words.length < 9) {
      return json({ ok: false, error: "Valid seed and words required" }, 400);
    }

    const meta = {
      hostToken: String(body.hostToken || ""),
      headerTag: String(body.headerTag || "#Technology").slice(0, 60),
      strictDaub: body.strictDaub !== false,
      roundVersion: Number(body.roundVersion || 1),
      onlineStartCardId: startCardId,
      currentWordId: typeof body.currentWordId === "number" ? body.currentWordId : null,
      deckConfig: Object.assign({}, deckConfig, { words: undefined })
    };

    await env.DB.prepare("DELETE FROM bingo_claims WHERE room_code = ?").bind(roomCode).run();
    await env.DB.prepare(
      `INSERT INTO bingo_rooms (room_code, title, seed, paper_count, total_cards, next_online_card, words_json, config_json, drawn_items, status, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', datetime('now'))
       ON CONFLICT(room_code) DO UPDATE SET
         title = excluded.title,
         seed = excluded.seed,
         paper_count = excluded.paper_count,
         total_cards = excluded.total_cards,
         next_online_card = excluded.next_online_card,
         words_json = excluded.words_json,
         config_json = excluded.config_json,
         drawn_items = excluded.drawn_items,
         status = 'open',
         updated_at = datetime('now')`
    ).bind(
      roomCode, title, seed, paperCount, totalCards, startCardId,
      JSON.stringify(words), JSON.stringify(meta), JSON.stringify(calledIds)
    ).run();

    return json({ ok: true, roomCode, startCardId, roundVersion: meta.roundVersion }, 201);
  }

  if (action === "sync") {
    const row = await env.DB.prepare("SELECT config_json FROM bingo_rooms WHERE room_code = ?").bind(roomCode).first();
    if (!row) return json({ ok: false, error: "Room not found" }, 404);
    const meta = JSON.parse(row.config_json || "{}");
    const calledIds = Array.isArray(body.calledIds) ? body.calledIds.map(Number) : [];
    meta.currentWordId = typeof body.currentWordId === "number" ? body.currentWordId : null;
    await env.DB.prepare(
      "UPDATE bingo_rooms SET drawn_items = ?, config_json = ?, updated_at = datetime('now') WHERE room_code = ?"
    ).bind(JSON.stringify(calledIds), JSON.stringify(meta), roomCode).run();
    return json({ ok: true, count: calledIds.length });
  }

  if (action === "reset") {
    const row = await env.DB.prepare("SELECT config_json FROM bingo_rooms WHERE room_code = ?").bind(roomCode).first();
    if (!row) return json({ ok: false, error: "Room not found" }, 404);
    const meta = JSON.parse(row.config_json || "{}");
    meta.roundVersion = Number(body.roundVersion || (Number(meta.roundVersion || 1) + 1));
    meta.currentWordId = null;
    await env.DB.prepare("DELETE FROM bingo_claims WHERE room_code = ?").bind(roomCode).run();
    await env.DB.prepare(
      "UPDATE bingo_rooms SET drawn_items = '[]', config_json = ?, updated_at = datetime('now') WHERE room_code = ?"
    ).bind(JSON.stringify(meta), roomCode).run();
    return json({ ok: true, roundVersion: meta.roundVersion });
  }

  if (action === "patch") {
    const row = await env.DB.prepare("SELECT config_json FROM bingo_rooms WHERE room_code = ?").bind(roomCode).first();
    if (!row) return json({ ok: false, error: "Room not found" }, 404);
    const meta = JSON.parse(row.config_json || "{}");
    const patch = body.patch && typeof body.patch === "object" ? body.patch : {};
    Object.assign(meta, patch);
    await env.DB.prepare(
      "UPDATE bingo_rooms SET config_json = ?, updated_at = datetime('now') WHERE room_code = ?"
    ).bind(JSON.stringify(meta), roomCode).run();
    return json({ ok: true });
  }

  if (action === "close") {
    await env.DB.prepare(
      "UPDATE bingo_rooms SET status = 'closed', updated_at = datetime('now') WHERE room_code = ?"
    ).bind(roomCode).run();
    return json({ ok: true });
  }

  if (action === "join") {
    const row = await env.DB.prepare(
      `UPDATE bingo_rooms
       SET next_online_card = next_online_card + 1, updated_at = datetime('now')
       WHERE room_code = ? AND status = 'open' AND next_online_card <= total_cards
       RETURNING *, next_online_card - 1 AS assigned_card`
    ).bind(roomCode).first();

    if (!row) {
      const check = await env.DB.prepare("SELECT status, total_cards FROM bingo_rooms WHERE room_code = ?").bind(roomCode).first();
      if (!check) return json({ ok: false, error: `ไม่พบห้องรหัส "${roomCode}" กรุณาตรวจสอบกับพิธีกร` }, 404);
      if (check.status === "closed") return json({ ok: false, error: "ห้องนี้ปิดการเล่นไปแล้วครับ" }, 409);
      return json({ ok: false, error: `การ์ดในห้องครบจำนวนแล้ว (${check.total_cards} ใบ)` }, 409);
    }

    return json({
      ok: true,
      assignedCardId: Number(row.assigned_card),
      roomData: parseRoomRow(row)
    });
  }

  if (action === "claim") {
    const claim = body.claim && typeof body.claim === "object" ? body.claim : {};
    const cardId = Number(claim.cardId || body.card_number);
    if (!Number.isInteger(cardId) || cardId < 1 || cardId > 500) {
      return json({ ok: false, error: "Invalid cardId" }, 400);
    }
    const payload = {
      playerName: String(claim.playerName || "ผู้เล่น").slice(0, 40),
      cardId,
      sessionId: String(claim.sessionId || "").slice(0, 60),
      bingoLines: Number(claim.bingoLines || 1),
      calledCountAtClaim: Number(claim.calledCountAtClaim || 0),
      roundVersion: Number(claim.roundVersion || 1),
      verified: Boolean(claim.verified),
      clientTimeMs: Date.now()
    };
    const res = await env.DB.prepare(
      "INSERT INTO bingo_claims (room_code, card_number, nickname) VALUES (?, ?, ?)"
    ).bind(roomCode, cardId, JSON.stringify(payload)).run();
    return json({ ok: true, id: String(res.meta ? res.meta.last_row_id : Date.now()) }, 201);
  }

  return json({ ok: false, error: "Unknown action" }, 400);
}
