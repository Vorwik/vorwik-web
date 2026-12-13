"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useBackend } from "@/components/BackendProvider";
import { VorwikLogo } from "@/components/VorwikLogo";

export default function SignupPersonPage() {
  const router = useRouter();
  const { signupPerson, verifyEmailPin, resendVerificationPin } = useBackend();

  const [step, setStep] = useState<"account" | "verify">("account");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const res = await signupPerson(fullName.trim(), cleanEmail, password);
      setEmail(cleanEmail);
      setNotice(res.message || `We sent a 6-digit verification PIN to ${cleanEmail}.`);
      setStep("verify");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create personal account");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await verifyEmailPin(email.trim(), pin.trim());
      if (res.needsHotelSetup) {
        router.push("/onboarding");
      } else {
        router.push("/overview");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid or expired 6-digit PIN");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setLoading(true);
    try {
      await resendVerificationPin(email.trim());
      setNotice(`Sent a fresh 6-digit verification PIN to ${email.trim()}. Check your inbox & spam folder.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend PIN");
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
        <Link href="/login" className="font-label text-label-md text-light-primary hover:underline">
          Already have an account? Sign in
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-lg rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-7 sm:p-9 shadow-sm space-y-6">
          {/* Clear 3-Step Flow Indicator */}
          <div className="flex items-center gap-2 text-xs font-mono">
            <span
              className={`rounded-full px-2.5 py-1 ${
                step === "account"
                  ? "bg-light-primary text-light-on-primary"
                  : "bg-success-container text-on-success-container"
              }`}
            >
              1. Personal Account
            </span>
            <span className="text-light-on-surface-variant">→</span>
            <span
              className={`rounded-full px-2.5 py-1 ${
                step === "verify"
                  ? "bg-light-primary text-light-on-primary"
                  : "bg-light-surface-container text-light-on-surface-variant"
              }`}
            >
              2. Email PIN
            </span>
            <span className="text-light-on-surface-variant">→</span>
            <span className="rounded-full bg-light-surface-container px-2.5 py-1 text-light-on-surface-variant">
              3. Hotel Setup
            </span>
          </div>

          {step === "account" ? (
            <>
              <div>
                <h1 className="font-headline text-headline-sm text-light-on-surface">
                  Create your VORWIK account
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                  First verify your personal account with a 6-digit email PIN — then set up your hotel workspace and start your 14-day free Pro trial.
                </p>
              </div>

              <form onSubmit={handleCreateAccount} className="space-y-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">Full Name</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    placeholder="e.g. Kasun Perera"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">Work Email</span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@yourhotel.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    Password (min 8 characters)
                  </span>
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Create a strong password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                  />
                </label>

                {error && (
                  <div className="rounded-md border border-light-error/30 bg-light-error-container/60 px-3 py-2.5 font-body text-body-sm text-light-on-error-container">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded bg-light-primary text-light-on-primary py-3 font-label text-label-md hover:opacity-95 transition-opacity disabled:opacity-60"
                >
                  {loading ? "Sending 6-Digit Email PIN..." : "Create Account & Send Verification PIN →"}
                </button>
              </form>
            </>
          ) : (
            <>
              <div>
                <h1 className="font-headline text-headline-sm text-light-on-surface">
                  Verify your email address
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                  Enter the 6-digit security PIN sent to <strong>{email}</strong> to unlock hotel setup.
                </p>
              </div>

              {notice && (
                <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-body-sm text-emerald-900">
                  {notice}
                </div>
              )}
              {error && (
                <div className="rounded-md border border-light-error/30 bg-light-error-container/60 px-3 py-2.5 text-body-sm text-light-on-error-container">
                  {error}
                </div>
              )}

              <form onSubmit={handleVerifyPin} className="space-y-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">6-Digit Verification PIN</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    autoFocus
                    placeholder="000000"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-4 py-3 text-center font-mono text-2xl tracking-[0.4em] text-light-on-surface focus:outline-none focus:border-light-primary"
                  />
                </label>

                <button
                  type="submit"
                  disabled={loading || pin.length !== 6}
                  className="w-full rounded bg-light-primary text-light-on-primary py-3 font-label text-label-md hover:opacity-95 transition-opacity disabled:opacity-60"
                >
                  {loading ? "Verifying PIN..." : "Verify Email & Set Up Hotel →"}
                </button>
              </form>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleResend}
                  className="font-label text-light-primary hover:underline disabled:opacity-50"
                >
                  Resend 6-digit PIN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep("account");
                    setError(null);
                  }}
                  className="text-light-on-surface-variant hover:underline"
                >
                  Use a different email
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
