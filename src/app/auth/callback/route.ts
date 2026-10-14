import { NextResponse } from "next/server";
import { createPlanoraServerClient } from "@/services/supabase/server";
import { sanitizeRedirectPath } from "@/lib/auth-utils";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const errorDescription = searchParams.get("error_description");
  const next = searchParams.get("next");

  // Handle OAuth provider errors or user cancellation
  if (oauthError) {
    const errorMsg = errorDescription || oauthError || "Authentication was cancelled or failed.";
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(errorMsg)}`);
  }

  if (code) {
    try {
      const supabase = await createPlanoraServerClient();
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

      if (!exchangeError) {
        const safePath = sanitizeRedirectPath(next);
        return NextResponse.redirect(`${origin}${safePath}`);
      }

      console.error("[AuthCallback] Code exchange failed:", exchangeError.message);
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent(exchangeError.message)}`
      );
    } catch (err) {
      console.error("[AuthCallback] Unexpected exchange error:", err);
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent("Authentication exchange failed unexpectedly.")}`
      );
    }
  }

  // Fallback for missing auth code
  return NextResponse.redirect(
    `${origin}/login?error=${encodeURIComponent("Missing authorization code.")}`
  );
}
