import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  // Supabase can return to the Site URL when the callback is not allowlisted.
  if (searchParams.has("code") || searchParams.has("token_hash")) {
    const callback = new URL("/auth/callback", request.url);
    for (const key of ["code", "token_hash", "type", "sb_flow_id"]) {
      const value = searchParams.get(key);
      if (value) callback.searchParams.set(key, value);
    }
    return NextResponse.redirect(callback, { headers: { "Cache-Control": "private, no-store" } });
  }
  if (searchParams.has("error_code")) {
    const error = searchParams.get("error_code") === "otp_expired" ? "expired" : "link_failed";
    return NextResponse.redirect(new URL(`/login?error=${error}`, request.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/", "/app", "/login"] };
