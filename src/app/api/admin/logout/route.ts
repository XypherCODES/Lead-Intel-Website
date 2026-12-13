import { sessionCookie } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export function POST(): Response {
  return new Response(null, { status: 303, headers: { location: "/admin", "set-cookie": sessionCookie("", 0), "cache-control": "no-store" } });
}
