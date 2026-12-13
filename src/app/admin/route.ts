import { ADMIN_COOKIE, adminEnabled, readCookie, validSession } from "@/lib/admin-auth";
import { dashboardPage, errorPage, loginPage, RANGES } from "@/lib/admin-page";
import { currency } from "@/lib/config";
import { htmlResponse } from "@/lib/html";
import { loadSales, summarize } from "@/lib/sales";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const signedIn = validSession(readCookie(request.headers.get("cookie"), ADMIN_COOKIE));
  if (!signedIn) {
    return htmlResponse(loginPage({ error: url.searchParams.has("error"), enabled: adminEnabled() }), { noindex: true });
  }
  const asked = Number(url.searchParams.get("range"));
  const range = (RANGES as readonly number[]).includes(asked) ? asked : 30;
  try {
    const source = await loadSales();
    const summary = summarize(source.sales, range, currency());
    return htmlResponse(dashboardPage(summary, { sample: source.sample, truncated: source.truncated, updated: Date.now() }), { noindex: true });
  } catch (err) {
    console.error("[admin] could not load sales:", err instanceof Error ? err.message : err);
    const message = err instanceof Error && err.message.includes("STRIPE_SECRET_KEY")
      ? err.message
      : "Stripe did not answer. Check STRIPE_SECRET_KEY and try again.";
    return htmlResponse(errorPage(message), { status: 502, noindex: true });
  }
}
