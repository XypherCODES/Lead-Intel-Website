import { describe, expect, it } from "vitest";
import { esc } from "./html";
import { landingPage } from "./landing";
import { PLANS } from "./plans";
import { downloadPage, purchaseNotFoundPage } from "./success-page";

const base = { repo: "https://github.com/acme/lead-intel", currency: "usd", canceled: false, checkoutError: false };

describe("landing page", () => {
  it("has one checkout form per plan, posting the plan id", () => {
    const html = landingPage(base);
    for (const plan of PLANS) {
      expect(html).toContain(`<input type="hidden" name="plan" value="${plan.id}">`);
    }
    expect(html.match(/action="\/api\/checkout" method="post"/g)).toHaveLength(PLANS.length);
  });

  it("shows the checkout notices only when asked", () => {
    expect(landingPage(base)).not.toContain('class="notice');
    expect(landingPage({ ...base, canceled: true })).toContain("You were not charged");
    expect(landingPage({ ...base, checkoutError: true })).toContain("Checkout could not start");
  });

  it("links the repo when set and works without one", () => {
    expect(landingPage(base)).toContain('href="https://github.com/acme/lead-intel"');
    const noRepo = landingPage({ ...base, repo: null });
    expect(noRepo).not.toContain("github.com");
    expect(noRepo).toContain("<!doctype html>");
  });

  it("leaves no template residue", () => {
    const html = landingPage(base);
    expect(html).not.toMatch(/\$\{|undefined|\[object Object\]/);
  });
});

describe("download page", () => {
  it("escapes the session id in the download links", () => {
    const html = downloadPage({ plan: PLANS[1], sessionId: 'cs_test_"><script>', repo: null });
    expect(html).not.toContain("<script>'");
    expect(html).not.toContain('"><script>');
    expect(html).toContain("/api/download/windows?session_id=cs_test_%22%3E%3Cscript%3E");
  });

  it("mentions the updater only on plans that have one", () => {
    expect(downloadPage({ plan: PLANS[0], sessionId: "dev_starter", repo: null })).not.toContain("Update Lead Intel");
    expect(downloadPage({ plan: PLANS[1], sessionId: "dev_pro", repo: null })).toContain("Update Lead Intel");
  });

  it("has a not-found page", () => {
    expect(purchaseNotFoundPage()).toContain("We could not find that purchase");
  });

  it("esc covers the HTML specials", () => {
    expect(esc(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });
});
