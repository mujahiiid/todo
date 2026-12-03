import { LoginForm } from "@/components/app/login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  const initialError = error === "not_configured"
    ? "Email sign-in is not configured yet."
    : error
      ? "That sign-in link could not be verified. Request a new link and open it on this device."
      : null;
  return <LoginForm initialError={initialError} />;
}
