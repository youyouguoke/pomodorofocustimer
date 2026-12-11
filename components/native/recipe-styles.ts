// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>.
// The page's geometry is the platform's layout kit (app/frame.css); the site's
// look is this recipe and the styles its engineer writes. Rules that fetch,
// execute or cover the page are not allowed in it.
export const recipeStyles: string = ":root{--background:#0f4f47;--surface:#17675d;--text:#f6efe3;--accent:#ff6b57;--on-accent:#20130f;--secondary:#8fd3a7;--line:rgba(246,239,227,.28);--radius:12px}\nhtml{background:var(--background)}\nbody{font-family:Karla,system-ui,sans-serif;color:var(--text);line-height:1.55;background:var(--background);transition:background-color .6s ease}\nh1,h2,h3,[data-timer-digits]{font-family:Manrope,system-ui,sans-serif;font-weight:700;letter-spacing:-.01em}\n[data-timer-digits]{font-weight:800;font-variant-numeric:tabular-nums;line-height:1}\nbutton:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,a:focus-visible{outline:2px solid var(--accent);outline-offset:3px}\n@media (prefers-reduced-motion:reduce){body{transition:none}}";
