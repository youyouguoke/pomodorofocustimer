// The site's /api routes, mounted by worker.mjs. Sign-in and payments turn on
// by themselves once the owner's keys are on the Worker; until then each route
// answers an honest 503 api_key_missing and the pages show no control for it.
import { handleContact } from "./contact.mjs";

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });

const readJson = async (request) => {
  try { return await request.json(); } catch { return null; }
};

function sessionUser(env, request) {
  return null; // no session secret or Google client yet: nobody is signed in
}

const PLANS = [
  { id: "free", name: "Free", price: 0, period: "month", limits: { sync: "none", ads: "none" } },
  { id: "pro", name: "Pro", price: 1.99, period: "month", limits: { sync: "unlimited" } },
  { id: "pro-annual", name: "Pro", price: 15.99, period: "year", limits: { sync: "unlimited" } },
];

export async function handleApi(request, env, url) {
  const { pathname } = url;
  const method = request.method;
  if (pathname === "/api/_site/contact") return handleContact(request, env);
  if (pathname === "/api/_site/events") {
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    return recordEvent(request, env);
  }

  if (pathname === "/api/auth/config") {
    const ready = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
    return json({ ready, provider: "google" });
  }
  if (pathname === "/api/auth/google/start") {
    const ready = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
    if (!ready) return json({ error: "api_key_missing", name: "GOOGLE_CLIENT_ID" }, 503);
    const origin = new URL(request.url).origin;
    const returnTo = safeReturnTo(url.searchParams.get("returnTo"));
    const state = crypto.randomUUID();
    const redirectUri = `${origin}/api/auth/google/callback`;
    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "openid email profile");
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("state", state);
    const res = Response.redirect(authUrl.toString(), 303);
    res.headers.set("Set-Cookie", `oauth_state=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
    return res.headers.set("Set-Cookie", `oauth_return=${encodeURIComponent(returnTo)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`) && res;
  }
  if (pathname === "/api/auth/me") {
    const user = sessionUser(env, request);
    if (!user) return json({ signedIn: false }, 401);
    return json({ signedIn: true, user: { email: user.email, name: user.name, picture: user.picture }, plan: user.plan, subscription: user.subscription });
  }
  if (pathname === "/api/auth/logout") {
    return json({ ok: true }, 200, { "Set-Cookie": "session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0" });
  }

  if (pathname === "/api/pay/status") {
    const keysBound = Boolean(env.PAYMENT_SECRET_KEY);
    const mode = keysBound && /^(sk|rk)_live_/.test(env.PAYMENT_SECRET_KEY) ? "live" : "test";
    return json({ keysBound, mode, provider: env.PAYMENT_PROVIDER ?? null, project: env.SHIPSITE_PROJECT_ID ?? null, products: [], publicSalesAllowed: false });
  }
  if (pathname === "/api/pay/plan") return json({ plans: PLANS, publicSalesAllowed: false });
  if (pathname === "/api/pay/webhook") {
    if (!env.PAYMENT_WEBHOOK_SECRET) return json({ error: "api_key_missing", name: "PAYMENT_WEBHOOK_SECRET" }, 503);
    return json({ error: "not_configured" }, 503);
  }
  if (pathname === "/api/pay/checkout") {
    const plan = (method === "POST" ? (await readJson(request))?.plan : null) ?? url.searchParams.get("plan");
    const tier = PLANS.find((p) => p.id === plan && p.price > 0);
    if (!tier) return json({ error: "unknown_plan" }, 400);
    if (!env.PAYMENT_SECRET_KEY) return json({ error: "api_key_missing", name: "PAYMENT_SECRET_KEY" }, 503);
    if (method !== "POST") return json({ error: "method_not_allowed" }, 405);
    return json({ error: "checkout_not_available" }, 409);
  }
  if (pathname === "/api/pay/return") {
    const url2 = new URL("/pricing/", url.origin);
    url2.searchParams.set("payment", url.searchParams.get("status") ?? "returned");
    return Response.redirect(url2.toString(), 303);
  }
  if (pathname === "/api/pay/portal") {
    const user = sessionUser(env, request);
    if (!user) return json({ signedIn: false }, 401);
    return json({ error: "api_key_missing" }, 503);
  }

  if (pathname === "/api/sync/records") {
    const user = sessionUser(env, request);
    if (!user) return json({ error: "sign_in_required" }, 401);
    return json({ records: [] });
  }
  const syncMatch = pathname.match(/^\/api\/sync\/records\/([^/]+)$/);
  if (syncMatch) {
    const user = sessionUser(env, request);
    if (!user) return json({ error: "sign_in_required" }, 401);
    if (method !== "DELETE") return json({ error: "method_not_allowed" }, 405);
    return json({ ok: true });
  }
  return json({ error: "not_found" }, 404);
}

function safeReturnTo(value) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}


const EVENT_NAMES = new Set(["visit", "page_view", "task_start", "task_complete", "export", "price_view", "checkout_start", "sign_in"]);
const hex16 = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");

/** Stores one key event the site's own code reports (POST /api/_site/events) in shipsite_events. */
export async function recordEvent(request, env) {
  let body = null;
  try { body = await request.json(); } catch { body = null; }
  if (!body || typeof body !== "object") return json({ error: "bad_request" }, 400);
  const name = typeof body.name === "string" ? body.name.trim().toLowerCase() : "";
  if (!EVENT_NAMES.has(name)) return json({ ok: true, stored: false });
  const path = typeof body.path === "string" ? body.path.slice(0, 2048) : "/";
  const sid = typeof body.sid === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(body.sid) ? body.sid : null;
  const props = body.props && typeof body.props === "object" ? JSON.stringify(body.props) : null;
  if (!env.DB) return json({ error: "db_unavailable" }, 503);
  try {
    await env.DB.prepare("INSERT INTO shipsite_events (id, name, path, sid, props) VALUES (?, ?, ?, ?, ?)")
      .bind("evt_" + hex16(), name, path, sid, props).run();
  } catch (error) {
    console.error("events-store-failed", error?.message);
    return json({ ok: true, stored: false });
  }
  return json({ ok: true, stored: true });
}
