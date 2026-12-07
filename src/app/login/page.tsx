"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useBackend } from "@/components/BackendProvider";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const nextPath = params.get("next") || "/overview";
  const { status, user, login, reloadProperties } = useBackend();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (status === "live" && user) {
      router.replace(nextPath);
    }
  }, [status, user, router, nextPath]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const signedIn = await login(email.trim(), password);
      if (signedIn.role === "Superadmin") {
        router.push("/superadmin");
        return;
      }
      const props = await reloadProperties();
      const firstProp = props[0];
      if (signedIn.role === "Owner" && firstProp && !firstProp.onboardingCompleted) {
        router.push("/onboarding");
      } else if (signedIn.role === "Housekeeping") {
        router.push("/housekeeping");
      } else {
        router.push(nextPath);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in. Check your credentials.");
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
          <span className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-label-md">
            V
          </span>
          <span className="font-headline text-title-md text-light-on-surface">VORWIK</span>
          <span className="rounded bg-light-secondary-container text-light-on-secondary-container px-1.5 py-0.5 font-mono text-mono-sm">
            PMS
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline font-body text-body-sm text-light-on-surface-variant">
            New property?
          </span>
          <Link
            href="/signup"
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low transition-colors"
          >
            Create Hotel Account
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-7 shadow-sm space-y-6">
          <div>
            <p className="font-mono text-mono-sm uppercase tracking-wider text-light-primary mb-1">
              Commercial Hospitality Cloud
            </p>
            <h1 className="font-headline text-headline-sm text-light-on-surface">
              Sign in to your property
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Access your live reservations, front desk, folios, and operations workspace.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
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

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Password</span>
              <input
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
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
              className="w-full rounded bg-light-primary text-light-on-primary py-2.5 font-label text-label-md hover:opacity-95 transition-opacity disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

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
              Create your hotel workspace →
            </Link>
          </p>
        </div>
      </main>

      <footer className="py-4 px-6 text-center font-body text-body-sm text-light-on-surface-variant border-t border-light-outline-variant">
        VORWIK PMS · Multi-Tenant Commercial Hotel Operations · Argon2id & Rotating HttpOnly Sessions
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
