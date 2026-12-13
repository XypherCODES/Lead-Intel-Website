import { NextResponse, type NextRequest } from "next/server";
import { currency, fakeCheckoutEnabled, siteUrl } from "@/lib/config";
import { getPlan } from "@/lib/plans";
import { stripe } from "@/lib/purchase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The pricing page posts a plain HTML form here; we answer with a redirect to Stripe.
export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const plan = getPlan(String(form?.get("plan") ?? ""));
  if (!plan) return NextResponse.redirect(`${siteUrl()}/#pricing`, 303);

  if (fakeCheckoutEnabled()) {
    return NextResponse.redirect(`${siteUrl()}/success?session_id=dev_${plan.id}`, 303);
  }

  try {
    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: currency(),
            unit_amount: plan.priceCents,
            product_data: {
              name: `Lead Intel ${plan.name} installer`,
              description: plan.tagline,
            },
          },
        },
      ],
      metadata: { product: "lead-intel-installer", plan: plan.id },
      success_url: `${siteUrl()}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl()}/?canceled=1#pricing`,
    });
    if (!session.url) throw new Error("Stripe returned no checkout URL");
    return NextResponse.redirect(session.url, 303);
  } catch (err) {
    console.error("[checkout] failed:", err instanceof Error ? err.message : err);
    return NextResponse.redirect(`${siteUrl()}/?checkout_error=1#pricing`, 303);
  }
}
