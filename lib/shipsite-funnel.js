// Local stand-in: the platform's build rewrites this file from shared/selling-funnel.ts on every build.
export function installShipsiteFunnel(track) {
  const sel = "[data-shipsite-paywall],[data-shipsite-cta]";
  const props = (el) => {
    const p = {};
    for (const a of el.attributes) if (a.name.startsWith("data-")) p[a.name.slice(5)] = a.value;
    return p;
  };
  if (typeof MutationObserver === "undefined" || typeof document === "undefined") return () => {};
  const scan = () => document.querySelectorAll("[data-shipsite-paywall]").forEach((el) => {
    if (el.dataset.paywallSeen) return; el.dataset.paywallSeen = "1"; track("paywall_shown", props(el));
  });
  const mo = new MutationObserver(scan); mo.observe(document.documentElement, { childList: true, subtree: true }); scan();
  const onClick = (e) => { const el = e.target && e.target.closest && e.target.closest(sel); if (el) track("cta_click", props(el)); };
  document.addEventListener("click", onClick);
  return () => { mo.disconnect(); document.removeEventListener("click", onClick); };
}
