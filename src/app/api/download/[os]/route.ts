import { NextResponse, type NextRequest } from "next/server";
import { siteUrl, sourceRef, sourceRepo } from "@/lib/config";
import { INSTALLERS, isInstallerOs, loadTemplate, renderInstaller } from "@/lib/installer";
import { verifyPurchase } from "@/lib/purchase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, ctx: { params: Promise<{ os: string }> }) {
  const { os } = await ctx.params;
  if (!isInstallerOs(os)) return new NextResponse("Not found", { status: 404 });

  const purchase = await verifyPurchase(req.nextUrl.searchParams.get("session_id"));
  if (!purchase) {
    return new NextResponse("This download link needs a completed purchase. Open the link from your purchase page.", {
      status: 403,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  try {
    const script = renderInstaller(await loadTemplate(os), os, {
      plan: purchase.plan,
      repo: sourceRepo(),
      ref: sourceRef(),
      site: siteUrl(),
    });
    const info = INSTALLERS[os];
    return new NextResponse(script, {
      headers: {
        "Content-Type": info.contentType,
        "Content-Disposition": `attachment; filename="${info.filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("[download] failed:", err instanceof Error ? err.message : err);
    return new NextResponse("The installer could not be prepared. Please try again in a minute.", { status: 500 });
  }
}
