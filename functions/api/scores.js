// POST /api/scores — บันทึกผลคะแนนเกมวัดผล PA1 ลง Cloudflare D1 (ปลอด PDPA: เก็บเฉพาะ room + seat_no)
const ALLOWED_ROOMS = new Set(["ม.5/5", "ม.5/6", "ม.5/7", "ม.5/8"]);

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env || !env.DB) {
    return json({ ok: false, error: "D1 database is not bound" }, 500);
  }

  let body;
  try {
    body = await request.json();
  } catch (_err) {
    return json({ ok: false, error: "Invalid JSON payload" }, 400);
  }

  const week = String(body.week || "").trim();
  const gameSlug = String(body.game_slug || "").trim();
  const room = String(body.room || "").trim();
  const seatNo = Number(body.seat_no);
  const score = Number(body.score);
  const maxScore = Number(body.max_score);
  const maxStreak = Number(body.max_streak || 0);
  const missedTags = Array.isArray(body.missed_tags)
    ? body.missed_tags.slice(0, 20).map((t) => String(t).slice(0, 80))
    : [];

  if (!/^W\d{2}$/.test(week)) {
    return json({ ok: false, error: "Invalid week format (expected W11..W18)" }, 400);
  }
  if (!/^[a-z0-9-]{2,40}$/.test(gameSlug)) {
    return json({ ok: false, error: "Invalid game_slug" }, 400);
  }
  if (!ALLOWED_ROOMS.has(room)) {
    return json({ ok: false, error: "Invalid room" }, 400);
  }
  if (!Number.isInteger(seatNo) || seatNo < 1 || seatNo > 45) {
    return json({ ok: false, error: "seat_no must be an integer 1-45" }, 400);
  }
  if (!Number.isInteger(maxScore) || maxScore < 1 || maxScore > 50) {
    return json({ ok: false, error: "Invalid max_score" }, 400);
  }
  if (!Number.isInteger(score) || score < 0 || score > maxScore) {
    return json({ ok: false, error: "score out of range" }, 400);
  }
  if (!Number.isInteger(maxStreak) || maxStreak < 0 || maxStreak > maxScore) {
    return json({ ok: false, error: "max_streak out of range" }, 400);
  }

  const res = await env.DB.prepare(
    `INSERT INTO pa_game_scores (week, game_slug, room, seat_no, score, max_score, max_streak, missed_tags)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(week, gameSlug, room, seatNo, score, maxScore, maxStreak, JSON.stringify(missedTags))
    .run();

  return json({
    ok: true,
    id: res.meta ? res.meta.last_row_id : null
  }, 201);
}
