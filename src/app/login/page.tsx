"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useBackend } from "@/components/BackendProvider";
import { VorwikLogo } from "@/components/VorwikLogo";

type AuthMode = "password" | "pin" | "forgot" | "verify_email";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const nextPath = params.get("next") || "/overview";
  const {
    status,
    user,
    properties,
    login,
    reloadProperties,
    requestSigninPin,
    verifySigninPin,
    requestPasswordReset,
    confirmPasswordReset,
    verifyEmailPin,
    resendVerificationPin,
  } = useBackend();

  const [mode, setMode] = useState<AuthMode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pinSent, setPinSent] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (status === "live" && user) {
      if (user.role === "Superadmin") {
        router.replace("/superadmin");
      } else if (properties.length === 0) {
        router.replace("/onboarding");
      } else {
        router.replace(nextPath);
      }
    }
  }, [status, user, properties.length, router, nextPath]);

  const routeAfterAuth = async (signedInRole: string, needsHotelSetup?: boolean) => {
    if (signedInRole === "Superadmin") {
      router.push("/superadmin");
      return;
    }
    const props = await reloadProperties();
    if (needsHotelSetup || props.length === 0) {
      router.push("/onboarding");
      return;
    }
    const firstProp = props[0];
    if (signedInRole === "Owner" && firstProp && !firstProp.onboardingCompleted) {
      router.push("/onboarding");
    } else if (signedInRole === "Housekeeping") {
      router.push("/housekeeping");
    } else {
      router.push(nextPath);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const signedIn = await login(email.trim(), password);
      await routeAfterAuth(signedIn.role);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to sign in. Check your credentials.";
      if (msg.includes("EMAIL_NOT_VERIFIED")) {
        setMode("verify_email");
        setPin("");
        setNotice(`Your email isn't verified yet. We sent a fresh 6-digit PIN to ${email.trim()}.`);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSendSigninPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      await requestSigninPin(email.trim());
      setPinSent(true);
      setNotice(`Sent a 6-digit sign-in PIN to ${email.trim()} (expires in 15 min).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send sign-in PIN");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySigninPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await verifySigninPin(email.trim(), pin.trim());
      await routeAfterAuth(res.user.role, res.needsHotelSetup);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid or expired 6-digit PIN");
    } finally {
      setLoading(false);
    }
  };

  const handleSendResetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      await requestPasswordReset(email.trim());
      setPinSent(true);
      setNotice(`If ${email.trim()} is registered, a 6-digit password reset PIN was sent.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reset PIN");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await confirmPasswordReset(email.trim(), pin.trim(), newPassword);
      setMode("password");
      setPassword("");
      setPin("");
      setNewPassword("");
      setPinSent(false);
      setNotice("Password updated! Sign in with your new password below.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyUnverifiedEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await verifyEmailPin(email.trim(), pin.trim());
      await routeAfterAuth(res.user.role, res.needsHotelSetup);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid or expired verification PIN");
    } finally {
      setLoading(false);
    }
  };

  const handleSandboxDemo = async () => {
    setError(null);
    setLoading(true);
    try {
      await login("elena.r@alderhouse.ch", "Vorvik2026!");
      router.push("/overview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sandbox demo temporarily unavailable.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-light-surface flex flex-col justify-between">
      <header className="h-16 px-6 lg:px-10 flex items-center justify-between border-b border-light-outline-variant bg-light-surface-container-lowest">
        <Link href="/" className="flex items-center gap-2.5">
          <VorwikLogo size={32} />
          <span className="font-headline text-title-md text-light-on-surface">VORWIK</span>
          <span className="rounded bg-light-secondary-container text-light-on-secondary-container px-1.5 py-0.5 font-mono text-mono-sm">
            PMS
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline font-body text-body-sm text-light-on-surface-variant">
            New here?
          </span>
          <Link
            href="/signup"
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low transition-colors"
          >
            Create Account
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-7 shadow-sm space-y-5">
          <div>
            <p className="font-mono text-mono-sm uppercase tracking-wider text-light-primary mb-1">
              Commercial Hospitality Cloud
            </p>
            <h1 className="font-headline text-headline-sm text-light-on-surface">
              {mode === "forgot"
                ? "Reset your password"
                : mode === "verify_email"
                  ? "Verify your email PIN"
                  : "Sign in to VORWIK"}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              {mode === "forgot"
                ? "Recover your account with a 6-digit email PIN."
                : mode === "verify_email"
                  ? "Enter the 6-digit PIN from your inbox to activate your account."
                  : "Sign in with your password or request a 6-digit Email PIN."}
            </p>
          </div>

          {(mode === "password" || mode === "pin") && (
            <div className="grid grid-cols-2 rounded-lg bg-light-surface-container-low p-1 border border-light-outline-variant">
              <button
                type="button"
                onClick={() => {
                  setMode("password");
                  setError(null);
                  setNotice(null);
                }}
                className={`rounded-md py-1.5 font-label text-label-sm transition-colors ${
                  mode === "password" ? "bg-light-primary text-light-on-primary" : "text-light-on-surface-variant"
                }`}
              >
                Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("pin");
                  setPinSent(false);
                  setPin("");
                  setError(null);
                  setNotice(null);
                }}
                className={`rounded-md py-1.5 font-label text-label-sm transition-colors ${
                  mode === "pin" ? "bg-light-primary text-light-on-primary" : "text-light-on-surface-variant"
                }`}
              >
                Email PIN (6-Digit)
              </button>
            </div>
          )}

          {notice && (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-body-sm text-emerald-900">
              {notice}
            </div>
          )}
          {error && (
            <div className="rounded-md border border-light-error/30 bg-light-error-container/60 px-3 py-2.5 font-body text-body-sm text-light-on-error-container">
              {error}
            </div>
          )}

          {mode === "password" && (
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Work Email</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="gm@yourhotel.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </label>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-light-on-surface">Password</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("forgot");
                      setPinSent(false);
                      setPin("");
                      setError(null);
                      setNotice(null);
                    }}
                    className="font-label text-label-sm text-light-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded bg-light-primary text-light-on-primary py-2.5 font-label text-label-md hover:opacity-95 transition-opacity disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Sign In"}
              </button>
            </form>
          )}

          {mode === "pin" && (
            <form onSubmit={pinSent ? handleVerifySigninPin : handleSendSigninPin} className="space-y-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Work Email</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="gm@yourhotel.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setPinSent(false);
                  }}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </label>

              {pinSent && (
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">6-Digit Sign-In PIN</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    autoFocus
                    placeholder="000000"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 text-center font-mono text-xl tracking-[0.35em]"
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={loading || (pinSent && pin.length !== 6)}
                className="w-full rounded bg-light-primary text-light-on-primary py-2.5 font-label text-label-md hover:opacity-95 transition-opacity disabled:opacity-60"
              >
                {loading ? "Please wait..." : pinSent ? "Verify 6-Digit PIN & Sign In →" : "Email Me a 6-Digit Sign-In PIN →"}
              </button>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={pinSent ? handleConfirmReset : handleSendResetPin} className="space-y-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Account Email</span>
                <input
                  type="email"
                  required
                  placeholder="gm@yourhotel.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-md"
                />
              </label>
              {pinSent && (
                <>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-light-on-surface">6-Digit Reset PIN</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      placeholder="000000"
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      className="rounded border border-light-outline-variant px-4 py-2.5 text-center font-mono text-xl tracking-[0.35em]"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-light-on-surface">New Password (min 8 chars)</span>
                    <input
                      type="password"
                      minLength={8}
                      required
                      placeholder="New strong password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-2.5 font-body text-body-md"
                    />
                  </label>
                </>
              )}
              <button
                type="submit"
                disabled={loading || (pinSent && pin.length !== 6)}
                className="w-full rounded bg-light-primary text-light-on-primary py-2.5 font-label text-label-md disabled:opacity-60"
              >
                {loading ? "Processing..." : pinSent ? "Reset Password →" : "Send 6-Digit Reset PIN →"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("password");
                  setError(null);
                  setNotice(null);
                }}
                className="w-full text-center text-xs font-label text-light-on-surface-variant hover:underline"
              >
                ← Back to Password Sign In
              </button>
            </form>
          )}

          {mode === "verify_email" && (
            <form onSubmit={handleVerifyUnverifiedEmail} className="space-y-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">6-Digit Verification PIN</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  autoFocus
                  placeholder="000000"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="rounded border border-light-outline-variant px-4 py-2.5 text-center font-mono text-xl tracking-[0.35em]"
                />
              </label>
              <button
                type="submit"
                disabled={loading || pin.length !== 6}
                className="w-full rounded bg-light-primary text-light-on-primary py-2.5 font-label text-label-md disabled:opacity-60"
              >
                {loading ? "Verifying..." : "Verify Email & Continue →"}
              </button>
              <div className="flex justify-between text-xs">
                <button
                  type="button"
                  onClick={async () => {
                    await resendVerificationPin(email.trim());
                    setNotice(`Resent 6-digit PIN to ${email.trim()}.`);
                  }}
                  className="text-light-primary font-label hover:underline"
                >
                  Resend PIN
                </button>
                <button
                  type="button"
                  onClick={() => setMode("password")}
                  className="text-light-on-surface-variant hover:underline"
                >
                  ← Back
                </button>
              </div>
            </form>
          )}

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-light-outline-variant" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-light-surface-container-lowest px-2 font-body text-body-sm text-light-on-surface-variant">
                or explore before setting up your hotel
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleSandboxDemo}
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container py-2.5 px-4 flex items-center justify-center gap-2 font-label text-label-md text-light-on-surface transition-colors disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">
              explore
            </span>
            Try Interactive Sandbox Demo (The Alder House)
          </button>

          <p className="text-center font-body text-body-sm text-light-on-surface-variant">
            Setting up a real hotel?{" "}
            <Link href="/signup" className="font-label text-light-primary hover:underline">
              Create your personal account first →
            </Link>
          </p>
        </div>
      </main>

      <footer className="py-4 px-6 text-center font-body text-body-sm text-light-on-surface-variant border-t border-light-outline-variant">
        VORWIK PMS · Multi-Tenant Commercial Hotel Operations · Argon2id &amp; 6-Digit PIN Security
      </footer>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-light-surface flex items-center justify-center font-body text-body-md text-light-on-surface-variant">
          Loading sign in...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
