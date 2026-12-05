"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { parseStoredSnapshot } from "@/lib/state-storage";

const storageKey = "ritual-app-v1";
const pendingAccountMergeKey = "ritual-pending-account-merge-v1";

function readableAuthError(error: Error) {
  const details = `${error.name} ${error.message}`.toLowerCase();
  if (details.includes("over_email_send_rate_limit") || details.includes("email rate limit")) {
    return "Supabase’s built-in email sender is limited to 2 emails per hour for this whole project. Wait for the limit to reset, or configure custom SMTP.";
  }
  if (details.includes("email_address_not_authorized") || details.includes("email address not authorized")) {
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

    const emailRedirectTo = `${window.location.origin}/auth/callback`;
    const { data: { session } } = await supabase.auth.getSession();
    let requestError: Error | null = null;

    if (session?.user.is_anonymous) {
      const { error: linkError } = await supabase.auth.updateUser({ email: email.trim() }, { emailRedirectTo });
      if (!linkError) {
        setSentTo(email.trim());
        setSending(false);
        return;
      }

      const emailAlreadyInUse = /already|registered|exists/i.test(linkError.message);
      const linkingUnavailable = /manual.*link|linking.*disabled|identity.*disabled/i.test(linkError.message);
      if (emailAlreadyInUse || linkingUnavailable) {
        const currentState = parseStoredSnapshot(localStorage.getItem(storageKey));
        if (currentState) localStorage.setItem(pendingAccountMergeKey, JSON.stringify(currentState));
        const { error: signInError } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo, shouldCreateUser: !emailAlreadyInUse },
        });
        if (signInError) {
          localStorage.removeItem(pendingAccountMergeKey);
          requestError = signInError;
        } else {
          setSentTo(email.trim());
          setSending(false);
          return;
        }
      } else {
        requestError = linkError;
      }
    } else {
      const { error: signInError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo },
      });
      requestError = signInError;
    }

    if (requestError) setError(readableAuthError(requestError));
    else setSentTo(email.trim());
    setSending(false);
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-[#0a0a0b] px-5 py-12 text-zinc-100">
      <div className="w-full max-w-md">
        <Link href="/app" className="mb-10 inline-flex items-center gap-2 text-sm text-zinc-500 hover:text-white">
          <ArrowLeft className="size-4" /> Back to Ritual
        </Link>
        <div className="rounded-3xl border border-white/[.08] bg-white/[.02] p-7 sm:p-9">
          <div className="mb-6 grid size-12 place-items-center rounded-2xl bg-lime-300/10 text-lime-300"><Mail className="size-5" /></div>
          {sentTo ? (
            <>
              <div className="mb-4 grid size-10 place-items-center rounded-full bg-lime-300/10 text-lime-300"><Check className="size-5" /></div>
              <h1 className="text-2xl font-semibold">Check your email</h1>
              <p className="mt-3 text-sm leading-6 text-zinc-400">We sent a sign-in link to <span className="text-zinc-200">{sentTo}</span>. Open it on this device to connect your Ritual data.</p>
              <button type="button" onClick={() => setSentTo(null)} className="mt-6 text-sm text-lime-300 hover:text-lime-200">Use another email</button>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-semibold">Sync across your devices</h1>
              <p className="mt-3 text-sm leading-6 text-zinc-400">Enter the same email on your laptop and phone. We’ll email you a secure sign-in link. No password needed.</p>
              <form onSubmit={sendLink} className="mt-7 space-y-4">
                <label htmlFor="email" className="block text-sm text-zinc-300">Email address</label>
                <input id="email" name="email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" className="min-h-12 w-full rounded-xl border border-white/10 bg-black/20 px-4 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-lime-300/60" />
                {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
                <Button type="submit" className="w-full" disabled={sending}>{sending ? "Sending link…" : "Email me a sign-in link"}</Button>
              </form>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
