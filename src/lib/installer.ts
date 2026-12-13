import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { PlanId } from "./plans";

export type InstallerOs = "windows" | "unix";

export const INSTALLERS: Record<InstallerOs, { template: string; filename: string; contentType: string }> = {
  windows: { template: "windows.bat", filename: "lead-intel-installer.bat", contentType: "application/octet-stream" },
  unix: { template: "unix.sh", filename: "lead-intel-installer.sh", contentType: "application/x-sh" },
};

export function isInstallerOs(v: string): v is InstallerOs {
  return v === "windows" || v === "unix";
}

/** Fills the placeholders in an installer template. Values are validated so they can't break out of the script's quotes. */
export function renderInstaller(
  template: string,
  os: InstallerOs,
  values: { plan: PlanId; repo: string; ref: string; site: string },
): string {
  for (const [k, v] of Object.entries(values)) {
    if (!/^[A-Za-z0-9_.:/-]+$/.test(v)) throw new Error(`Unsafe installer value for ${k}`);
  }
  let out = template
    .replaceAll("__LEADINTEL_TIER__", values.plan)
    .replaceAll("__LEADINTEL_REPO__", values.repo)
    .replaceAll("__LEADINTEL_REF__", values.ref)
    .replaceAll("__LEADINTEL_SITE__", values.site);
  if (out.includes("__LEADINTEL_")) throw new Error("Installer template has an unknown placeholder.");
  out = out.replace(/\r\n/g, "\n");
  // cmd.exe needs CRLF line endings; bash needs LF.
  return os === "windows" ? out.replace(/\n/g, "\r\n") : out;
}

export async function loadTemplate(os: InstallerOs): Promise<string> {
  return readFile(join(process.cwd(), "installers", INSTALLERS[os].template), "utf8");
}
