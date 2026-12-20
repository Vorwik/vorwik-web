"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useBackend } from "@/components/BackendProvider";
import { PasswordStrengthMeter } from "@/components/StaffSecurityPanels";
import { VorwikLogo } from "@/components/VorwikLogo";
import { apiFetch } from "@/lib/api";

interface InviteInfo {
  email: string;
  fullName: string;
  role: string;
  hotelName: string;
  alreadyHasAccount: boolean;
  expired: boolean;
  accepted: boolean;
}

function AcceptInviteForm() {
  const router = useRouter();
  const params = useSearchParams();
  const initialToken = params.get("token") || "";
  const { acceptInvite } = useBackend();

  const [token, setToken] = useState(initialToken);
  const [inviteInfo, setInviteInfo] = useState<InviteInfo | null>(null);
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token.trim() || token.trim().length < 12) return;
    let active = true;
    apiFetch<InviteInfo>(`/auth/invite-info?token=${encodeURIComponent(token.trim())}`)
      .then((info) => {
        if (!active) return;
        setInviteInfo(info);
        if (!fullName && info.fullName) setFullName(info.fullName);
      })
      .catch(() => {
        // leave manual fallback
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!inviteInfo?.alreadyHasAccount && password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      const user = await acceptInvite(
        token.trim(),
        inviteInfo?.alreadyHasAccount ? undefined : password,
        fullName.trim() || undefined
      );
      if (user.role === "Housekeeping" || user.role === "Maintenance") {
        router.push("/housekeeping");
      } else if (user.role === "Kitchen / Chef") {
        router.push("/kitchen");
      } else {
        router.push("/overview");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not accept staff invitation");
    } finally {
      setLoading(false);
    }
  };

  const existingAccount = Boolean(inviteInfo?.alreadyHasAccount);

  return (
    <div className="min-h-screen bg-light-surface flex flex-col justify-between">
      <header className="h-16 px-6 lg:px-10 flex items-center justify-between border-b border-light-outline-variant bg-light-surface-container-lowest">
        <Link href="/" className="flex items-center gap-2.5">
          <VorwikLogo size={32} />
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
              {existingAccount ? `Join ${inviteInfo?.hotelName}` : "Activate your staff account"}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              {existingAccount
                ? `You've been invited as ${inviteInfo?.role}. Your existing VORWIK login & password remain unchanged.`
                : inviteInfo
                  ? `Set a password to join ${inviteInfo.hotelName} as ${inviteInfo.role}.`
                  : "Set a strong password to join your hotel's VORWIK PMS workspace."}
            </p>
          </div>

          {existingAccount && inviteInfo && (
            <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-body-sm text-emerald-950">
              Verified account detected: <span className="font-mono font-semibold">{inviteInfo.email}</span>. You can
              switch between hotels anytime from your sidebar switcher.
            </div>
          )}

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

            {!existingAccount && (
              <>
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
                  <PasswordStrengthMeter password={password} />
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
              </>
            )}

            {error && (
              <div className="rounded-md border border-light-error/30 bg-light-error-container/60 px-3 py-2.5 font-body text-body-sm text-light-on-error-container">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || Boolean(inviteInfo?.expired) || Boolean(inviteInfo?.accepted)}
              className="w-full rounded bg-light-primary text-light-on-primary py-2.5 font-label text-label-md hover:opacity-95 disabled:opacity-60"
            >
              {loading
                ? "Joining Workspace..."
                : existingAccount
                  ? `Accept & Join ${inviteInfo?.hotelName} →`
                  : "Activate Account & Sign In"}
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
