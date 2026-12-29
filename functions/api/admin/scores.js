// GET /api/admin/scores — รายงานสรุปผลคะแนน PA1/CAR รายห้องและรายข้อ (ต้องยืนยัน TEACHER_API_KEY)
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
  if (!env || !env.DB) {
    return json({ ok: false, error: "D1 database is not bound" }, 500);
  }

  const expectedKey = env.TEACHER_API_KEY || "";
  const providedKey = request.headers.get("x-teacher-key") || "";
  if (expectedKey && providedKey !== expectedKey) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  const url = new URL(request.url);
  const week = (url.searchParams.get("week") || "").trim();

  let summaryStmt;
  let rowsStmt;
  if (week && /^W\d{2}$/.test(week)) {
    summaryStmt = env.DB.prepare(
      `SELECT week, room,
              COUNT(*) AS attempts,
              ROUND(AVG(score * 100.0 / max_score), 1) AS avg_pct,
              SUM(CASE WHEN score * 100.0 / max_score >= 75 THEN 1 ELSE 0 END) AS passed_count
       FROM pa_game_scores
       WHERE week = ?
       GROUP BY week, room
       ORDER BY week, room`
    ).bind(week);

    rowsStmt = env.DB.prepare(
      `SELECT id, week, game_slug, room, seat_no, score, max_score, max_streak, missed_tags, created_at
       FROM pa_game_scores
       WHERE week = ?
       ORDER BY id DESC
       LIMIT 300`
    ).bind(week);
  } else {
    summaryStmt = env.DB.prepare(
      `SELECT week, room,
              COUNT(*) AS attempts,
              ROUND(AVG(score * 100.0 / max_score), 1) AS avg_pct,
              SUM(CASE WHEN score * 100.0 / max_score >= 75 THEN 1 ELSE 0 END) AS passed_count
       FROM pa_game_scores
       GROUP BY week, room
       ORDER BY week, room`
    );

    rowsStmt = env.DB.prepare(
      `SELECT id, week, game_slug, room, seat_no, score, max_score, max_streak, missed_tags, created_at
       FROM pa_game_scores
       ORDER BY id DESC
       LIMIT 300`
    );
  }

  const [summaryRes, rowsRes] = await Promise.all([summaryStmt.all(), rowsStmt.all()]);
  return json({
    ok: true,
    summary: summaryRes.results || [],
    rows: rowsRes.results || []
  });
}
