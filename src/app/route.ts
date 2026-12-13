import { currency } from "@/lib/config";
import { htmlResponse } from "@/lib/html";
import { landingPage } from "@/lib/landing";
import { repoUrl } from "@/lib/repo-link";

export const dynamic = "force-dynamic";

// The landing page is a plain HTML document so the design kit in public/assets runs as written.
export function GET(request: Request): Response {
  const params = new URL(request.url).searchParams;
  return htmlResponse(
    landingPage({
      repo: repoUrl(),
      currency: currency(),
      canceled: params.has("canceled"),
      checkoutError: params.has("checkout_error"),
    }),
  );
}
