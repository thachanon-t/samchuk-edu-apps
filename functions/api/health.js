// GET /api/health — ตรวจสอบสถานะ Cloudflare Pages Function และ D1 binding
export async function onRequestGet(context) {
  const { env } = context;
  let dbStatus = "not_bound";

  if (env && env.DB) {
    try {
      const row = await env.DB.prepare("SELECT 1 AS ok").first();
      dbStatus = row && row.ok === 1 ? "connected" : "error";
    } catch (_err) {
      dbStatus = "error";
    }
  }

  return new Response(
    JSON.stringify({
      ok: true,
      service: "samchuk-edu-apps",
      d1: dbStatus,
      timestamp: new Date().toISOString()
    }),
    {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store"
      }
    }
  );
}
