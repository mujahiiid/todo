import { LoginForm } from "@/components/app/login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  const initialError = error === "not_configured"
    ? "Email sign-in is not configured yet."
    : error === "missing_code"
      ? "This email link is missing its verification details. Request a new link."
      : error === "expired"
        ? "This link has expired or was already used. Request a fresh link."
      : error === "link_failed"
        ? "This link may be expired, already used, or opened in a different browser. Request a fresh link and open it in the same browser where you asked for it."
        : null;
  return <LoginForm initialError={initialError} />;
}
