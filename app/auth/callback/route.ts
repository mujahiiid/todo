import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const otpType = url.searchParams.get("type");
  const requestedNext = url.searchParams.get("next") ?? "/app";
  const next = requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/app";

  if (!code && !(tokenHash && otpType)) return NextResponse.redirect(new URL("/login?error=missing_code", url.origin));

  const supabase = await createClient();
  if (!supabase) return NextResponse.redirect(new URL("/login?error=not_configured", url.origin));

  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : await supabase.auth.verifyOtp({ token_hash: tokenHash!, type: otpType as EmailOtpType });
  if (error) {
    console.error("[Auth callback] Email verification failed", error.message);
    return NextResponse.redirect(new URL("/login?error=link_failed", url.origin));
  }

  return NextResponse.redirect(new URL(next, url.origin));
}
