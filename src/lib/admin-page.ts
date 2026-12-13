// HTML for /admin: the login form and the sales dashboard. Plain HTML and CSS, no client framework.
import { esc } from "./html";
import type { Summary } from "./sales";

export const RANGES = [7, 30, 90] as const;

function money(cents: number, cur: string, compact = false): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: cur.toUpperCase(),
    notation: compact && cents >= 1_000_000 ? "compact" : "standard",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

const dayFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const dateTimeFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

/** A round axis top: 1, 2 or 5 times a power of ten, at or above the max. */
export function niceMax(v: number): number {
  if (v <= 0) return 100;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

function change(now: number, before: number): string {
  if (before === 0) return now === 0 ? "No change" : "New this period";
  const pct = Math.round(((now - before) / before) * 100);
  return `${pct > 0 ? "+" : ""}${pct}% vs the previous period`;
}

function shell(title: string, body: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(title)}</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chivo:wght@400..700&amp;family=Chivo+Mono:wght@400..500&amp;display=swap">
<link rel="stylesheet" href="/styles/admin.css">
</head>
<body>
${body}
</body>
</html>`;
}

export function loginPage(opts: { error: boolean; enabled: boolean }): string {
  const inner = opts.enabled
    ? `<form class="login" method="post" action="/api/admin/login">
      <h1>Lead Intel sales</h1>
      <p class="muted">Owner sign-in</p>
      <label for="pw">Password</label>
      <input id="pw" name="password" type="password" autocomplete="current-password" required autofocus>
      ${opts.error ? '<p class="error" role="alert">That password is not right.</p>' : ""}
      <button class="btn" type="submit">Sign in</button>
    </form>`
    : `<div class="login">
      <h1>Dashboard is off</h1>
      <p class="muted">Set <code>ADMIN_PASSWORD</code> (12 characters or more) in your environment variables, then redeploy.</p>
    </div>`;
  return shell("Sign in · Lead Intel sales", `<main class="center">${inner}</main>`);
}

export function errorPage(message: string): string {
  return shell(
    "Lead Intel sales",
    `<main class="center"><div class="login"><h1>Could not load sales</h1><p class="muted">${esc(message)}</p><a class="btn" href="/admin">Try again</a></div></main>`,
  );
}

function revenueChart(s: Summary): string {
  const max = niceMax(Math.max(...s.days.map((d) => d.revenue)));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f));
  const best = s.days.reduce((a, d, i) => (d.revenue > s.days[a].revenue ? i : a), 0);
  const bars = s.days
    .map((d, i) => {
      const h = (d.revenue / max) * 100;
      const label = `${dayFmt.format(d.start)}: ${money(d.revenue, s.currency)}, ${d.count} ${d.count === 1 ? "sale" : "sales"}`;
      const tip = `<span class="tip" role="tooltip"><b>${money(d.revenue, s.currency)}</b><span>${dayFmt.format(d.start)} · ${d.count} ${d.count === 1 ? "sale" : "sales"}</span></span>`;
      const peak = i === best && d.revenue > 0 ? `<span class="peak">${money(d.revenue, s.currency, true)}</span>` : "";
      return `<div class="col" tabindex="0" aria-label="${esc(label)}">${d.revenue > 0 ? `<i style="height:${h.toFixed(2)}%">${peak}</i>` : ""}${tip}</div>`;
    })
    .join("");
  const mid = s.days[Math.floor(s.days.length / 2)];
  return `<div class="chart" role="group" aria-label="Revenue per day, last ${s.rangeDays} days">
      <div class="chart__grid" aria-hidden="true">${ticks
        .map((t) => `<span style="bottom:${((t / max) * 100).toFixed(2)}%"><em>${money(t, s.currency, true)}</em></span>`)
        .join("")}</div>
      <div class="chart__plot" style="--n:${s.days.length}">${bars}</div>
      <div class="chart__x" aria-hidden="true"><span>${dayFmt.format(s.days[0].start)}</span><span>${dayFmt.format(mid.start)}</span><span>Today</span></div>
    </div>`;
}

function planBars(s: Summary): string {
  const max = Math.max(1, ...s.byPlan.map((p) => p.revenue));
  return `<ul class="plans">${s.byPlan
    .map(
      (p) => `<li><span class="plans__name">${esc(p.name)}<small>${p.count} ${p.count === 1 ? "sale" : "sales"}</small></span>
        <span class="plans__track"><i style="width:${((p.revenue / max) * 100).toFixed(2)}%"></i><b>${money(p.revenue, s.currency)}</b></span></li>`,
    )
    .join("")}</ul>`;
}

function table(s: Summary): string {
  if (!s.recent.length) return '<p class="muted empty">No sales yet. They show up here as soon as someone pays.</p>';
  return `<div class="table"><table>
      <thead><tr><th scope="col">When (UTC)</th><th scope="col">Plan</th><th scope="col">Buyer</th><th scope="col" class="num">Amount</th></tr></thead>
      <tbody>${s.recent
        .map(
          (r) => `<tr><td>${dateTimeFmt.format(r.created)}</td><td>${esc(r.plan[0].toUpperCase() + r.plan.slice(1))}${r.live ? "" : ' <span class="tag">test</span>'}</td><td class="email">${esc(r.email ?? "–")}</td><td class="num">${money(r.amount, r.currency)}</td></tr>`,
        )
        .join("")}</tbody>
    </table></div>`;
}

export function dashboardPage(s: Summary, opts: { sample: boolean; truncated: boolean; updated: number }): string {
  const ranges = RANGES.map(
    (r) => `<a href="/admin?range=${r}"${r === s.rangeDays ? ' aria-current="page"' : ""}>${r} days</a>`,
  ).join("");
  const notes = [
    opts.sample ? '<p class="banner">Sample data: no Stripe key is set, so these sales are made up for local testing.</p>' : "",
    opts.truncated ? '<p class="banner">Showing the newest 5,000 checkouts only.</p>' : "",
    s.otherCurrencies ? `<p class="banner">${s.otherCurrencies} sales in other currencies are left out of these totals.</p>` : "",
  ].join("");

  const body = `<header class="top">
    <a class="brand" href="/">Lead Intel</a><span class="muted">Sales</span>
    <span class="sp"></span>
    <a class="link" href="https://dashboard.stripe.com/payments" rel="noopener" target="_blank">Open Stripe</a>
    <form method="post" action="/api/admin/logout"><button class="link" type="submit">Sign out</button></form>
  </header>
  <main class="dash">
    <div class="head">
      <div><h1>Sales</h1><p class="muted">Paid installer checkouts, before refunds and Stripe fees. Updated ${esc(dateTimeFmt.format(opts.updated))} UTC.</p></div>
      <nav class="range" aria-label="Time range">${ranges}</nav>
    </div>
    ${notes}
    <div class="tiles">
      <div class="tile"><span class="tile__label">Revenue, last ${s.rangeDays} days</span><b>${money(s.range.revenue, s.currency)}</b><span class="muted">${change(s.range.revenue, s.previous.revenue)}</span></div>
      <div class="tile"><span class="tile__label">Sales, last ${s.rangeDays} days</span><b>${s.range.count}</b><span class="muted">${change(s.range.count, s.previous.count)}</span></div>
      <div class="tile"><span class="tile__label">Average order</span><b>${money(s.range.average, s.currency)}</b><span class="muted">In the same ${s.rangeDays} days</span></div>
      <div class="tile"><span class="tile__label">All time</span><b>${money(s.allTime.revenue, s.currency)}</b><span class="muted">${s.allTime.count} ${s.allTime.count === 1 ? "sale" : "sales"}</span></div>
    </div>
    <div class="panels">
      <section class="panel panel--wide" aria-labelledby="rev-h"><h2 id="rev-h">Revenue per day</h2>${revenueChart(s)}</section>
      <section class="panel" aria-labelledby="plan-h"><h2 id="plan-h">Revenue by plan</h2>${planBars(s)}</section>
    </div>
    <section class="panel" aria-labelledby="recent-h"><h2 id="recent-h">Recent sales</h2>${table(s)}</section>
  </main>`;
  return shell("Sales · Lead Intel", body);
}
