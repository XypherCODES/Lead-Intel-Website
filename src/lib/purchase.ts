import Stripe from "stripe";
import { fakeCheckoutEnabled } from "./config";
import { getPlan, type PlanId } from "./plans";

let _stripe: Stripe | null = null;

export function stripe(): Stripe {
  if (_stripe) return _stripe;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set.");
  _stripe = new Stripe(key);
  return _stripe;
}

export type Purchase = { sessionId: string; plan: PlanId; email: string | null };

const SESSION_ID = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;
const FAKE_ID = /^dev_(starter|pro|agency)$/;

/**
 * Returns the purchase for a Checkout Session id, or null if it is unknown,
 * unpaid or not one of ours. Stripe is the source of truth: no database needed.
 */
export async function verifyPurchase(sessionId: string | null | undefined): Promise<Purchase | null> {
  if (!sessionId) return null;

  if (fakeCheckoutEnabled()) {
    const m = sessionId.match(FAKE_ID);
    if (m) return { sessionId, plan: m[1] as PlanId, email: null };
  }

  if (!SESSION_ID.test(sessionId)) return null;
  let session: Stripe.Checkout.Session;
  try {
    session = await stripe().checkout.sessions.retrieve(sessionId);
  } catch {
    return null;
  }
  if (session.status !== "complete" || session.payment_status !== "paid") return null;
  if (session.metadata?.product !== "lead-intel-installer") return null;
  const plan = getPlan(session.metadata?.plan);
  if (!plan) return null;
  return { sessionId, plan: plan.id, email: session.customer_details?.email ?? null };
}
