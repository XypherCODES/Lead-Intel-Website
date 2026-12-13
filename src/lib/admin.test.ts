import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { adminEnabled, checkPassword, makeSession, readCookie, validSession } from "./admin-auth";
import { niceMax } from "./admin-page";
import { type Sale, summarize } from "./sales";

const PW = "correct horse battery";

describe("admin auth", () => {
  const before = process.env.ADMIN_PASSWORD;
  beforeEach(() => { process.env.ADMIN_PASSWORD = PW; });
  afterEach(() => { process.env.ADMIN_PASSWORD = before; });

  it("is off without a long enough password", () => {
    process.env.ADMIN_PASSWORD = "short";
    expect(adminEnabled()).toBe(false);
    expect(checkPassword("short")).toBe(false);
  });

  it("checks the password", () => {
    expect(checkPassword(PW)).toBe(true);
    expect(checkPassword(PW + " ")).toBe(false);
    expect(checkPassword("")).toBe(false);
  });

  it("accepts its own session until it expires", () => {
    const now = Date.UTC(2026, 0, 1);
    const { value } = makeSession(now);
    expect(validSession(value, now + 1000)).toBe(true);
    expect(validSession(value, now + 13 * 3600 * 1000)).toBe(false);
  });

  it("rejects tampered or foreign sessions", () => {
    const now = Date.UTC(2026, 0, 1);
    const { value } = makeSession(now);
    const [exp, mac] = value.split(".");
    expect(validSession(`${Number(exp) + 9999}.${mac}`, now)).toBe(false);
    expect(validSession(`${exp}.${mac}x`, now)).toBe(false);
    expect(validSession(`${value}.extra`, now)).toBe(false);
    process.env.ADMIN_PASSWORD = "a different password";
    expect(validSession(value, now)).toBe(false);
  });

  it("reads a cookie by name", () => {
    expect(readCookie("a=1; li_admin=x.y; b=2", "li_admin")).toBe("x.y");
    expect(readCookie("li_adminx=1", "li_admin")).toBeNull();
  });
});

describe("sales summary", () => {
  const DAY = 86400000;
  const now = Date.UTC(2026, 5, 15, 12);
  const sale = (daysAgo: number, plan: Sale["plan"], amount: number, cur = "usd"): Sale => ({
    id: `s${daysAgo}${plan}`, created: now - daysAgo * DAY, plan, amount, currency: cur, email: null, live: true,
  });
  const sales = [sale(0, "pro", 5900), sale(1, "starter", 2900), sale(10, "agency", 9900), sale(40, "pro", 5900), sale(2, "pro", 5900, "eur")];

  it("totals the range, the previous range and all time in one currency", () => {
    const s = summarize(sales, 30, "usd", now);
    expect(s.range).toEqual({ revenue: 18700, count: 3, average: 6233 });
    expect(s.previous).toEqual({ revenue: 5900, count: 1 });
    expect(s.allTime).toEqual({ revenue: 24600, count: 4 });
    expect(s.otherCurrencies).toBe(1);
  });

  it("puts each sale on its day and plan", () => {
    const s = summarize(sales, 7, "usd", now);
    expect(s.days).toHaveLength(7);
    expect(s.days[6]).toMatchObject({ revenue: 5900, count: 1 });
    expect(s.days[5]).toMatchObject({ revenue: 2900, count: 1 });
    expect(s.byPlan.map((p) => p.count)).toEqual([1, 1, 0]);
  });

  it("rounds the axis top", () => {
    expect(niceMax(0)).toBe(100);
    expect(niceMax(18700)).toBe(20000);
    expect(niceMax(5000)).toBe(5000);
    expect(niceMax(5001)).toBe(10000);
  });
});
