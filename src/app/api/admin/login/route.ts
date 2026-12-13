import { checkPassword, makeSession, sessionCookie } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function POST(request: Request): Promise<Response> {
  const form = await request.formData().catch(() => null);
  const attempt = String(form?.get("password") ?? "");
  if (!checkPassword(attempt)) {
    await wait(1000); // slows down password guessing
    return new Response(null, { status: 303, headers: { location: "/admin?error=1", "cache-control": "no-store" } });
  }
  const session = makeSession();
  return new Response(null, {
    status: 303,
    headers: { location: "/admin", "set-cookie": sessionCookie(session.value, session.maxAge), "cache-control": "no-store" },
  });
}
