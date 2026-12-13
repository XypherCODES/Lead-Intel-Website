import { htmlResponse } from "@/lib/html";
import { getPlan } from "@/lib/plans";
import { verifyPurchase } from "@/lib/purchase";
import { repoUrl } from "@/lib/repo-link";
import { downloadPage, purchaseNotFoundPage } from "@/lib/success-page";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const sessionId = new URL(request.url).searchParams.get("session_id");
  const purchase = await verifyPurchase(sessionId);
  const plan = purchase ? getPlan(purchase.plan) : undefined;
  if (!purchase || !plan || !sessionId) {
    return htmlResponse(purchaseNotFoundPage(), { status: 404, noindex: true });
  }
  return htmlResponse(downloadPage({ plan, sessionId, repo: repoUrl() }), { noindex: true });
}
