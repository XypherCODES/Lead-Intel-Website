// Sales for the owner dashboard, read from Stripe (the site keeps no database).
import { currency, fakeCheckoutEnabled } from "./config";
import { getPlan, PLANS, type PlanId } from "./plans";
import { stripe } from "./purchase";

export type Sale = { id: string; created: number; plan: PlanId; amount: number; currency: string; email: string | null; live: boolean };
export type SalesSource = { sales: Sale[]; sample: boolean; truncated: boolean };

const MAX_SESSIONS = 5000;

export async function loadSales(): Promise<SalesSource> {
  if (!process.env.STRIPE_SECRET_KEY) {
    if (fakeCheckoutEnabled()) return { sales: sampleSales(Date.now()), sample: true, truncated: false };
    throw new Error("STRIPE_SECRET_KEY is not set, so there are no sales to show.");
  }
  const sales: Sale[] = [];
  let seen = 0;
  for await (const s of stripe().checkout.sessions.list({ status: "complete", limit: 100 })) {
    if (++seen > MAX_SESSIONS) return { sales, sample: false, truncated: true };
    if (s.payment_status !== "paid" || s.metadata?.product !== "lead-intel-installer") continue;
    const plan = getPlan(s.metadata?.plan);
    if (!plan) continue;
    sales.push({
      id: s.id,
      created: s.created * 1000,
      plan: plan.id,
      amount: s.amount_total ?? 0,
      currency: (s.currency ?? currency()).toLowerCase(),
      email: s.customer_details?.email ?? null,
      live: s.livemode,
    });
  }
  return { sales, sample: false, truncated: false };
}

/** Local testing only (DEV_FAKE_CHECKOUT without a Stripe key): a fixed, labelled set of made-up sales. */
export function sampleSales(now: number): Sale[] {
  let seed = 7;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const out: Sale[] = [];
  for (let d = 0; d < 120; d++) {
    const n = Math.floor(rand() * 4 * (1 - d / 240));
    for (let k = 0; k < n; k++) {
      const r = rand();
      const plan = PLANS[r < 0.35 ? 0 : r < 0.8 ? 1 : 2];
      out.push({
        id: `sample_${d}_${k}`,
        created: now - d * 86400000 - Math.floor(rand() * 86400000),
        plan: plan.id,
        amount: plan.priceCents,
        currency: currency(),
        email: `buyer${d}${k}@example.com`,
        live: false,
      });
    }
  }
  return out.sort((a, b) => b.created - a.created);
}

export type Summary = {
  currency: string;
  rangeDays: number;
  allTime: { revenue: number; count: number };
  range: { revenue: number; count: number; average: number };
  previous: { revenue: number; count: number };
  days: { start: number; revenue: number; count: number }[];
  byPlan: { plan: PlanId; name: string; revenue: number; count: number }[];
  otherCurrencies: number;
  recent: Sale[];
};

const DAY = 86400000;

/** Buckets by UTC day. `now` is injectable for tests. */
export function summarize(all: Sale[], rangeDays: number, cur: string, now = Date.now()): Summary {
  const sales = all.filter((s) => s.currency === cur);
  const today = Math.floor(now / DAY) * DAY;
  const from = today - (rangeDays - 1) * DAY;
  const prevFrom = from - rangeDays * DAY;
  const inRange = sales.filter((s) => s.created >= from);
  const inPrev = sales.filter((s) => s.created >= prevFrom && s.created < from);
  const sum = (xs: Sale[]) => xs.reduce((a, s) => a + s.amount, 0);

  const days = Array.from({ length: rangeDays }, (_, i) => ({ start: from + i * DAY, revenue: 0, count: 0 }));
  for (const s of inRange) {
    const i = Math.floor((s.created - from) / DAY);
    if (i >= 0 && i < rangeDays) { days[i].revenue += s.amount; days[i].count += 1; }
  }

  const byPlan = PLANS.map((p) => {
    const xs = inRange.filter((s) => s.plan === p.id);
    return { plan: p.id, name: p.name, revenue: sum(xs), count: xs.length };
  });

  const revenue = sum(inRange);
  return {
    currency: cur,
    rangeDays,
    allTime: { revenue: sum(sales), count: sales.length },
    range: { revenue, count: inRange.length, average: inRange.length ? Math.round(revenue / inRange.length) : 0 },
    previous: { revenue: sum(inPrev), count: inPrev.length },
    days,
    byPlan,
    otherCurrencies: all.length - sales.length,
    recent: [...sales].sort((a, b) => b.created - a.created).slice(0, 12),
  };
}
