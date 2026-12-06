"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { accountStorageKey, legacyStorageKey, parseStoredSnapshot, pendingMergeKey } from "@/lib/state-storage";
import type { AuthError } from "@supabase/supabase-js";

function readableAuthError(error: AuthError) {
  const details = `${error.name} ${error.message}`.toLowerCase();
  if (error.code === "over_email_send_rate_limit" || details.includes("email rate limit")) {
    return "The email sending limit was reached. Check your inbox for the latest link or try again later.";
  }
  if (error.code === "email_address_not_authorized" || details.includes("email address not authorized")) {
    return "Supabase’s built-in email sender only sends to project team members. Configure custom SMTP to send links to other addresses.";
  }
  return error.message;
}

export function LoginForm({ initialError }: { initialError: string | null }) {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialError);

  async function sendLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setError(null);

    const supabase = createClient();
    if (!supabase) {
      setError("Sync is not configured yet. Please try again later.");
      setSending(false);
      return;
    }

    try {
      await requestLink(supabase);
    } catch {
      setError("Could not request a link. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  async function requestLink(supabase: NonNullable<ReturnType<typeof createClient>>) {
    const emailRedirectTo = `${window.location.origin}/auth/callback`;
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      setError(readableAuthError(sessionError));
      return;
    }
    const address = email.trim().toLowerCase();
    let requestError: AuthError | null;
    if (session?.user.is_anonymous) {
      const { error: linkError } = await supabase.auth.updateUser({ email: address }, { emailRedirectTo });
      if (!linkError) {
        setSentTo(address);
        return;
      }

      const emailAlreadyInUse = linkError.code === "email_exists" || linkError.code === "user_already_exists" || /already|registered|exists/i.test(linkError.message);
      const linkingUnavailable = linkError.code === "manual_linking_disabled" || /manual.*link|linking.*disabled|identity.*disabled/i.test(linkError.message);
      if (emailAlreadyInUse || linkingUnavailable) {
        const currentState = parseStoredSnapshot(localStorage.getItem(accountStorageKey(session.user.id)))
          ?? parseStoredSnapshot(localStorage.getItem(legacyStorageKey));
        const { error: signInError } = await supabase.auth.signInWithOtp({
          email: address,
          options: { emailRedirectTo, shouldCreateUser: !emailAlreadyInUse },
        });
        if (!signInError && currentState && (currentState.state.pages.length || currentState.state.logs.length)) {
          localStorage.setItem(pendingMergeKey(address), JSON.stringify(currentState));
        }
        requestError = signInError;
      } else {
        requestError = linkError;
      }
    } else {
      const { error: signInError } = await supabase.auth.signInWithOtp({
        email: address,
        options: { emailRedirectTo },
      });
      requestError = signInError;
    }

    if (requestError) setError(readableAuthError(requestError));
    else setSentTo(address);
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-5 py-12 text-foreground">
      <div className="w-full max-w-md">
        <Link href="/app" className="mb-10 inline-flex items-center gap-2 text-sm text-subtle hover:text-foreground">
          <ArrowLeft className="size-4" /> Back to Wateera
        </Link>
        <div className="rounded-3xl border border-ink/[.08] bg-ink/[.02] p-7 sm:p-9">
          <div className="mb-6 grid size-12 place-items-center rounded-2xl bg-lime-300/10 text-accent-ink"><Mail className="size-5" /></div>
          {sentTo ? (
            <>
              <div className="mb-4 grid size-10 place-items-center rounded-full bg-lime-300/10 text-accent-ink"><Check className="size-5" /></div>
              <h1 className="text-2xl font-semibold">Check your email</h1>
              <p role="status" className="mt-3 text-sm leading-6 text-muted">We sent a link to <span className="text-secondary">{sentTo}</span>. Open the newest link in the same browser where you requested it.</p>
              <button type="button" onClick={() => setSentTo(null)} className="mt-6 text-sm text-accent-ink hover:text-positive-ink">Back to email entry</button>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-semibold">Sync across your devices</h1>
              <p className="mt-3 text-sm leading-6 text-muted">Enter the same email on your laptop and phone. We’ll email you a secure sign-in link. No password needed.</p>
              <form onSubmit={sendLink} className="mt-7 space-y-4">
                <label htmlFor="email" className="block text-sm text-secondary">Email address</label>
                <input id="email" name="email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" className="min-h-12 w-full rounded-xl border border-ink/10 bg-ink/5 px-4 text-sm text-foreground outline-none placeholder:text-subtle focus:border-lime-300/60" />
                {error && <p role="alert" className="text-sm text-danger-ink">{error}</p>}
                <Button type="submit" className="w-full" disabled={sending}>{sending ? "Sending link…" : "Email me a sign-in link"}</Button>
              </form>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
