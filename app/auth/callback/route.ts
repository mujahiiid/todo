import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const flowId = url.searchParams.get("sb_flow_id");
  const type = url.searchParams.get("type");
  const otpType = type === "email" || type === "email_change" || type === "magiclink" || type === "signup" ? type : null;

  if (!code && !(tokenHash && otpType)) return NextResponse.redirect(new URL("/login?error=missing_code", url.origin));

  const supabase = await createClient();
  if (!supabase) return NextResponse.redirect(new URL("/login?error=not_configured", url.origin));

  const result = code
    ? await supabase.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined)
    : tokenHash && otpType
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type: otpType })
      : null;
  if (!result?.data.session || result.error) {
    console.error("[Auth callback] Email verification failed", result?.error?.code ?? "no_session");
    const error = result?.error?.code === "otp_expired" ? "expired" : "link_failed";
    return NextResponse.redirect(new URL(`/login?error=${error}`, url.origin));
  }

  return NextResponse.redirect(new URL("/app?view=settings", url.origin), { headers: { "Cache-Control": "private, no-store" } });
}
