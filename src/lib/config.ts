// Server-side configuration read from environment variables.

export function siteUrl(): string {
  return (process.env.SITE_URL || "http://localhost:3001").replace(/\/+$/, "");
}

export function sourceRepo(): string {
  const repo = (process.env.SOURCE_REPO || "").trim();
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
    throw new Error("SOURCE_REPO must be set to owner/name of the public Lead Intel repo.");
  }
  return repo;
}

export function sourceRef(): string {
  const ref = (process.env.SOURCE_REF || "main").trim();
  if (!/^[A-Za-z0-9_./-]+$/.test(ref)) throw new Error("SOURCE_REF is not a valid branch name.");
  return ref;
}

export function currency(): string {
  return (process.env.CURRENCY || "usd").trim().toLowerCase();
}

/** Fake checkout for local testing. Never active in production builds. */
export function fakeCheckoutEnabled(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.DEV_FAKE_CHECKOUT === "1";
}
