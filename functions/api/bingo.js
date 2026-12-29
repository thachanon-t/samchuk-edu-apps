// Cloudflare Pages Function: /api/bingo
// Hybrid Paper + Online Bingo with Atomic Card Allocation (Zero collision with printed cards #1..paper_count)

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env || !env.DB) return json({ ok: false, error: "D1 database is not bound" }, 500);

  const url = new URL(request.url);
  const roomCode = (url.searchParams.get("room") || "").trim().toUpperCase();
  if (!/^[A-Z0-9]{3,12}$/.test(roomCode)) {
    return json({ ok: false, error: "Invalid room code" }, 400);
  }

  const room = await env.DB.prepare("SELECT * FROM bingo_rooms WHERE room_code = ?").bind(roomCode).first();
  if (!room) return json({ ok: false, error: "Room not found" }, 404);

  const claimsRes = await env.DB.prepare(
    "SELECT id, card_number, nickname, claimed_at FROM bingo_claims WHERE room_code = ? ORDER BY id DESC LIMIT 30"
  ).bind(roomCode).all();

  return json({
    ok: true,
    room: {
      room_code: room.room_code,
      title: room.title,
      seed: room.seed,
      paper_count: room.paper_count,
      total_cards: room.total_cards,
      next_online_card: room.next_online_card,
      online_issued: Math.max(0, room.next_online_card - (room.paper_count + 1)),
      words: JSON.parse(room.words_json),
      config: JSON.parse(room.config_json),
      drawn_items: JSON.parse(room.drawn_items),
      status: room.status,
      updated_at: room.updated_at
    },
    claims: claimsRes.results || []
  });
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
  const roomCode = String(body.room_code || "").trim().toUpperCase();
  if (!/^[A-Z0-9]{3,12}$/.test(roomCode)) {
    return json({ ok: false, error: "Invalid room_code (3-12 A-Z0-9)" }, 400);
  }

  if (action === "create") {
    const title = String(body.title || "Open House Hybrid Bingo").slice(0, 100);
    const seed = Number(body.seed || 745481);
    const paperCount = Math.max(0, Math.min(300, Number(body.paper_count ?? 32)));
    const totalCards = Math.max(paperCount + 1, Math.min(500, Number(body.total_cards ?? 100)));
    const words = Array.isArray(body.words) ? body.words.map(String) : [];
    const config = body.config && typeof body.config === "object" ? body.config : { size: 5, hasFreeCenter: true };

    if (!Number.isInteger(seed) || words.length < 24) {
      return json({ ok: false, error: "Valid integer seed and >= 24 words required" }, 400);
    }

    await env.DB.prepare("DELETE FROM bingo_claims WHERE room_code = ?").bind(roomCode).run();
    await env.DB.prepare(
      `INSERT INTO bingo_rooms (room_code, title, seed, paper_count, total_cards, next_online_card, words_json, config_json, drawn_items, status, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, '[]', 'open', datetime('now'))
       ON CONFLICT(room_code) DO UPDATE SET
         title = excluded.title,
         seed = excluded.seed,
         paper_count = excluded.paper_count,
         total_cards = excluded.total_cards,
         next_online_card = excluded.next_online_card,
         words_json = excluded.words_json,
         config_json = excluded.config_json,
         drawn_items = '[]',
         status = 'open',
         updated_at = datetime('now')`
    ).bind(
      roomCode, title, seed, paperCount, totalCards, paperCount + 1,
      JSON.stringify(words), JSON.stringify(config)
    ).run();

    return json({ ok: true, room_code: roomCode, online_start: paperCount + 1, total_cards: totalCards }, 201);
  }

  if (action === "join") {
    // Atomic increment prevents any two players from ever receiving the same card number
    const row = await env.DB.prepare(
      `UPDATE bingo_rooms
       SET next_online_card = next_online_card + 1, updated_at = datetime('now')
       WHERE room_code = ? AND status = 'open' AND next_online_card <= total_cards
       RETURNING next_online_card - 1 AS card_number, seed, paper_count, total_cards, words_json, config_json, drawn_items`
    ).bind(roomCode).first();

    if (!row) {
      return json({ ok: false, error: "ห้องปิดแล้วหรือการ์ดออนไลน์เต็มโควตาแล้ว" }, 409);
    }
    return json({
      ok: true,
      card_number: row.card_number,
      seed: row.seed,
      paper_count: row.paper_count,
      total_cards: row.total_cards,
      words: JSON.parse(row.words_json),
      config: JSON.parse(row.config_json),
      drawn_items: JSON.parse(row.drawn_items)
    });
  }

  if (action === "draw") {
    const drawn = Array.isArray(body.drawn_items) ? body.drawn_items.map(Number) : null;
    if (!drawn) return json({ ok: false, error: "drawn_items array required" }, 400);
    await env.DB.prepare(
      "UPDATE bingo_rooms SET drawn_items = ?, updated_at = datetime('now') WHERE room_code = ?"
    ).bind(JSON.stringify(drawn), roomCode).run();
    return json({ ok: true, count: drawn.length });
  }

  if (action === "claim") {
    const cardNumber = Number(body.card_number);
    const nickname = String(body.nickname || "ผู้เล่นออนไลน์").trim().slice(0, 30);
    if (!Number.isInteger(cardNumber) || cardNumber < 1 || cardNumber > 500) {
      return json({ ok: false, error: "Invalid card_number" }, 400);
    }
    await env.DB.prepare(
      "INSERT INTO bingo_claims (room_code, card_number, nickname) VALUES (?, ?, ?)"
    ).bind(roomCode, cardNumber, nickname).run();
    return json({ ok: true });
  }

  return json({ ok: false, error: "Unknown action" }, 400);
}
