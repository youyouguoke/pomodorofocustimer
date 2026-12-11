// POST /api/_site/contact: the contact form's message, kept in D1.
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

export async function handleContact(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body;
  try { body = await request.json(); } catch { return json({ error: "bad_request" }, 400); }
  const email = String(body?.email ?? "").trim().slice(0, 320);
  const message = String(body?.message ?? "").trim().slice(0, 8000);
  const path = String(body?.path ?? "/").slice(0, 200);
  if (!message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "invalid_input" }, 400);
  if (!env.DB) return json({ error: "database_unavailable" }, 503);
  const rate = await env.DB.prepare("SELECT COUNT(*) AS n FROM shipsite_contact_messages WHERE email = ? AND created_at > datetime('now', '-1 hour')").bind(email).first();
  if ((rate?.n ?? 0) >= 4) return json({ error: "rate_limited" }, 429);
  await env.DB.prepare("INSERT INTO shipsite_contact_messages (email, message, path) VALUES (?, ?, ?)").bind(email, message, path).run();
  return json({ ok: true });
}
