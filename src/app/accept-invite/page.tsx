"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useBackend } from "@/components/BackendProvider";

function AcceptInviteForm() {
  const router = useRouter();
  const params = useSearchParams();
  const initialToken = params.get("token") || "";
  const { acceptInvite } = useBackend();

  const [token, setToken] = useState(initialToken);
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      const user = await acceptInvite(token.trim(), password, fullName.trim() || undefined);
      if (user.role === "Housekeeping") {
        router.push("/housekeeping");
      } else {
        router.push("/overview");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not accept staff invitation");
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
          <span className="font-headline text-title-md text-light-on-surface">VORWIK PMS</span>
        </Link>
        <Link href="/login" className="font-label text-label-md text-light-primary hover:underline">
          Back to Sign In
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-7 shadow-sm space-y-5">
          <div>
            <p className="font-mono text-mono-sm uppercase tracking-wider text-light-primary mb-1">
              Staff Onboarding
            </p>
            <h1 className="font-headline text-headline-sm text-light-on-surface">
              Activate your staff account
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Set a strong password to join your hotel&apos;s VORWIK PMS workspace.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!initialToken && (
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Invitation Token</span>
                <input
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste invite token from your manager"
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm text-light-on-surface"
                />
              </label>
            )}

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Full Name <span className="text-light-on-surface-variant font-body">(optional update)</span>
              </span>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Confirm your full name"
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">New Password (min 8 chars)</span>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Confirm Password</span>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface"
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
              className="w-full rounded bg-light-primary text-light-on-primary py-2.5 font-label text-label-md hover:opacity-95 disabled:opacity-60"
            >
              {loading ? "Activating..." : "Activate Account & Sign In"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-light-surface flex items-center justify-center font-body text-body-md text-light-on-surface-variant">
          Loading invitation...
        </div>
      }
    >
      <AcceptInviteForm />
    </Suspense>
  );
}
