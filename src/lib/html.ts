// Small helpers for the hand-written HTML pages (the landing page and the download page).
// They are served as plain documents so the design kit in public/assets runs without React.

export function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function htmlResponse(body: string, init?: { status?: number; noindex?: boolean }): Response {
  const headers: Record<string, string> = {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
  };
  if (init?.noindex) headers["x-robots-tag"] = "noindex, nofollow";
  return new Response(body, { status: init?.status ?? 200, headers });
}

/** The <head> both pages share: fonts, the kit's stylesheets in order, the palette, the entrance line. */
export function head(opts: { title: string; description: string; extra?: string; noindex?: boolean }): string {
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(opts.title)}</title>
<meta name="description" content="${esc(opts.description)}">
${opts.noindex ? '<meta name="robots" content="noindex, nofollow">' : ""}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(opts.title)}">
<meta property="og:description" content="${esc(opts.description)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#eef0f3">
<meta name="site-kind" content="software">
<meta name="page-type" content="software">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chivo:wght@400..700&amp;family=Chivo+Mono:wght@400..500&amp;display=swap">
<link rel="stylesheet" href="/assets/system.css">
<link rel="stylesheet" href="/assets/ui/cards.css">
<link rel="stylesheet" href="/assets/motion/motion.css">
<link rel="stylesheet" href="/assets/backgrounds/backgrounds.css">
<link rel="stylesheet" href="/assets/layout/layout.css">
<link rel="stylesheet" href="/assets/icons/icon.css">
<style>:root { --p-bg:#eef0f3; --p-surface:#e2e5ea; --p-ink:#0b0c0e; --p-muted:#5d6470; --p-accent:#1f2de6; --p-accent-ink:#fff; --p-action:#1f2de6; --p-action-ink:#fff; --p-inv-bg:#0b0c0e; --p-inv-surface:#17181a; --p-inv-ink:#eef0f3; --p-inv-muted:#8e8f92; --p-inv-accent:#eef0f3; --p-inv-accent-ink:#0b0c0e; --p-inv-action:#eef0f3; --p-inv-action-ink:#0b0c0e; --font-display:"Chivo",system-ui,sans-serif; --font-text:"Chivo",system-ui,sans-serif; --font-mono:"Chivo Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; --display-weight:400; --display-tracking:-0.03em; --display-tracking-xl:-0.04em; --ly-scale:0.96 }</style>
<link rel="stylesheet" href="/assets/ui/base.css">
${opts.extra ?? ""}
<script>document.documentElement.classList.add('m-enter');setTimeout(()=>document.documentElement.classList.add('m-enter-done'),700)</script>
<script src="/assets/backgrounds/backgrounds.js"></script>`;
}

export const ARROW =
  '<svg class="m-arrow" viewBox="0 0 12 12" aria-hidden="true"><path class="m-arrow__stem" d="M1 6h8"/><path class="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5"/></svg>';

export const SCRIPTS = `<script type="module" src="/assets/system.js"></script>
<script type="module" src="/assets/motion/motion.js"></script>
<script type="module" src="/assets/layout/layout.js"></script>`;
