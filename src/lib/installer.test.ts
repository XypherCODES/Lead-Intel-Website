import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { renderInstaller } from "./installer";

const values = { plan: "pro" as const, repo: "someone/lead-intel", ref: "main", site: "https://example.com" };
const tpl = (f: string) => readFileSync(join(__dirname, "..", "..", "installers", f), "utf8");

describe("renderInstaller", () => {
  it("fills every placeholder in both templates", () => {
    for (const [file, os] of [["windows.bat", "windows"], ["unix.sh", "unix"]] as const) {
      const out = renderInstaller(tpl(file), os, values);
      expect(out).not.toContain("__LEADINTEL_TIER__");
      expect(out).not.toContain("__LEADINTEL_REPO__");
      expect(out).toContain("someone/lead-intel");
      expect(out).toContain("'pro'");
    }
  });

  it("uses CRLF for Windows and LF for macOS/Linux", () => {
    const win = renderInstaller(tpl("windows.bat"), "windows", values);
    expect(win.startsWith("<# :\r\n@echo off\r\n")).toBe(true);
    expect(win.replace(/\r\n/g, "")).not.toContain("\n");
    const unix = renderInstaller(tpl("unix.sh"), "unix", values);
    expect(unix.startsWith("#!/usr/bin/env bash\n")).toBe(true);
    expect(unix).not.toContain("\r");
  });

  it("rejects values that could break out of the script quotes", () => {
    expect(() => renderInstaller("x", "unix", { ...values, repo: "a/b'; rm -rf ~" })).toThrow();
    expect(() => renderInstaller("x", "unix", { ...values, ref: "main\nboom" })).toThrow();
  });

  it("templates are plain ASCII", () => {
    for (const f of ["windows.bat", "unix.sh"]) expect(/^[\x00-\x7F]*$/.test(tpl(f))).toBe(true);
  });
});
