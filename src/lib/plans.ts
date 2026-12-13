// The three plans. Change names, prices (in cents) and perks here; checkout
// and the pricing page both read from this list.

export type PlanId = "starter" | "pro" | "agency";

export type Plan = {
  id: PlanId;
  name: string;
  priceCents: number;
  tagline: string;
  perks: string[];
  highlight?: boolean;
};

export const PLANS: Plan[] = [
  {
    id: "starter",
    name: "Starter",
    priceCents: 2900,
    tagline: "Get it running on your computer.",
    perks: [
      "One-click installer for Windows, macOS and Linux",
      "Installs everything, no coding needed",
      "Connects and tests your AI API key",
      "Database, browser and desktop shortcut set up",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    priceCents: 5900,
    tagline: "Stay on the latest version.",
    highlight: true,
    perks: [
      "Everything in Starter",
      "One-click updater: new versions in one click",
      "Backs up your leads before each update",
      "Settings and data carried over automatically",
    ],
  },
  {
    id: "agency",
    name: "Agency",
    priceCents: 9900,
    tagline: "Built for client work.",
    perks: [
      "Everything in Pro",
      "Starts automatically when you turn on your computer",
      "Demo-site publishing to your own GitHub",
    ],
  },
];

export function getPlan(id: string | null | undefined): Plan | undefined {
  return PLANS.find((p) => p.id === id);
}

export function formatPrice(cents: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}
