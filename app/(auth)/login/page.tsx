import Image from "next/image";
import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";
import { isSupabaseConfigured } from "@/lib/auth/context";
import delaroLogo from "./delaro-lockup.png";

const loginErrors: Record<string, string> = {
  invalid_link:
    "This authentication link is malformed. Request a new password-reset or sign-in email below.",
  expired_link:
    "This authentication link expired or has already been used. Request a new one below.",
  unavailable: "Sign-in is temporarily unavailable. Please try again later.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;
  const onboarding = next === "onboarding";
  const demoMode = !isSupabaseConfigured();
  return (
    <main className="auth-page">
      <div className="auth-panel">
        <a
          href="https://delaro-systems-website.vercel.app/"
          className="auth-brand login-logo"
        >
          <Image
            src={delaroLogo}
            alt="Delaro Systems"
            width={213}
            height={45}
            priority
          />
        </a>
        <div className="auth-copy">
          <p className="eyebrow">Client workspace</p>
          <h1>{onboarding ? "Client onboarding" : "Welcome back."}</h1>
          <p>
            {onboarding
              ? "Sign in to open your team’s workspace. First visit? Use the link in your invitation email to set a password first."
              : "Sign in to see your team’s workflows, results and files."}
          </p>
        </div>
        <div className="legal-links">
          <a href="https://delaro-systems-website.vercel.app/onboarding">
            New to Delaro? See how to get started →
          </a>
        </div>
        {error && loginErrors[error] && (
          <p className="auth-message" role="alert">
            {loginErrors[error]}
          </p>
        )}
        {demoMode ? (
          <div className="demo-notice">
            <strong>Demo workspace</strong>
            <span>
              Explore the client view with illustrative work. Results stay
              pending until verified.
            </span>
            <Link
              href={onboarding ? "/onboarding" : "/overview"}
              className="auth-button"
            >
              Enter workspace <span>→</span>
            </Link>
          </div>
        ) : (
          <LoginForm onboarding={onboarding} />
        )}
        <div className="legal-links">
          <Link href="/legal">Privacy notice</Link>
        </div>
        <p className="auth-footnote">
          Need access? Contact your Delaro account owner.
        </p>
      </div>
      <div className="auth-aside">
        <div className="linear-horizon auth-horizon">
          <span>SEE → IMPROVE → SHARE</span>
        </div>
        <p>
          Good work is easier to lead when everyone can see what happens next.
        </p>
      </div>
    </main>
  );
}
