"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useBackend } from "@/components/BackendProvider";
import { apiFetch } from "@/lib/api";
import { buildSalesWhatsappUrl, fetchSalesConfig, invalidateSalesConfigCache } from "@/lib/salesWhatsapp";

interface OverviewData {
  platform: {
    totalOrganizations: number;
    totalProperties: number;
    totalRooms: number;
    totalReservations: number;
    grossBookingVolume: number;
    activePaidOrgs: number;
    trialOrgs: number;
    suspendedOrgs: number;
    estimatedMrrUsd: number;
    openInquiries: number;
  };
  website: {
    windowDays: number;
    pageviews: number;
    uniqueSessions: number;
    signups: number;
    inquiries: number;
    demoClicks: number;
    leadConversionPct: number;
    topPages: Array<{ path: string; views: number }>;
    topReferrers: Array<{ source: string; views: number }>;
    devices: Array<{ device: string; views: number }>;
    dailyTrend: Array<{ date: string; pageviews: number; signups: number; inquiries: number }>;
  };
}

interface BillingPackage {
  id: string;
  code: string;
  name: string;
  tagline: string;
  monthlyPriceUsd: number;
  maxProperties: number;
  maxRooms: number;
  maxStaff: number;
  features: Record<string, boolean>;
  isPublic: boolean;
}

interface TenantOrg {
  organizationId: string;
  hotelName: string;
  slug: string;
  location: string;
  currencyCode: string;
  ownerEmail: string;
  ownerName?: string;
  setupCompleted?: boolean;
  isDemoSandbox: boolean;
  propertiesCount: number;
  roomsUsed: number;
  staffUsed: number;
  bookingsCount: number;
  packageCode: string;
  packageName: string;
  status: string;
  monthlyPriceUsd: number;
  customMonthlyPrice: number | null;
  customMaxProperties: number | null;
  customMaxRooms: number | null;
  customMaxStaff: number | null;
  effectiveMaxRooms: number;
  trialEndsAt: string | null;
  billingNotes: string;
  joinedAt: string | null;
}

interface SalesInquiry {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  hotelName: string;
  country: string;
  roomsCount: number;
  requestedPackage: string;
  message: string;
  sourcePage: string;
  status: string;
  internalNotes: string;
  createdAt: string | null;
}

type AdminTab = "analytics" | "tenants" | "packages" | "inquiries" | "security";

export default function SuperadminPage() {
  const router = useRouter();
  const { user, status: authStatus, impersonateTenant, logout } = useBackend();
  const isSuperadmin = user?.role === "Superadmin";

  const [tab, setTab] = useState<AdminTab>("analytics");
  const [days, setDays] = useState(30);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [packages, setPackages] = useState<BillingPackage[]>([]);
  const [featureCatalog, setFeatureCatalog] = useState<Record<string, string>>({});
  const [tenants, setTenants] = useState<TenantOrg[]>([]);
  const [inquiries, setInquiries] = useState<SalesInquiry[]>([]);

  const [tenantSearch, setTenantSearch] = useState("");
  const [editingTenant, setEditingTenant] = useState<TenantOrg | null>(null);
  const [tPkg, setTPkg] = useState("pro");
  const [tStatus, setTStatus] = useState("Active");
  const [tPrice, setTPrice] = useState("");
  const [tMaxRooms, setTMaxRooms] = useState("");
  const [tMaxProps, setTMaxProps] = useState("");
  const [tMaxStaff, setTMaxStaff] = useState("");
  const [tNotes, setTNotes] = useState("");

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [salesWaNumber, setSalesWaNumber] = useState("+94743679332");
  const [salesWaPrompt, setSalesWaPrompt] = useState(
    "Hi VORWIK team! I would like to talk to sales about VORWIK PMS ({package}) for {hotel} ({rooms} rooms)."
  );
  const [secCurrentPassword, setSecCurrentPassword] = useState("");
  const [secNewEmail, setSecNewEmail] = useState("");
  const [secNewPassword, setSecNewPassword] = useState("");
  const [secConfirmPassword, setSecConfirmPassword] = useState("");

  // Hotel Provisioning (Register Hotel + Issue Sign-In Link & Password)
  const [provisionOpen, setProvisionOpen] = useState(false);
  const [pOwnerName, setPOwnerName] = useState("");
  const [pOwnerEmail, setPOwnerEmail] = useState("");
  const [pHotelLabel, setPHotelLabel] = useState("");
  const [pPkg, setPPkg] = useState("pro");
  const [pStatus, setPStatus] = useState("Active");
  const [pMaxRooms, setPMaxRooms] = useState("");
  const [pMaxProps, setPMaxProps] = useState("");
  const [pPrice, setPPrice] = useState("");
  const [pNotes, setPNotes] = useState("");
  const [pTempPassword, setPTempPassword] = useState("");
  const [pSendLinkEmail, setPSendLinkEmail] = useState(true);
  const [pIncludePwEmail, setPIncludePwEmail] = useState(false);
  const [pInquiryId, setPInquiryId] = useState<string | null>(null);
  const [issuedCreds, setIssuedCreds] = useState<{
    hotelLabel: string;
    ownerEmail: string;
    temporaryPassword?: string;
    signInLink: string;
    emailSentLabel?: string;
  } | null>(null);

  const loadAll = useCallback(async () => {
    if (authStatus !== "live" || !isSuperadmin) return;
    setError(null);
    try {
      const [ov, pkgRes, tList, inqList, scfg] = await Promise.all([
        apiFetch<OverviewData>(`/superadmin/overview?days=${days}`),
        apiFetch<{ featureCatalog: Record<string, string>; packages: BillingPackage[] }>("/superadmin/packages"),
        apiFetch<TenantOrg[]>("/superadmin/tenants"),
        apiFetch<SalesInquiry[]>("/superadmin/inquiries"),
        fetchSalesConfig(true),
      ]);
      setOverview(ov);
      setFeatureCatalog(pkgRes.featureCatalog || {});
      setPackages(pkgRes.packages || []);
      setTenants(tList);
      setInquiries(inqList);
      setSalesWaNumber(scfg.whatsappNumber);
      setSalesWaPrompt(scfg.defaultPrompt);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Superadmin data");
    }
  }, [authStatus, isSuperadmin, days]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (user?.email && !secNewEmail) {
      setSecNewEmail(user.email);
    }
  }, [user?.email, secNewEmail]);

  const filteredTenants = useMemo(() => {
    const q = tenantSearch.trim().toLowerCase();
    if (!q) return tenants;
    return tenants.filter(
      (t) =>
        t.hotelName.toLowerCase().includes(q) ||
        t.ownerEmail.toLowerCase().includes(q) ||
        t.packageCode.toLowerCase().includes(q) ||
        t.status.toLowerCase().includes(q)
    );
  }, [tenants, tenantSearch]);

  const openTenantEditor = (t: TenantOrg) => {
    setEditingTenant(t);
    setTPkg(t.packageCode);
    setTStatus(t.status);
    setTPrice(t.customMonthlyPrice !== null ? String(t.customMonthlyPrice) : "");
    setTMaxRooms(t.customMaxRooms !== null ? String(t.customMaxRooms) : "");
    setTMaxProps(t.customMaxProperties !== null ? String(t.customMaxProperties) : "");
    setTMaxStaff(t.customMaxStaff !== null ? String(t.customMaxStaff) : "");
    setTNotes(t.billingNotes || "");
  };

  const handleSaveTenantSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTenant) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/superadmin/tenants/${editingTenant.organizationId}/subscription`, {
        method: "PUT",
        body: JSON.stringify({
          packageCode: tPkg,
          status: tStatus,
          customMonthlyPrice: tPrice.trim() ? Number(tPrice) : null,
          customMaxRooms: tMaxRooms.trim() ? Number(tMaxRooms) : null,
          customMaxProperties: tMaxProps.trim() ? Number(tMaxProps) : null,
          customMaxStaff: tMaxStaff.trim() ? Number(tMaxStaff) : null,
          billingNotes: tNotes.trim(),
        }),
      });
      setEditingTenant(null);
      await loadAll();
      setNotice(`Updated subscription for ${editingTenant.hotelName} → ${tPkg.toUpperCase()} (${tStatus}). Entitlements refreshed live!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update tenant subscription");
    } finally {
      setBusy(false);
    }
  };

  const handleSavePackage = async (pkg: BillingPackage) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/superadmin/packages/${pkg.code}`, {
        method: "PUT",
        body: JSON.stringify({
          name: pkg.name,
          tagline: pkg.tagline,
          monthlyPriceUsd: pkg.monthlyPriceUsd,
          maxProperties: pkg.maxProperties,
          maxRooms: pkg.maxRooms,
          maxStaff: pkg.maxStaff,
          features: pkg.features,
          isPublic: pkg.isPublic,
        }),
      });
      await loadAll();
      setNotice(`Saved "${pkg.name}" package limits & capability flags live across all tenants & /pricing!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save package");
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateInquiry = async (inq: SalesInquiry, nextStatus: string) => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/superadmin/inquiries/${inq.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus, internalNotes: inq.internalNotes }),
      });
      await loadAll();
      setNotice(`Marked inquiry from ${inq.fullName} as ${nextStatus}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update inquiry");
    } finally {
      setBusy(false);
    }
  };

  const openProvisionFromInquiry = (inq: SalesInquiry) => {
    setTab("tenants");
    setProvisionOpen(true);
    setPOwnerName(inq.fullName || "");
    setPOwnerEmail(inq.email || "");
    setPHotelLabel(inq.hotelName || "Pending First-Login Setup");
    setPPkg((inq.requestedPackage || "pro").toLowerCase());
    setPStatus("Active");
    setPMaxRooms(inq.roomsCount > 0 ? String(inq.roomsCount) : "");
    setPMaxProps("");
    setPPrice("");
    setPNotes(`Approved from Inquiry · ${inq.country || ""} ${inq.phone || ""}`.trim());
    setPTempPassword("");
    setPSendLinkEmail(true);
    setPIncludePwEmail(false);
    setPInquiryId(inq.id);
    setError(null);
  };

  const handleProvisionHotel = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{
        organizationId: string;
        ownerEmail: string;
        hotelLabel: string;
        temporaryPassword: string;
        signInLink: string;
        emailDelivery?: { sent?: boolean; mode?: string };
      }>("/superadmin/tenants/provision", {
        method: "POST",
        body: JSON.stringify({
          ownerFullName: pOwnerName.trim(),
          ownerEmail: pOwnerEmail.trim().toLowerCase(),
          hotelLabel: pHotelLabel.trim() || "Pending First-Login Setup",
          packageCode: pPkg,
          status: pStatus,
          customMaxRooms: pMaxRooms.trim() ? Number(pMaxRooms) : null,
          customMaxProperties: pMaxProps.trim() ? Number(pMaxProps) : null,
          customMonthlyPrice: pPrice.trim() ? Number(pPrice) : null,
          billingNotes: pNotes.trim(),
          temporaryPassword: pTempPassword.trim() || undefined,
          sendSignInLinkEmail: pSendLinkEmail,
          includePasswordInEmail: pIncludePwEmail,
          inquiryId: pInquiryId,
        }),
      });
      setIssuedCreds({
        hotelLabel: res.hotelLabel,
        ownerEmail: res.ownerEmail,
        temporaryPassword: res.temporaryPassword,
        signInLink: res.signInLink,
        emailSentLabel: pSendLinkEmail
          ? res.emailDelivery?.sent
            ? "Sign-In link emailed via Gmail SMTP"
            : `Email status: ${res.emailDelivery?.mode || "queued"}`
          : "Not emailed (manual share)",
      });
      setProvisionOpen(false);
      setPOwnerName("");
      setPOwnerEmail("");
      setPHotelLabel("");
      setPTempPassword("");
      setPInquiryId(null);
      await loadAll();
      setNotice(`Provisioned ${res.ownerEmail}. Share the password from below once ready.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to provision hotel workspace");
    } finally {
      setBusy(false);
    }
  };

  const handleSendTenantSignInLink = async (t: TenantOrg) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{
        sentTo: string;
        signInLink: string;
        emailDelivery?: { sent?: boolean; mode?: string };
      }>(`/superadmin/tenants/${t.organizationId}/send-signin-link`, {
        method: "POST",
        body: JSON.stringify({ includePassword: false }),
      });
      setIssuedCreds({
        hotelLabel: t.hotelName,
        ownerEmail: res.sentTo,
        signInLink: res.signInLink,
        emailSentLabel: res.emailDelivery?.sent
          ? "Sign-In & Setup link sent (password excluded)"
          : `Link ready (email mode: ${res.emailDelivery?.mode || "dry-run"})`,
      });
      setNotice(`Sign-In link prepared for ${res.sentTo}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send Sign-In link");
    } finally {
      setBusy(false);
    }
  };

  const handleResetTenantPassword = async (t: TenantOrg) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{
        ownerEmail: string;
        temporaryPassword: string;
        signInLink: string;
      }>(`/superadmin/tenants/${t.organizationId}/reset-password`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setIssuedCreds({
        hotelLabel: t.hotelName,
        ownerEmail: res.ownerEmail,
        temporaryPassword: res.temporaryPassword,
        signInLink: res.signInLink,
        emailSentLabel: "Fresh temporary password issued in Admin Dashboard",
      });
      setNotice(`Issued new login password for ${res.ownerEmail}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset password");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSalesConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/superadmin/sales-config", {
        method: "PUT",
        body: JSON.stringify({
          whatsappNumber: salesWaNumber.trim(),
          defaultPrompt: salesWaPrompt.trim(),
        }),
      });
      invalidateSalesConfigCache();
      setNotice(`Updated live Talk-to-Sales WhatsApp number (${salesWaNumber.trim()}) & visitor prompt!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save WhatsApp sales config");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTenant = async (t: TenantOrg) => {
    if (!window.confirm(`Permanently delete "${t.hotelName}" (${t.ownerEmail}) and all its data?`)) {
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/superadmin/tenants/${t.organizationId}`, { method: "DELETE" });
      await loadAll();
      setNotice(`Permanently deleted "${t.hotelName}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete tenant");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteInquiry = async (inq: SalesInquiry) => {
    if (!window.confirm(`Delete inquiry from "${inq.fullName}" (${inq.email})?`)) {
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/superadmin/inquiries/${inq.id}`, { method: "DELETE" });
      await loadAll();
      setNotice(`Deleted inquiry from ${inq.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete inquiry");
    } finally {
      setBusy(false);
    }
  };

  const handleResetTelemetry = async () => {
    if (!window.confirm("Reset all accumulated website pageview & telemetry events to 0?")) {
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/superadmin/telemetry/reset", { method: "POST" });
      await loadAll();
      setNotice("Cleared website telemetry counter for commercial launch.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset telemetry");
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!secCurrentPassword) {
      setError("Enter your current Superadmin password to authorize changes.");
      return;
    }
    const cleanEmail = secNewEmail.trim().toLowerCase();
    const hasNewPw = secNewPassword.trim().length > 0;
    if (hasNewPw) {
      if (secNewPassword.trim().length < 10) {
        setError("New password must be at least 10 characters.");
        return;
      }
      if (secNewPassword !== secConfirmPassword) {
        setError("New password and confirmation do not match.");
        return;
      }
    }
    setBusy(true);
    try {
      const res = await apiFetch<{ status: string; email: string; emailChanged: boolean; passwordChanged: boolean }>(
        "/superadmin/credentials",
        {
          method: "PUT",
          body: JSON.stringify({
            current_password: secCurrentPassword,
            new_email: cleanEmail || undefined,
            new_password: hasNewPw ? secNewPassword.trim() : undefined,
          }),
        }
      );
      setSecCurrentPassword("");
      setSecNewPassword("");
      setSecConfirmPassword("");
      setNotice(
        `Superadmin credentials updated for ${res.email}. Signing out so you can log in with your updated credentials...`
      );
      await logout();
      router.push(`/login?email=${encodeURIComponent(res.email)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update Superadmin credentials");
    } finally {
      setBusy(false);
    }
  };

  if (!isSuperadmin) {
    return (
      <div className="rounded-lg border border-light-error/40 bg-light-error-container/50 p-8 text-center space-y-2">
        <h1 className="font-headline text-headline-md text-light-on-error-container">
          Platform Superadmin Access Only
        </h1>
        <p className="text-body-sm text-light-on-error-container">
          Sign in with your VORWIK Platform Superadmin account to view website analytics, billing packages, and tenant subscriptions.
        </p>
      </div>
    );
  }

  const maxDailyViews = Math.max(1, ...(overview?.website.dailyTrend.map((d) => d.pageviews) ?? [1]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="inline-block rounded-full bg-light-primary text-light-on-primary px-2.5 py-0.5 font-label text-[11px]">
            VORWIK Platform Control Plane
          </span>
          <h1 className="font-headline text-headline-lg text-light-on-surface mt-1">
            Superadmin: Website Analytics &amp; SaaS Billing
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Monitor vorwik.com traffic, qualify sales inquiries, configure billing packages, and control tenant capabilities live.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-label text-label-sm"
          >
            <option value={7}>Last 7 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
          </select>
          <button
            type="button"
            onClick={loadAll}
            className="rounded bg-light-primary text-light-on-primary px-3.5 py-2 font-label text-label-sm"
          >
            Refresh
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-md border border-success/40 bg-success-container/40 px-4 py-2.5 text-body-sm text-on-success-container">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-light-error/40 bg-light-error-container/60 px-4 py-2.5 text-body-sm text-light-on-error-container">
          {error}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-light-outline-variant pb-3">
        {(
          [
            ["analytics", "Website & Platform Analytics"],
            ["tenants", `Tenant Billing (${tenants.length})`],
            ["packages", `Packages & Capabilities (${packages.length})`],
            ["inquiries", `Sales Inquiries (${inquiries.filter((i) => i.status === "New").length} new)`],
            ["security", "Admin Account & Security"],
          ] as Array<[AdminTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-md px-4 py-2 font-label text-label-sm border ${
              tab === id
                ? "bg-light-primary text-light-on-primary border-light-primary"
                : "bg-light-surface-container-lowest border-light-outline-variant hover:bg-light-surface-container-low"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: WEBSITE & PLATFORM ANALYTICS */}
      {tab === "analytics" && overview && (
        <div className="space-y-6">
          {/* Vercel Web Analytics & Speed Insights Telemetry Status */}
          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-light-primary/10 text-light-primary">
                <span className="material-symbols-outlined text-[20px]">speed</span>
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-title text-title-sm">Vercel Web Analytics &amp; Speed Insights</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-success-container/60 text-on-success-container px-2 py-0.5 text-[11px] font-label">
                    <span className="h-1.5 w-1.5 rounded-full bg-success" />
                    SDK Active
                  </span>
                </div>
                <p className="text-xs text-light-on-surface-variant mt-0.5">
                  Real-time traffic, Core Web Vitals (LCP, INP, CLS), and route latency are streaming to your Vercel project alongside VORWIK first-party analytics below.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href="https://vercel.com/dashboard"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container px-3 py-1.5 font-label text-label-sm"
              >
                <span className="material-symbols-outlined text-[16px]">bar_chart</span>
                Open Vercel Analytics
              </a>
              <a
                href="https://vercel.com/dashboard"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded bg-light-primary text-light-on-primary px-3 py-1.5 font-label text-label-sm"
              >
                <span className="material-symbols-outlined text-[16px]">monitoring</span>
                Speed Insights
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
              <div className="text-xs text-light-on-surface-variant">Estimated MRR</div>
              <div className="font-display text-display-md text-light-primary mt-1 font-mono">
                ${overview.platform.estimatedMrrUsd.toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </div>
              <div className="text-[11px] text-light-on-surface-variant mt-1">
                {overview.platform.activePaidOrgs} Active · {overview.platform.trialOrgs} Trial
              </div>
            </div>
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
              <div className="text-xs text-light-on-surface-variant">Hotels / Rooms</div>
              <div className="font-display text-display-md mt-1 font-mono">
                {overview.platform.totalOrganizations} / {overview.platform.totalRooms}
              </div>
              <div className="text-[11px] text-light-on-surface-variant mt-1">
                {overview.platform.totalProperties} properties · {overview.platform.totalReservations} stays
              </div>
            </div>
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
              <div className="text-xs text-light-on-surface-variant">Web Pageviews ({days}d)</div>
              <div className="font-display text-display-md mt-1 font-mono">{overview.website.pageviews}</div>
              <div className="text-[11px] text-light-on-surface-variant mt-1">
                {overview.website.uniqueSessions} unique sessions
              </div>
            </div>
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
              <div className="text-xs text-light-on-surface-variant">Signups + Sales Leads</div>
              <div className="font-display text-display-md text-success mt-1 font-mono">
                {overview.website.signups} + {overview.website.inquiries}
              </div>
              <div className="text-[11px] text-light-on-surface-variant mt-1">
                {overview.website.leadConversionPct}% visitor conversion
              </div>
            </div>
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
              <div className="text-xs text-light-on-surface-variant">Open Sales Inquiries</div>
              <div className="font-display text-display-md text-warning mt-1 font-mono">
                {overview.platform.openInquiries}
              </div>
              <div className="text-[11px] text-light-on-surface-variant mt-1">
                {overview.platform.suspendedOrgs} suspended org(s)
              </div>
            </div>
          </div>

          {/* Daily Traffic Bar Chart */}
          <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-headline text-title-md">Daily Website Traffic &amp; Signups ({days}d)</h2>
              <button
                type="button"
                disabled={busy}
                onClick={handleResetTelemetry}
                className="rounded border border-light-error/40 text-light-error px-3 py-1 text-xs font-label hover:bg-light-error-container/30 disabled:opacity-50"
              >
                Reset Traffic Counter
              </button>
            </div>
            {overview.website.dailyTrend.length === 0 ? (
              <p className="text-body-sm text-light-on-surface-variant">
                Traffic events will appear here automatically as visitors browse vorwik.com.
              </p>
            ) : (
              <div className="flex items-end gap-1.5 h-36 pt-4 overflow-x-auto">
                {overview.website.dailyTrend.map((d) => {
                  const pct = Math.max(8, Math.round((d.pageviews / maxDailyViews) * 100));
                  return (
                    <div key={d.date} className="flex-1 min-w-[28px] flex flex-col items-center gap-1">
                      <span className="text-[10px] font-mono text-light-on-surface-variant">{d.pageviews}</span>
                      <div
                        className="w-full rounded-t bg-light-primary/85"
                        style={{ height: `${pct}%` }}
                        title={`${d.date}: ${d.pageviews} views, ${d.signups} signups, ${d.inquiries} leads`}
                      />
                      <span className="text-[9px] font-mono text-light-on-surface-variant">{d.date.slice(5)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4 space-y-2">
              <h3 className="font-headline text-title-sm">Top Pages</h3>
              {overview.website.topPages.map((p) => (
                <div key={p.path} className="flex justify-between text-body-sm border-b border-light-outline-variant/40 py-1">
                  <span className="font-mono text-xs truncate pr-2">{p.path}</span>
                  <span className="font-mono font-semibold">{p.views}</span>
                </div>
              ))}
            </section>
            <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4 space-y-2">
              <h3 className="font-headline text-title-sm">Traffic Sources</h3>
              {overview.website.topReferrers.map((r) => (
                <div key={r.source} className="flex justify-between text-body-sm border-b border-light-outline-variant/40 py-1">
                  <span className="text-xs truncate pr-2">{r.source}</span>
                  <span className="font-mono font-semibold">{r.views}</span>
                </div>
              ))}
            </section>
            <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4 space-y-2">
              <h3 className="font-headline text-title-sm">Device Breakdown</h3>
              {overview.website.devices.map((d) => (
                <div key={d.device} className="flex justify-between text-body-sm border-b border-light-outline-variant/40 py-1">
                  <span className="capitalize text-xs">{d.device}</span>
                  <span className="font-mono font-semibold">{d.views}</span>
                </div>
              ))}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: TENANT BILLING & PLAN ASSIGNMENT */}
      {tab === "tenants" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              placeholder="Search hotel name, owner email, package, or status..."
              value={tenantSearch}
              onChange={(e) => setTenantSearch(e.target.value)}
              className="w-full max-w-md rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
            />
            <button
              type="button"
              onClick={() => {
                setProvisionOpen((v) => !v);
                setPInquiryId(null);
              }}
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm hover:opacity-95 self-start sm:self-auto"
            >
              {provisionOpen ? "Close Provision Form" : "+ Register Hotel Account"}
            </button>
          </div>

          {issuedCreds && (
            <div className="rounded-lg border-2 border-emerald-500/60 bg-emerald-50 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-label text-label-md text-emerald-950">
                  Hotel Credentials &amp; Sign-In Link · {issuedCreds.hotelLabel}
                </div>
                <button
                  type="button"
                  onClick={() => setIssuedCreds(null)}
                  className="text-xs text-emerald-900 hover:underline"
                >
                  Dismiss ✕
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs font-mono bg-white/80 rounded p-3 border border-emerald-200">
                <div>
                  <span className="text-light-on-surface-variant">Owner Email:</span>{" "}
                  <strong>{issuedCreds.ownerEmail}</strong>
                </div>
                {issuedCreds.temporaryPassword && (
                  <div>
                    <span className="text-light-on-surface-variant">Given Password:</span>{" "}
                    <strong className="text-emerald-900">{issuedCreds.temporaryPassword}</strong>
                  </div>
                )}
                <div className="md:col-span-2 truncate">
                  <span className="text-light-on-surface-variant">Sign-In &amp; Setup Link:</span>{" "}
                  <span>{issuedCreds.signInLink}</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-xs text-emerald-900">{issuedCreds.emailSentLabel}</span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(issuedCreds.signInLink)}
                    className="rounded border border-emerald-700 bg-white px-3 py-1 text-xs font-label text-emerald-900"
                  >
                    Copy Sign-In Link
                  </button>
                  {issuedCreds.temporaryPassword && (
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(issuedCreds.temporaryPassword || "")}
                      className="rounded border border-emerald-700 bg-white px-3 py-1 text-xs font-label text-emerald-900"
                    >
                      Copy Password
                    </button>
                  )}
                  {issuedCreds.temporaryPassword && (
                    <button
                      type="button"
                      onClick={() =>
                        navigator.clipboard?.writeText(
                          `VORWIK PMS Login\nSign-In & Setup Link: ${issuedCreds.signInLink}\nEmail: ${issuedCreds.ownerEmail}\nPassword: ${issuedCreds.temporaryPassword}`
                        )
                      }
                      className="rounded bg-[#0D3B2E] text-white px-3 py-1 text-xs font-label"
                    >
                      Copy Full Message
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {provisionOpen && (
            <form
              onSubmit={handleProvisionHotel}
              className="rounded-lg border-2 border-light-primary bg-light-surface-container-lowest p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-2">
                <div>
                  <h3 className="font-headline text-title-md">
                    Register Approved Hotel &amp; Issue Sign-In Link
                  </h3>
                  <p className="text-xs text-light-on-surface-variant">
                    Create their Owner account &amp; plan cap. Send only the Sign-In Link by email, then share the password directly once ready. On first login they configure their hotel and rooms up to their plan limit.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setProvisionOpen(false)}
                  className="text-xs text-light-on-surface-variant hover:underline"
                >
                  Close ✕
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Owner Full Name *</span>
                  <input
                    required
                    minLength={2}
                    placeholder="e.g. Kasun Perera"
                    value={pOwnerName}
                    onChange={(e) => setPOwnerName(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Owner Email (Login Email) *</span>
                  <input
                    required
                    type="email"
                    placeholder="owner@hotel.com"
                    value={pOwnerEmail}
                    onChange={(e) => setPOwnerEmail(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Hotel Label (Pre-Setup Hint)</span>
                  <input
                    placeholder="e.g. Ceylon Coast Villa"
                    value={pHotelLabel}
                    onChange={(e) => setPHotelLabel(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Assigned Package</span>
                  <select
                    value={pPkg}
                    onChange={(e) => setPPkg(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                  >
                    {packages.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name} ({p.maxRooms >= 9999 ? "Unlimited" : `${p.maxRooms} rooms`})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Custom Max Rooms (optional)</span>
                  <input
                    type="number"
                    min={1}
                    placeholder="Use package default"
                    value={pMaxRooms}
                    onChange={(e) => setPMaxRooms(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Initial Password (blank = auto)</span>
                  <input
                    type="text"
                    minLength={8}
                    placeholder="Auto-generate secure password"
                    value={pTempPassword}
                    onChange={(e) => setPTempPassword(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pSendLinkEmail}
                    onChange={(e) => setPSendLinkEmail(e.target.checked)}
                    className="accent-light-primary"
                  />
                  Send Sign-In &amp; Setup Link Email automatically
                </label>
                {pSendLinkEmail && (
                  <label className="inline-flex items-center gap-2 cursor-pointer text-light-on-surface-variant">
                    <input
                      type="checkbox"
                      checked={pIncludePwEmail}
                      onChange={(e) => setPIncludePwEmail(e.target.checked)}
                      className="accent-light-primary"
                    />
                    Also include password in email (unchecked keeps password admin-only)
                  </label>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-md"
                >
                  {busy ? "Provisioning..." : "Create Account & Issue Sign-In Link →"}
                </button>
              </div>
            </form>
          )}

          {editingTenant && (
            <form
              onSubmit={handleSaveTenantSub}
              className="rounded-lg border-2 border-light-primary bg-light-surface-container-lowest p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-2">
                <div>
                  <h3 className="font-headline text-title-md">
                    Manage Billing Plan · {editingTenant.hotelName}
                  </h3>
                  <p className="text-xs text-light-on-surface-variant">{editingTenant.ownerEmail}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingTenant(null)}
                  className="text-xs text-light-on-surface-variant hover:underline"
                >
                  Close ✕
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Assigned Package</span>
                  <select
                    value={tPkg}
                    onChange={(e) => setTPkg(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                  >
                    {packages.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name} (${p.monthlyPriceUsd}/mo · {p.maxRooms} rooms)
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Subscription Status</span>
                  <select
                    value={tStatus}
                    onChange={(e) => setTStatus(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                  >
                    <option value="Active">Active (Paid)</option>
                    <option value="Trial">Trial</option>
                    <option value="Past Due">Past Due</option>
                    <option value="Suspended">Suspended (Blocks API)</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Custom Monthly Price (USD)</span>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Use package default"
                    value={tPrice}
                    onChange={(e) => setTPrice(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Custom Max Rooms</span>
                  <input
                    type="number"
                    placeholder="Package default"
                    value={tMaxRooms}
                    onChange={(e) => setTMaxRooms(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Custom Max Properties</span>
                  <input
                    type="number"
                    placeholder="Package default"
                    value={tMaxProps}
                    onChange={(e) => setTMaxProps(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Custom Max Staff</span>
                  <input
                    type="number"
                    placeholder="Package default"
                    value={tMaxStaff}
                    onChange={(e) => setTMaxStaff(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Billing / Contract Notes (Bank Transfer ref, agreed price, renewal date)</span>
                <input
                  value={tNotes}
                  onChange={(e) => setTNotes(e.target.value)}
                  className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-md"
                >
                  {busy ? "Saving..." : "Apply Package & Update Capabilities"}
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
            <table className="w-full text-left text-body-sm">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant text-xs">
                <tr>
                  <th className="px-4 py-2.5">Hotel &amp; Owner</th>
                  <th className="px-4 py-2.5">Package</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Usage (Rooms / Props / Staff)</th>
                  <th className="px-4 py-2.5">Monthly USD</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {filteredTenants.map((t) => (
                  <tr key={t.organizationId}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-label text-label-md">{t.hotelName}</span>
                        {t.isDemoSandbox && (
                          <span className="rounded bg-slate-200 text-slate-700 px-1.5 py-0.5 text-[10px] font-mono">
                            SANDBOX LOCKED
                          </span>
                        )}
                        {t.setupCompleted === false && !t.isDemoSandbox && (
                          <span className="rounded bg-amber-100 text-amber-900 px-1.5 py-0.5 text-[10px] font-mono">
                            PENDING SETUP
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-light-on-surface-variant">
                        {t.ownerEmail} · {t.location || t.currencyCode}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs uppercase">{t.packageName}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-label ${
                          t.status === "Active"
                            ? "bg-success-container text-on-success-container"
                            : t.status === "Suspended"
                            ? "bg-light-error-container text-light-on-error-container"
                            : "bg-warning-container text-on-warning-container"
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {t.roomsUsed}/{t.effectiveMaxRooms} rm · {t.propertiesCount} prop · {t.staffUsed} staff
                    </td>
                    <td className="px-4 py-3 font-mono">${t.monthlyPriceUsd.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                        {!t.isDemoSandbox && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleSendTenantSignInLink(t)}
                              className="rounded border border-emerald-600/40 bg-emerald-50 text-emerald-900 px-2 py-1 text-xs font-label hover:bg-emerald-100"
                            >
                              Send Sign-In Link
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleResetTenantPassword(t)}
                              className="rounded border border-light-outline-variant px-2 py-1 text-xs font-label hover:bg-light-surface-container-low"
                            >
                              Set Password
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await impersonateTenant(t.organizationId);
                              router.push("/overview");
                            } catch (err) {
                              setError(err instanceof Error ? err.message : "Could not view tenant");
                            }
                          }}
                          className="rounded border border-amber-400 bg-amber-50 text-amber-900 px-2.5 py-1 text-xs font-label hover:bg-amber-100"
                        >
                          View As Tenant
                        </button>
                        <button
                          type="button"
                          onClick={() => openTenantEditor(t)}
                          className="rounded border border-light-primary text-light-primary px-3 py-1 text-xs font-label hover:bg-light-primary-container/40"
                        >
                          Manage Plan
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteTenant(t)}
                          className="rounded border border-light-error/40 text-light-error px-2.5 py-1 text-xs font-label hover:bg-light-error-container/30 disabled:opacity-50"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: BILLING PACKAGES & CAPABILITY MATRIX EDITOR */}
      {tab === "packages" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {packages.map((pkg, idx) => (
            <section
              key={pkg.code}
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-light-outline-variant pb-2">
                  <span className="font-mono text-xs uppercase text-light-primary">{pkg.code}</span>
                  <label className="flex items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={pkg.isPublic}
                      onChange={(e) => {
                        const next = [...packages];
                        next[idx] = { ...pkg, isPublic: e.target.checked };
                        setPackages(next);
                      }}
                    />
                    Public on /pricing
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold">Package Name</span>
                  <input
                    value={pkg.name}
                    onChange={(e) => {
                      const next = [...packages];
                      next[idx] = { ...pkg, name: e.target.value };
                      setPackages(next);
                    }}
                    className="rounded border border-light-outline-variant px-2.5 py-1.5 text-sm font-semibold"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold">Tagline</span>
                  <textarea
                    rows={2}
                    value={pkg.tagline}
                    onChange={(e) => {
                      const next = [...packages];
                      next[idx] = { ...pkg, tagline: e.target.value };
                      setPackages(next);
                    }}
                    className="rounded border border-light-outline-variant px-2.5 py-1.5 text-xs"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px]">Monthly USD</span>
                    <input
                      type="number"
                      step="1"
                      value={pkg.monthlyPriceUsd}
                      onChange={(e) => {
                        const next = [...packages];
                        next[idx] = { ...pkg, monthlyPriceUsd: Number(e.target.value) || 0 };
                        setPackages(next);
                      }}
                      className="rounded border border-light-outline-variant px-2 py-1 font-mono text-xs"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px]">Max Rooms</span>
                    <input
                      type="number"
                      value={pkg.maxRooms}
                      onChange={(e) => {
                        const next = [...packages];
                        next[idx] = { ...pkg, maxRooms: Number(e.target.value) || 1 };
                        setPackages(next);
                      }}
                      className="rounded border border-light-outline-variant px-2 py-1 font-mono text-xs"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px]">Max Properties</span>
                    <input
                      type="number"
                      value={pkg.maxProperties}
                      onChange={(e) => {
                        const next = [...packages];
                        next[idx] = { ...pkg, maxProperties: Number(e.target.value) || 1 };
                        setPackages(next);
                      }}
                      className="rounded border border-light-outline-variant px-2 py-1 font-mono text-xs"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px]">Max Staff</span>
                    <input
                      type="number"
                      value={pkg.maxStaff}
                      onChange={(e) => {
                        const next = [...packages];
                        next[idx] = { ...pkg, maxStaff: Number(e.target.value) || 1 };
                        setPackages(next);
                      }}
                      className="rounded border border-light-outline-variant px-2 py-1 font-mono text-xs"
                    />
                  </label>
                </div>

                <div className="pt-2 border-t border-light-outline-variant space-y-1.5">
                  <div className="text-xs font-semibold text-light-on-surface">Enabled Capabilities</div>
                  {Object.entries(featureCatalog).map(([key, label]) => (
                    <label key={key} className="flex items-start gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(pkg.features[key])}
                        onChange={(e) => {
                          const next = [...packages];
                          next[idx] = {
                            ...pkg,
                            features: { ...pkg.features, [key]: e.target.checked },
                          };
                          setPackages(next);
                        }}
                        className="mt-0.5"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => handleSavePackage(pkg)}
                className="w-full rounded bg-light-primary text-light-on-primary py-2 font-label text-label-sm hover:opacity-95 disabled:opacity-50"
              >
                Save {pkg.name} Package Live
              </button>
            </section>
          ))}
        </div>
      )}

      {/* TAB 4: SALES INQUIRIES & WHATSAPP ROUTING */}
      {tab === "inquiries" && (
        <div className="space-y-5">
          <form
            onSubmit={handleSaveSalesConfig}
            className="rounded-lg border border-light-primary/30 bg-light-surface-container-lowest p-5 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-title-md text-light-on-surface">
                  Direct Talk-to-Sales WhatsApp Routing
                </h2>
                <p className="text-body-sm text-light-on-surface-variant">
                  Every &ldquo;Talk to Sales&rdquo; &amp; &ldquo;Book a Demo&rdquo; WhatsApp button across vorwik.com opens this number with your ready-to-send prompt.
                </p>
              </div>
              <a
                href={buildSalesWhatsappUrl({ whatsappNumber: salesWaNumber, defaultPrompt: salesWaPrompt })}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded border border-light-primary text-light-primary px-3 py-1.5 text-xs font-label hover:bg-light-primary-container/20 shrink-0"
              >
                Test WhatsApp Link →
              </a>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Sales WhatsApp Number (with country code)</span>
                <input
                  required
                  placeholder="+94771234567"
                  value={salesWaNumber}
                  onChange={(e) => setSalesWaNumber(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-mono-sm"
                />
              </label>
              <label className="md:col-span-2 flex flex-col gap-1">
                <span className="font-label text-label-sm">
                  Pre-Filled Visitor Prompt (supports <code>{"{package}"}</code>, <code>{"{hotel}"}</code>, <code>{"{rooms}"}</code>)
                </span>
                <input
                  required
                  value={salesWaPrompt}
                  onChange={(e) => setSalesWaPrompt(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm hover:opacity-95 disabled:opacity-50"
            >
              Save Sales WhatsApp Settings Live
            </button>
          </form>

          {inquiries.length === 0 ? (
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-8 text-center text-body-sm text-light-on-surface-variant">
              No sales inquiries yet. Leads submitted on /pricing or in-app Upgrade modals appear here immediately.
            </div>
          ) : (
            inquiries.map((inq) => (
              <div
                key={inq.id}
                className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="font-label text-label-md">{inq.fullName}</strong>
                    <span className="font-mono text-xs text-light-primary">{inq.email}</span>
                    {inq.phone && <span className="text-xs text-light-on-surface-variant">· {inq.phone}</span>}
                    <span className="rounded-full bg-light-primary-container text-light-on-primary-container px-2 py-0.5 text-[11px] font-mono uppercase">
                      {inq.requestedPackage} · {inq.roomsCount} rooms
                    </span>
                    <span className="rounded-full bg-light-secondary-container px-2 py-0.5 text-[11px] font-label">
                      {inq.status}
                    </span>
                  </div>
                  {inq.hotelName && (
                    <div className="text-xs font-semibold">
                      {inq.hotelName}
                      {inq.country ? ` · ${inq.country}` : ""}
                    </div>
                  )}
                  {!inq.hotelName && inq.country && (
                    <div className="text-xs font-semibold text-light-primary">{inq.country}</div>
                  )}
                  {inq.message && <p className="text-body-sm text-light-on-surface-variant">{inq.message}</p>}
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {inq.status !== "Won" && (
                    <button
                      type="button"
                      onClick={() => openProvisionFromInquiry(inq)}
                      className="rounded bg-[#0D3B2E] text-white px-3 py-1 text-xs font-label hover:opacity-95"
                    >
                      Approve &amp; Provision Login →
                    </button>
                  )}
                  {(["New", "Contacted", "Won", "Archived"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={busy || inq.status === st}
                      onClick={() => handleUpdateInquiry(inq, st)}
                      className={`rounded px-2.5 py-1 text-xs font-label border ${
                        inq.status === st
                          ? "bg-light-primary text-light-on-primary border-light-primary"
                          : "border-light-outline-variant hover:bg-light-surface-container-low"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDeleteInquiry(inq)}
                    className="rounded border border-light-error/40 text-light-error px-2.5 py-1 text-xs font-label hover:bg-light-error-container/30 disabled:opacity-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 5: ADMIN ACCOUNT & SECURITY */}
      {tab === "security" && (
        <div className="max-w-xl space-y-4">
          <form
            onSubmit={handleUpdateCredentials}
            className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4"
          >
            <div>
              <h2 className="font-title text-title-md text-light-on-surface">
                Rotate Superadmin Email &amp; Password
              </h2>
              <p className="text-xs text-light-on-surface-variant mt-1">
                Signed in as <span className="font-mono text-light-on-surface">{user?.email}</span>. Changes apply directly in PostgreSQL and revoke older sessions without storing any secret in source control.
              </p>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Current Password</span>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={secCurrentPassword}
                onChange={(e) => setSecCurrentPassword(e.target.value)}
                placeholder="Enter current Superadmin password"
                className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Superadmin Login Email</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={secNewEmail}
                onChange={(e) => setSecNewEmail(e.target.value)}
                placeholder="vorwiktechnical@gmail.com"
                className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-mono-sm"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">New Password (optional if email-only)</span>
                <input
                  type="password"
                  minLength={10}
                  autoComplete="new-password"
                  value={secNewPassword}
                  onChange={(e) => setSecNewPassword(e.target.value)}
                  placeholder="Min 10 characters"
                  className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Confirm New Password</span>
                <input
                  type="password"
                  minLength={10}
                  autoComplete="new-password"
                  value={secConfirmPassword}
                  onChange={(e) => setSecConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
                />
              </label>
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={busy}
                className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm hover:opacity-95 disabled:opacity-50"
              >
                {busy ? "Updating..." : "Update Superadmin Credentials & Sign Out"}
              </button>
              <span className="text-[11px] text-light-on-surface-variant">
                Tip: Also update <code>SUPERADMIN_EMAIL</code> &amp; <code>SUPERADMIN_PASSWORD</code> in Vercel if set.
              </span>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
