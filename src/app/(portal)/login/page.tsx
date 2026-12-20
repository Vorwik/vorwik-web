"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MfaRequiredError, useBackend } from "@/components/BackendProvider";
import { PasswordStrengthMeter } from "@/components/StaffSecurityPanels";
import { VorwikLogo } from "@/components/VorwikLogo";
import { apiFetch } from "@/lib/api";
import { sanitizeInternalRedirect } from "@/lib/html";

type AuthMode = "password" | "mfa" | "forgot" | "verify_email" | "kiosk";

interface SetupTokenInfo {
  email: string;
  hotelLabel: string;
  packageName: string;
  used: boolean;
  expired: boolean;
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const nextPath = sanitizeInternalRedirect(params.get("next"), "/overview");
  const prefilledEmail = params.get("email") || "";
  const setupToken = params.get("setup_token") || "";
  const {
    status,
    user,
    properties,
    propertiesReady,
    login,
    verify2faLogin,
    kioskLogin,
    reloadProperties,
    requestPasswordReset,
    confirmPasswordReset,
    verifyEmailPin,
    resendVerificationPin,
  } = useBackend();

  const [mode, setMode] = useState<AuthMode>("password");
  const [email, setEmail] = useState(prefilledEmail);
  const [setupTokenInfo, setSetupTokenInfo] = useState<SetupTokenInfo | null>(null);
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [hotelCode, setHotelCode] = useState("");
  const [staffCode, setStaffCode] = useState("");
  const [kioskPin, setKioskPin] = useState("");
  const [mfaChallengeToken, setMfaChallengeToken] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [pinSent, setPinSent] = useState(false);
  const [notice, setNotice] = useState<string | null>(
    prefilledEmail ? "Sign in with your email and the temporary password shared by VORWIK Admin." : null
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!setupToken.trim()) return;
    let active = true;
    apiFetch<SetupTokenInfo>(`/auth/setup-token-info?token=${encodeURIComponent(setupToken.trim())}`)
      .then((info) => {
        if (!active) return;
        setSetupTokenInfo(info);
        setEmail(info.email);
        if (info.used) {
          setError("This first sign-in link has already been used. Sign in normally or request a new link from VORWIK Admin.");
        } else if (info.expired) {
          setError("This first sign-in link has expired. Ask VORWIK Admin to send a fresh link.");
        } else {
          setNotice(
            `Exclusive First Sign-In Link for ${info.hotelLabel} (${info.packageName}). Enter the password given by your VORWIK administrator.`
          );
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "This first sign-in link is invalid.");
        }
      });
    return () => {
      active = false;
    };
  }, [setupToken]);

  useEffect(() => {
    if (status === "live" && user && propertiesReady) {
      if (user.role === "Superadmin") {
        router.replace("/superadmin");
      } else if (properties.length === 0) {
        router.replace("/onboarding");
      } else {
        router.replace(nextPath);
      }
    }
  }, [status, user, propertiesReady, properties.length, router, nextPath]);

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
    } else if (signedInRole === "Housekeeping" || signedInRole === "Maintenance") {
      router.push("/housekeeping");
    } else if (signedInRole === "Kitchen / Chef") {
      router.push("/kitchen");
    } else {
      router.push(nextPath);
    }
  };

  const handleKioskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const signedIn = await kioskLogin(hotelCode.trim(), staffCode.trim(), kioskPin.trim());
      await routeAfterAuth(signedIn.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid Hotel Code, Staff ID, or Kiosk PIN.");
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const signedIn = await login(email.trim(), password, setupToken.trim() || undefined);
      await routeAfterAuth(signedIn.role);
    } catch (err) {
      if (err instanceof MfaRequiredError) {
        setMfaChallengeToken(err.mfaChallengeToken);
        setMfaCode("");
        setMode("mfa");
        setNotice("Enter the 6-digit code from your authenticator app or a recovery code.");
        return;
      }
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

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const signedIn = await verify2faLogin(mfaChallengeToken, mfaCode.trim());
      await routeAfterAuth(signedIn.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid 2FA or recovery code.");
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
        <Link
          href="/"
          className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low transition-colors"
        >
          ← Back to Home
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-7 shadow-sm space-y-5">
          <div>
            <p className="font-mono text-mono-sm uppercase tracking-wider text-light-primary mb-1">
              Commercial Hospitality Cloud
            </p>
            <h1 className="font-headline text-headline-sm text-light-on-surface">
              {mode === "mfa"
                ? "Two-Factor Verification"
                : mode === "forgot"
                  ? "Reset your password"
                  : mode === "verify_email"
                    ? "Verify your email PIN"
                    : mode === "kiosk"
                      ? "Frontline Staff Kiosk PIN"
                      : setupToken
                        ? "Exclusive First Sign-In"
                        : "Sign in to VORWIK"}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              {mode === "mfa"
                ? "Confirm your identity using Google Authenticator, Authy, or a recovery code."
                : mode === "forgot"
                  ? "Recover your account with a 6-digit email PIN."
                  : mode === "verify_email"
                    ? "Enter the 6-digit PIN from your inbox to activate your account."
                    : mode === "kiosk"
                      ? "No email needed — enter your Hotel Access Code, Staff ID, and shift PIN."
                      : setupToken
                        ? "Locked to your registered hotel email and password."
                        : "Sign in with your work email and password."}
            </p>
          </div>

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
                <span className="font-label text-label-md text-light-on-surface">
                  Work Email {setupTokenInfo && !setupTokenInfo.used && !setupTokenInfo.expired ? "(Locked to Invite)" : ""}
                </span>
                <input
                  type="email"
                  required
                  readOnly={Boolean(setupTokenInfo && !setupTokenInfo.used && !setupTokenInfo.expired)}
                  autoComplete="email"
                  placeholder="gm@yourhotel.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`rounded border border-light-outline-variant px-3 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary ${
                    setupTokenInfo && !setupTokenInfo.used && !setupTokenInfo.expired
                      ? "bg-light-surface-container text-light-on-surface-variant cursor-not-allowed"
                      : "bg-light-surface-container-lowest"
                  }`}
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

              <button
                type="button"
                onClick={() => {
                  setMode("kiosk");
                  setError(null);
                  setNotice(null);
                }}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container py-2 px-3 font-label text-label-sm text-light-on-surface flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[17px] text-light-primary" aria-hidden="true">
                  badge
                </span>
                Frontline Staff? Sign in with Kiosk PIN (No Email)
              </button>
            </form>
          )}

          {mode === "mfa" && (
            <form onSubmit={handleMfaSubmit} className="space-y-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">6-Digit Code or Recovery Code</span>
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={16}
                  placeholder="123456"
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\s+/g, "").toUpperCase())}
                  className="rounded border border-light-outline-variant px-4 py-2.5 text-center font-mono text-xl tracking-[0.28em]"
                />
              </label>
              <button
                type="submit"
                disabled={loading || mfaCode.trim().length < 6}
                className="w-full rounded bg-light-primary text-light-on-primary py-2.5 font-label text-label-md disabled:opacity-60"
              >
                {loading ? "Verifying..." : "Verify & Sign In →"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("password");
                  setMfaChallengeToken("");
                  setMfaCode("");
                  setError(null);
                }}
                className="w-full text-center text-xs font-label text-light-on-surface-variant hover:underline"
              >
                ← Back to Sign In
              </button>
            </form>
          )}

          {mode === "kiosk" && (
            <form onSubmit={handleKioskSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-light-on-surface">Hotel Access Code</span>
                  <input
                    type="text"
                    required
                    placeholder="VORWIK-1A2B"
                    value={hotelCode}
                    onChange={(e) => setHotelCode(e.target.value.toUpperCase())}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-mono text-body-sm uppercase"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-light-on-surface">Staff ID</span>
                  <input
                    type="text"
                    required
                    placeholder="KP-02"
                    value={staffCode}
                    onChange={(e) => setStaffCode(e.target.value.toUpperCase())}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2.5 font-mono text-body-sm uppercase"
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">4–6 Digit Shift PIN</span>
                <input
                  type="password"
                  inputMode="numeric"
                  minLength={4}
                  maxLength={6}
                  required
                  placeholder="••••"
                  value={kioskPin}
                  onChange={(e) => setKioskPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="rounded border border-light-outline-variant px-4 py-2.5 text-center font-mono text-xl tracking-[0.4em]"
                />
              </label>
              <button
                type="submit"
                disabled={loading || kioskPin.length < 4}
                className="w-full rounded bg-light-primary text-light-on-primary py-2.5 font-label text-label-md disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Clock In & Open Shift View →"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("password");
                  setError(null);
                }}
                className="w-full text-center text-xs font-label text-light-on-surface-variant hover:underline"
              >
                ← Back to Email &amp; Password Sign In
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
                    <PasswordStrengthMeter password={newPassword} />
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

        </div>
      </main>

      <footer className="py-4 px-6 text-center font-body text-body-sm text-light-on-surface-variant border-t border-light-outline-variant">
        VORWIK PMS · Multi-Tenant Commercial Hotel Operations · Role-Based Access &amp; Audit Security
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
