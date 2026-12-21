"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend, useServiceData } from "@/components/BackendProvider";
import { BillingMasterWorkspace } from "@/components/BillingMasterWorkspace";
import { CorporateArPanel } from "@/components/CorporateArPanel";
import { FolioCorrectionsPanel } from "@/components/FolioCorrectionsPanel";
import { Modal } from "@/components/Modal";
import { Pagination } from "@/components/Pagination";
import { dispatchUpgradeBanner, PlanTierBadge } from "@/components/PlanUpgradeBanner";
import { API_BASE_URL, apiFetch, getAccessToken } from "@/lib/api";

interface LiveChargeItem {
  id: string;
  label: string;
  amount: number;
  isCredit: boolean;
  windowNo: number;
  category: string;
  chargeDate: string;
  taxAmount: number;
  isVoided: boolean;
  voidReason: string;
  postedBy: string;
}

interface LiveFolio {
  id: string;
  reservationId: string;
  guestName: string;
  roomLabel: string;
  stayDates: string;
  currencyCode: string;
  total: number;
  balance: number;
  status: string;
  windowTransferPolicy?: "allowed" | "controlled" | "restricted";
  hasTaxInvoice?: boolean;
  isFinalized?: boolean;
  window1Total: number;
  window1Balance: number;
  window2Total: number;
  window2Balance: number;
  groupCode?: string;
  isMasterFolio?: boolean;
  charges: LiveChargeItem[];
}

function folioBadge(status: string) {
  if (status === "Settled") return "bg-success-container text-on-success-container";
  if (status === "Partial") return "bg-light-secondary-container text-light-on-secondary-container";
  return "bg-warning-container text-on-warning-container";
}

export default function BillingPage() {
  const { globalSearch, selectedProperty } = useAppContext();
  const { hasPermission, hasFeature, isSuperadmin } = useBackend();
  const canWrite = hasPermission("billing:write");
  const canRefund = hasPermission("billing:refund");
  const canSplitFolios = isSuperadmin || hasFeature("split_folios");
  const currency = selectedProperty.currencyCode || "USD";

  const { data: folios, loading, reload } = useServiceData<LiveFolio[]>("/folios", []);

  const [selectedId, setSelectedId] = useState<string>("");
  const [billingTab, setBillingTab] = useState<"folios" | "master" | "ar">("folios");
  const [masterSearch, setMasterSearch] = useState("");
  const [masterPickerOpen, setMasterPickerOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Auto-select matching folio when linked from Reservations ("Open Guest Folio & Record Payment")
  useEffect(() => {
    if (typeof window === "undefined" || folios.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const resCode = params.get("res");
    if (!resCode) return;
    const match = folios.find(
      (f) => f.reservationId.toLowerCase() === resCode.trim().toLowerCase()
    );
    if (match) {
      setSelectedId(match.id);
      window.history.replaceState({}, "", "/billing");
    }
  }, [folios]);
  const [activeWindow, setActiveWindow] = useState<"all" | "1" | "2">("all");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Post Charge Modal
  const [chargeOpen, setChargeOpen] = useState(false);
  const [chCategory, setChCategory] = useState("fnb");
  const [chDesc, setChDesc] = useState("");
  const [chQty, setChQty] = useState("1");
  const [chPrice, setChPrice] = useState("");
  const [chWindow, setChWindow] = useState<1 | 2>(1);
  const [chApplyTax, setChApplyTax] = useState(true);

  // Record Payment Modal
  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("Cash");
  const [payRef, setPayRef] = useState("");
  const [payWindow, setPayWindow] = useState<1 | 2>(1);

  // Void Charge Modal
  const [voidTarget, setVoidTarget] = useState<LiveChargeItem | null>(null);
  const [voidReason, setVoidReason] = useState("");

  // Controlled Settled-Folio Transfer Modal
  const [controlledTransferTarget, setControlledTransferTarget] = useState<LiveChargeItem | null>(null);
  const [controlledTransferReason, setControlledTransferReason] = useState("");
  const [controlledTransferConfirm, setControlledTransferConfirm] = useState(false);

  // Refund Modal
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");

  // Email Invoice Modal
  const [emailInvOpen, setEmailInvOpen] = useState(false);
  const [emailInvTo, setEmailInvTo] = useState("");

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return folios.filter((f) => {
      if (!q) return true;
      return (
        f.id.toLowerCase().includes(q) ||
        f.guestName.toLowerCase().includes(q) ||
        f.reservationId.toLowerCase().includes(q)
      );
    });
  }, [folios, globalSearch]);

  const selected = folios.find((f) => f.id === selectedId) ?? filtered[0] ?? folios[0] ?? null;

  const masterFilteredFolios = useMemo(() => {
    const q = masterSearch.trim().toLowerCase();
    if (!q) return folios;
    return folios.filter(
      (f) =>
        f.id.toLowerCase().includes(q) ||
        f.guestName.toLowerCase().includes(q) ||
        f.reservationId.toLowerCase().includes(q) ||
        f.roomLabel.toLowerCase().includes(q) ||
        f.status.toLowerCase().includes(q)
    );
  }, [folios, masterSearch]);
  const transferPolicy: "allowed" | "controlled" | "restricted" = selected
    ? selected.windowTransferPolicy ??
      (["closed"].includes((selected.status || "").toLowerCase()) || selected.hasTaxInvoice || selected.isFinalized
        ? "restricted"
        : (selected.status || "").toLowerCase() === "settled"
          ? "controlled"
          : "allowed")
    : "allowed";
  const outstandingTotal = folios.reduce((acc, f) => acc + Math.max(0, f.balance), 0);
  const collectedTotal = folios.reduce((acc, f) => acc + Math.max(0, f.total - f.balance), 0);

  const visibleCharges = useMemo(() => {
    if (!selected) return [];
    if (activeWindow === "all") return selected.charges;
    return selected.charges.filter((c) => String(c.windowNo || 1) === activeWindow);
  }, [selected, activeWindow]);

  const handlePostCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/folios/${selected.id}/charges`, {
        method: "POST",
        body: JSON.stringify({
          category: chCategory,
          description: chDesc.trim(),
          quantity: Number(chQty) || 1,
          unitPrice: Number(chPrice),
          windowNo: chWindow,
          applyTax: chApplyTax,
        }),
      });
      setChargeOpen(false);
      setChDesc("");
      setChPrice("");
      setChQty("1");
      await reload();
      setNotice(`Posted charge to ${selected.id} (Window ${chWindow}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to post charge");
    } finally {
      setBusy(false);
    }
  };

  const handleVoidCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !voidTarget) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/folios/${selected.id}/charges/${voidTarget.id}/void`, {
        method: "POST",
        body: JSON.stringify({ reason: voidReason.trim() }),
      });
      setVoidTarget(null);
      setVoidReason("");
      await reload();
      setNotice(`Voided charge "${voidTarget.label}" with audit trail.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Void failed");
    } finally {
      setBusy(false);
    }
  };

  const handleTransferWindow = async (item: LiveChargeItem, opts?: { reason?: string; confirmed?: boolean }) => {
    if (!selected) return;
    if (transferPolicy === "restricted") {
      setError("Folio is finalized or has a tax invoice issued. Use the audited Credit Note or Reopen Folio workflow.");
      return;
    }
    if (transferPolicy === "controlled" && !opts?.confirmed) {
      setControlledTransferTarget(item);
      setControlledTransferReason("");
      setControlledTransferConfirm(false);
      return;
    }
    const nextWin = item.windowNo === 2 ? 1 : 2;
    setError(null);
    setBusy(true);
    try {
      await apiFetch(`/folios/${selected.id}/charges/${item.id}/transfer`, {
        method: "POST",
        body: JSON.stringify({
          windowNo: nextWin,
          reason: opts?.reason?.trim() || "",
          confirmed: Boolean(opts?.confirmed),
        }),
      });
      setControlledTransferTarget(null);
      setControlledTransferReason("");
      setControlledTransferConfirm(false);
      await reload();
      setNotice(
        `Moved "${item.label}" to Window ${nextWin} (${nextWin === 2 ? "Company/Corporate" : "Guest"}) and recalculated balances.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transfer failed");
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/folios/${selected.id}/payments`, {
        method: "POST",
        idempotent: true,
        body: JSON.stringify({
          amount: Number(payAmount),
          method: payMethod,
          referenceNo: payRef.trim(),
          windowNo: payWindow,
        }),
      });
      setPayOpen(false);
      setPayRef("");
      await reload();
      setNotice(`Recorded ${payMethod} payment on ${selected.id} (Window ${payWindow}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment failed");
    } finally {
      setBusy(false);
    }
  };

  const handleRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/folios/${selected.id}/refunds`, {
        method: "POST",
        body: JSON.stringify({
          amount: Number(refundAmount),
          reason: refundReason.trim(),
          windowNo: activeWindow === "2" ? 2 : 1,
        }),
      });
      setRefundOpen(false);
      setRefundAmount("");
      setRefundReason("");
      await reload();
      setNotice(`Issued audited refund on ${selected.id}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refund failed");
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadTaxPdf = async (win: "all" | "1" | "2") => {
    if (!selected) return;
    setError(null);
    try {
      const token = getAccessToken();
      const res = await fetch(
        `${API_BASE_URL}/folios/${selected.id}/invoice/download?window=${win}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          credentials: "include",
        }
      );
      if (!res.ok) throw new Error(`Invoice download failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${selected.id}${win !== "all" ? `-W${win}` : ""}-tax-invoice.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice(`Downloaded Legal Tax Invoice PDF (${win === "all" ? "Full Folio" : `Window ${win}`}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not download PDF");
    }
  };

  const handleEmailInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{
        toEmail: string;
        window: string;
        emailDelivery?: { sent?: boolean; mode?: string };
      }>(`/folios/${selected.id}/invoice/email`, {
        method: "POST",
        body: JSON.stringify({
          toEmail: emailInvTo.trim() || null,
          window: activeWindow,
        }),
      });
      setEmailInvOpen(false);
      setEmailInvTo("");
      const modeNote =
        res.emailDelivery?.mode === "live"
          ? "delivered live via Resend"
          : "queued in preview mode (add RESEND_API_KEY in Vercel to send live)";
      setNotice(`Tax Invoice PDF for ${selected.id} (${res.window === "all" ? "Full" : `W${res.window}`}) → ${res.toEmail} (${modeNote}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not email invoice");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Commercial Billing, Split Folios &amp; Tax Invoices
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Append-only guest &amp; corporate folios, incidental charges, audited voids, Cash/POS/Bank Transfer receipts, and multi-currency Legal Tax PDFs.
          </p>
        </div>

        {selected && canWrite && billingTab === "folios" && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setChWindow(activeWindow === "2" ? 2 : 1);
                setChargeOpen(true);
              }}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md hover:bg-light-surface-container-low"
            >
              + Post Charge
            </button>
            <button
              type="button"
              onClick={() => {
                const targetWin: 1 | 2 = activeWindow === "2" ? 2 : 1;
                const bal =
                  activeWindow === "2"
                    ? selected.window2Balance
                    : activeWindow === "1"
                    ? selected.window1Balance
                    : selected.balance;
                setPayWindow(targetWin);
                setPayAmount(bal > 0 ? bal.toFixed(2) : "100.00");
                setPayOpen(true);
              }}
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
            >
              Record Payment
            </button>
          </div>
        )}
      </div>

      {/* Mode Switcher: Folios vs Master Folio Engine vs Corporate AR & Aging */}
      <div className="inline-flex flex-wrap rounded-lg border border-light-outline-variant bg-light-surface-container-low p-1 gap-1">
        <button
          type="button"
          onClick={() => setBillingTab("folios")}
          className={`px-3.5 py-1.5 rounded-md font-label text-label-sm ${
            billingTab === "folios"
              ? "bg-light-primary text-light-on-primary"
              : "text-light-on-surface-variant hover:text-light-on-surface"
          }`}
        >
          Guest &amp; Split Folios
        </button>
        <button
          type="button"
          onClick={() => setBillingTab("master")}
          className={`px-3.5 py-1.5 rounded-md font-label text-label-sm ${
            billingTab === "master"
              ? "bg-light-primary text-light-on-primary"
              : "text-light-on-surface-variant hover:text-light-on-surface"
          }`}
        >
          Master Folio Engine{selected ? ` (${selected.id})` : ""}
        </button>
        <button
          type="button"
          onClick={() => {
            if (!canSplitFolios) {
              dispatchUpgradeBanner({
                featureLabel: "Split Corporate Folios & AR Aging",
                tier: "pro",
                description:
                  "Separate Guest Window 1 from Corporate Window 2 charges, track 30/60+ day corporate receivables, and download client AR statements.",
              });
              return;
            }
            setBillingTab("ar");
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md font-label text-label-sm ${
            billingTab === "ar"
              ? "bg-light-primary text-light-on-primary"
              : "text-light-on-surface-variant hover:text-light-on-surface"
          }`}
        >
          <span>Corporate AR &amp; Aging</span>
          {!canSplitFolios && <PlanTierBadge tier="pro" />}
        </button>
      </div>

      {billingTab === "ar" ? (
        <CorporateArPanel
          onSelectFolioCode={(folioCode) => {
            setSelectedId(folioCode);
            setBillingTab("folios");
          }}
        />
      ) : billingTab === "master" ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="font-label text-label-md text-light-on-surface">
                Active Master Folio{selected ? ` · ${selected.id} (${selected.guestName})` : ""}
              </div>
              <div className="text-xs text-light-on-surface-variant">
                Search by folio ID, guest name, room, reservation code, or status to switch stays instantly.
              </div>
            </div>
            <div className="relative w-full sm:w-96">
              <div className="relative flex items-center">
                <input
                  type="text"
                  role="combobox"
                  aria-expanded={masterPickerOpen}
                  aria-label="Search Master Folio"
                  placeholder={
                    selected
                      ? `${selected.id} · ${selected.guestName} (${selected.roomLabel})`
                      : "Search folio ID, guest, room, or VRV..."
                  }
                  value={masterPickerOpen ? masterSearch : selected ? `${selected.id} · ${selected.guestName} (${selected.roomLabel}) — ${selected.status}` : masterSearch}
                  onFocus={() => {
                    setMasterSearch("");
                    setMasterPickerOpen(true);
                  }}
                  onChange={(e) => {
                    setMasterSearch(e.target.value);
                    setMasterPickerOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setMasterPickerOpen(false);
                    } else if (e.key === "Enter" && masterFilteredFolios.length > 0) {
                      e.preventDefault();
                      setSelectedId(masterFilteredFolios[0].id);
                      setMasterPickerOpen(false);
                      setMasterSearch("");
                    }
                  }}
                  onBlur={() => {
                    setTimeout(() => setMasterPickerOpen(false), 160);
                  }}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-low pl-3 pr-8 py-2 font-mono text-xs text-light-on-surface focus:outline-none focus:border-light-primary"
                />
                {masterPickerOpen && masterSearch ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setMasterSearch("");
                    }}
                    className="absolute right-2.5 text-light-on-surface-variant hover:text-light-on-surface text-xs"
                  >
                    ✕
                  </button>
                ) : (
                  <span className="pointer-events-none absolute right-2.5 text-light-on-surface-variant text-xs">
                    ▾
                  </span>
                )}
              </div>

              {masterPickerOpen && (
                <div className="absolute right-0 mt-1 w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest shadow-lg z-30 max-h-72 overflow-y-auto divide-y divide-light-outline-variant">
                  {masterFilteredFolios.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-light-on-surface-variant">
                      No folios match &ldquo;{masterSearch}&rdquo;
                    </div>
                  ) : (
                    <>
                      {masterFilteredFolios.slice(0, 30).map((f) => {
                        const isSel = f.id === selected?.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setSelectedId(f.id);
                              setMasterPickerOpen(false);
                              setMasterSearch("");
                            }}
                            className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-light-surface-container-low ${
                              isSel ? "bg-light-primary-container/40" : ""
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-mono font-semibold text-light-on-surface truncate">
                                {f.id} · {f.guestName}
                              </div>
                              <div className="text-[11px] text-light-on-surface-variant truncate">
                                {f.reservationId} · {f.roomLabel}
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <span className={`inline-block rounded-full px-2 py-0.5 font-label text-[10px] ${folioBadge(f.status)}`}>
                                {f.status}
                              </span>
                              <div className="font-mono text-[10px] text-light-on-surface-variant mt-0.5">
                                {f.currencyCode || currency} {f.balance.toFixed(2)}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                      {masterFilteredFolios.length > 30 && (
                        <div className="px-3 py-1.5 text-center text-[11px] text-light-on-surface-variant bg-light-surface-container-low">
                          Showing 30 of {masterFilteredFolios.length} folios — keep typing to narrow results
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
          {selected ? (
            <BillingMasterWorkspace
              key={selected.id}
              folioCode={selected.id}
              propertyId={selectedProperty.uuid}
              onUpdated={reload}
            />
          ) : (
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-8 text-center text-body-sm text-light-on-surface-variant">
              No folios available yet. Folios open automatically when reservations are booked.
            </div>
          )}
        </div>
      ) : (
        <>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
          <div className="font-label text-label-sm text-light-on-surface-variant">Total Collected</div>
          <div className="font-display text-display-lg text-success mt-1 tabular-nums">
            {currency} {collectedTotal.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </div>
        </div>
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
          <div className="font-label text-label-sm text-light-on-surface-variant">Outstanding Receivable</div>
          <div className="font-display text-display-lg text-warning mt-1 tabular-nums">
            {currency} {outstandingTotal.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </div>
        </div>
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
          <div className="font-label text-label-sm text-light-on-surface-variant">Active Folios</div>
          <div className="font-display text-display-lg text-light-on-surface mt-1 tabular-nums">
            {folios.length}
          </div>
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

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Folio List — independently scrollable on desktop */}
        <div className="xl:col-span-5 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest flex flex-col xl:max-h-[calc(100vh-13rem)]">
          <div className="overflow-x-auto xl:overflow-y-auto flex-1">
          {loading ? (
            <div className="p-8 text-center text-light-on-surface-variant">Loading live folios...</div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="xl:sticky xl:top-0 z-10">
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low text-label-sm font-label text-light-on-surface-variant">
                  <th className="py-3 px-3">Folio</th>
                  <th className="py-3 px-3">Guest / Room</th>
                  <th className="py-3 px-3 text-right">Balance</th>
                  <th className="py-3 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant text-body-sm">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-light-on-surface-variant">
                      No folios yet. Folios open automatically when reservations are booked.
                    </td>
                  </tr>
                ) : (
                  filtered.slice((page - 1) * pageSize, page * pageSize).map((f) => {
                    const isSel = f.id === selected?.id;
                    return (
                      <tr
                        key={f.id}
                        onClick={() => setSelectedId(f.id)}
                        className={`cursor-pointer ${
                          isSel ? "bg-light-primary-container/50" : "hover:bg-light-surface-container-low/60"
                        }`}
                      >
                        <td className="py-3 px-3 font-mono text-mono-sm font-semibold">
                          <div>{f.id}</div>
                          {f.isMasterFolio ? (
                            <span className="mt-0.5 inline-flex rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                              Group Master
                            </span>
                          ) : f.groupCode ? (
                            <span className="mt-0.5 inline-flex rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              {f.groupCode}
                            </span>
                          ) : null}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-label text-label-md">{f.guestName}</div>
                          <div className="text-[12px] text-light-on-surface-variant">
                            {f.reservationId} · {f.roomLabel}
                          </div>
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono text-mono-sm ${
                            f.balance > 0 ? "text-warning" : "text-success"
                          }`}
                        >
                          {f.currencyCode || currency} {f.balance.toFixed(2)}
                        </td>
                        <td className="py-3 px-3">
                          <span className={`rounded-full px-2 py-0.5 font-label text-[11px] ${folioBadge(f.status)}`}>
                            {f.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
          </div>
          <div className="border-t border-light-outline-variant shrink-0">
          <Pagination
            totalItems={filtered.length}
            currentPage={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="folios"
          />
          </div>
        </div>

        {/* Active Folio & Split Window Detail — sticky to the right on desktop */}
        <div className="xl:col-span-7 xl:sticky xl:top-20 xl:self-start rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
          {!selected ? (
            <div className="py-12 text-center text-body-sm text-light-on-surface-variant">
              Select a folio to post incidental charges, split Guest/Corporate windows, or download Legal Tax Invoices.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-light-outline-variant pb-4">
                <div>
                  <div className="font-mono text-mono-sm text-light-on-surface-variant">
                    {selected.id} · {selected.reservationId} · {selected.roomLabel}
                  </div>
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    {selected.guestName}
                  </h2>
                  <div className="text-body-sm text-light-on-surface-variant">{selected.stayDates}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(selected.id);
                      setMasterSearch("");
                      setMasterPickerOpen(false);
                      setBillingTab("master");
                    }}
                    className="rounded border border-light-primary text-light-primary px-2.5 py-1 font-label text-label-sm hover:bg-light-primary-container/30"
                  >
                    Master Folio Engine →
                  </button>
                  <span className={`rounded-full px-3 py-1 font-label text-label-sm ${folioBadge(selected.status)}`}>
                    {selected.status}
                  </span>
                </div>
              </div>

              {/* Split Folio Window Switcher */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveWindow("all")}
                  className={`px-3 py-1.5 rounded font-label text-label-sm border ${
                    activeWindow === "all"
                      ? "bg-light-primary text-light-on-primary border-light-primary"
                      : "border-light-outline-variant hover:bg-light-surface-container-low"
                  }`}
                >
                  Full Folio ({currency} {selected.balance.toFixed(2)} due)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveWindow("1")}
                  className={`px-3 py-1.5 rounded font-label text-label-sm border ${
                    activeWindow === "1"
                      ? "bg-light-primary text-light-on-primary border-light-primary"
                      : "border-light-outline-variant hover:bg-light-surface-container-low"
                  }`}
                >
                  Window 1 · Guest ({currency} {selected.window1Balance.toFixed(2)})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!canSplitFolios) {
                      dispatchUpgradeBanner({
                        featureLabel: "Split Guest & Corporate Folio Windows",
                        tier: "pro",
                        description:
                          "Move corporate room & meal charges cleanly into Window 2 for company invoicing while guests settle incidentals on Window 1.",
                      });
                      return;
                    }
                    setActiveWindow("2");
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-label text-label-sm border ${
                    activeWindow === "2"
                      ? "bg-light-primary text-light-on-primary border-light-primary"
                      : "border-light-outline-variant hover:bg-light-surface-container-low"
                  }`}
                >
                  <span>Window 2 · Corporate ({currency} {selected.window2Balance.toFixed(2)})</span>
                  {!canSplitFolios && <PlanTierBadge tier="pro" />}
                </button>
                {transferPolicy === "restricted" ? (
                  <span className="rounded bg-rose-100 px-2.5 py-1 font-mono text-[11px] text-rose-900">
                    Finalized / Invoiced · W1 ↔ W2 restricted (use Credit Note or Reopen Folio)
                  </span>
                ) : transferPolicy === "controlled" ? (
                  <span className="rounded bg-amber-100 px-2.5 py-1 font-mono text-[11px] text-amber-900">
                    Settled · W1 ↔ W2 requires Manager/Accountant reason &amp; confirmation
                  </span>
                ) : null}
              </div>

              {/* Append-Only Ledger Table */}
              <div className="border border-light-outline-variant rounded-lg divide-y divide-light-outline-variant">
                {visibleCharges.length === 0 ? (
                  <div className="p-6 text-center text-body-sm text-light-on-surface-variant">
                    No line items in this folio window yet.
                  </div>
                ) : (
                  visibleCharges.map((item) => (
                    <div
                      key={item.id}
                      className={`px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-body-sm ${
                        item.isVoided ? "opacity-50 line-through bg-light-surface-container-low" : ""
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-light-secondary-container text-light-on-secondary-container px-1.5 py-0.5 font-mono text-[10px] uppercase">
                            W{item.windowNo || 1} · {item.category}
                          </span>
                          <span className={item.isCredit ? "text-success font-label" : "text-light-on-surface"}>
                            {item.label}
                          </span>
                        </div>
                        {item.isVoided && (
                          <div className="text-[11px] text-light-error no-underline">
                            VOIDED: {item.voidReason}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`font-mono text-mono-sm ${item.isCredit ? "text-success" : ""}`}>
                          {item.amount < 0 ? "-" : ""}
                          {currency} {Math.abs(item.amount).toFixed(2)}
                        </span>
                        {!item.isVoided && canWrite && (
                          <>
                            {transferPolicy === "allowed" && (
                              <button
                                type="button"
                                title={`Transfer to Window ${item.windowNo === 2 ? 1 : 2}`}
                                onClick={() => handleTransferWindow(item)}
                                className="rounded border border-light-outline-variant px-2 py-0.5 font-mono text-[11px] hover:bg-light-surface-container-low"
                              >
                                → W{item.windowNo === 2 ? 1 : 2}
                              </button>
                            )}
                            {transferPolicy === "controlled" && canRefund && (
                              <button
                                type="button"
                                title={`Controlled transfer to Window ${item.windowNo === 2 ? 1 : 2} (requires reason & confirmation)`}
                                onClick={() => handleTransferWindow(item)}
                                className="rounded border border-amber-400 bg-amber-50 text-amber-900 px-2 py-0.5 font-mono text-[11px] hover:bg-amber-100"
                              >
                                → W{item.windowNo === 2 ? 1 : 2}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setVoidTarget(item);
                                setVoidReason("");
                              }}
                              className="rounded border border-light-error/40 text-light-error px-2 py-0.5 font-label text-[11px] hover:bg-light-error-container/40"
                            >
                              Void
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Actions Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadTaxPdf(activeWindow)}
                    className="rounded bg-light-secondary text-light-on-secondary px-3.5 py-2 font-label text-label-sm"
                  >
                    Download Legal Tax PDF ({activeWindow === "all" ? "Full" : `Window ${activeWindow}`})
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmailInvOpen(true)}
                    className="rounded border border-light-primary text-light-primary px-3.5 py-2 font-label text-label-sm hover:bg-light-primary-container/40"
                  >
                    Email Tax PDF
                  </button>
                  {canRefund && (
                    <button
                      type="button"
                      onClick={() => setRefundOpen(true)}
                      className="rounded border border-light-error/50 text-light-error px-3 py-2 font-label text-label-sm"
                    >
                      Issue Refund
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="font-headline text-title-md tabular-nums">
                    Balance Due:{" "}
                    <span className={selected.balance > 0 ? "text-warning" : "text-success"}>
                      {currency} {selected.balance.toFixed(2)}
                    </span>
                  </div>
                  {canWrite && selected.balance > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetWin: 1 | 2 = activeWindow === "2" ? 2 : 1;
                        const bal =
                          activeWindow === "2"
                            ? selected.window2Balance
                            : activeWindow === "1"
                              ? selected.window1Balance
                              : selected.balance;
                        setPayWindow(targetWin);
                        setPayAmount((bal > 0 ? bal : selected.balance).toFixed(2));
                        setPayOpen(true);
                      }}
                      className="rounded-lg bg-light-primary hover:opacity-95 text-light-on-primary px-4 py-2 font-label text-label-sm shadow-sm"
                    >
                      Record Payment / Mark Paid
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modal: Post Incidental Charge */}
      <Modal
        open={chargeOpen}
        onClose={() => setChargeOpen(false)}
        title={`Post Folio Charge · ${selected?.id ?? ""}`}
        subtitle="Restaurant, Minibar, Spa, Laundry, Late Checkout, or Discount"
      >
        <form onSubmit={handlePostCharge} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Category</span>
              <select
                value={chCategory}
                onChange={(e) => setChCategory(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              >
                <option value="fnb">Restaurant / F&amp;B</option>
                <option value="minibar">Minibar</option>
                <option value="spa">Spa &amp; Wellness</option>
                <option value="laundry">Laundry</option>
                <option value="transport">Airport Transfer</option>
                <option value="fee">Late Checkout / Fee</option>
                <option value="room">Room Adjustment</option>
                <option value="discount">Guest Discount (Credit)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Split Folio Window</span>
              <select
                value={chWindow}
                onChange={(e) => setChWindow(Number(e.target.value) as 1 | 2)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              >
                <option value={1}>Window 1 — Guest Account</option>
                <option value={2}>Window 2 — Corporate / Company</option>
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Description</span>
            <input
              required
              placeholder="e.g. Room Service Dinner + Sparkling Water"
              value={chDesc}
              onChange={(e) => setChDesc(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Quantity</span>
              <input
                type="number"
                min="1"
                required
                value={chQty}
                onChange={(e) => setChQty(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Unit Price ({currency})</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={chPrice}
                onChange={(e) => setChPrice(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
          </div>
          {chCategory !== "discount" && (
            <label className="flex items-center gap-2 text-body-sm">
              <input
                type="checkbox"
                checked={chApplyTax}
                onChange={(e) => setChApplyTax(e.target.checked)}
              />
              <span>Apply property tax ({selectedProperty.taxRatePct}% {selectedProperty.taxMode})</span>
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setChargeOpen(false)} className="rounded border border-light-outline-variant px-4 py-2 text-label-md">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md">
              Post Charge
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Record Payment with Receipt Ref # */}
      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={`Record Payment · ${selected?.id ?? ""}`}
        subtitle="Automatically tracks against your active Front-Desk Cash Shift"
      >
        <form onSubmit={handleRecordPayment} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Amount ({currency})</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Payment Method</span>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              >
                <option value="Cash">Cash</option>
                <option value="Card POS Terminal">Card POS Terminal</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="City Ledger">City Ledger (Corporate)</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Receipt / POS Slip / Bank Ref #</span>
              <input
                placeholder="e.g. POS-98412 / TXN-771"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Apply to Window</span>
              <select
                value={payWindow}
                onChange={(e) => setPayWindow(Number(e.target.value) as 1 | 2)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              >
                <option value={1}>Window 1 — Guest</option>
                <option value={2}>Window 2 — Corporate</option>
              </select>
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayOpen(false)} className="rounded border border-light-outline-variant px-4 py-2 text-label-md">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md">
              Apply Payment
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Controlled Settled-Folio Transfer */}
      {controlledTransferTarget && (
        <Modal
          open={!!controlledTransferTarget}
          onClose={() => setControlledTransferTarget(null)}
          title={`Controlled Transfer · Window ${controlledTransferTarget.windowNo || 1} → Window ${controlledTransferTarget.windowNo === 2 ? 1 : 2}`}
          subtitle={`${controlledTransferTarget.label} (${currency} ${Math.abs(controlledTransferTarget.amount).toFixed(2)}) on Settled Folio ${selected?.id ?? ""}`}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleTransferWindow(controlledTransferTarget, {
                reason: controlledTransferReason,
                confirmed: controlledTransferConfirm,
              });
            }}
            className="space-y-3"
          >
            <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              This folio is already <strong>Settled</strong> (not yet finalized/invoiced). Moving charges between Guest (W1) and Corporate (W2) will immediately recalculate both window balances and log an immutable audit entry.
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Mandatory Audit Reason</span>
              <input
                required
                minLength={3}
                placeholder="e.g. Company confirmed room charge coverage after checkout"
                value={controlledTransferReason}
                onChange={(e) => setControlledTransferReason(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
            <label className="flex items-start gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                required
                checked={controlledTransferConfirm}
                onChange={(e) => setControlledTransferConfirm(e.target.checked)}
                className="mt-0.5 accent-light-primary"
              />
              <span>I confirm this controlled transfer and acknowledge that Window 1 &amp; Window 2 balances will be recalculated.</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setControlledTransferTarget(null)}
                className="rounded border border-light-outline-variant px-4 py-2 text-label-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !controlledTransferConfirm || controlledTransferReason.trim().length < 3}
                className="rounded bg-amber-700 text-white px-4 py-2 font-label text-label-md disabled:opacity-60"
              >
                {busy ? "Transferring..." : "Confirm Controlled Transfer"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Void Charge */}
      {voidTarget && (
        <Modal
          open={!!voidTarget}
          onClose={() => setVoidTarget(null)}
          title="Void Folio Charge (Audited)"
          subtitle={`${voidTarget.label} (${currency} ${Math.abs(voidTarget.amount).toFixed(2)})`}
        >
          <form onSubmit={handleVoidCharge} className="space-y-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Mandatory Audit Reason</span>
              <input
                required
                minLength={3}
                placeholder="e.g. Guest disputed minibar item — verified unopened"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setVoidTarget(null)} className="rounded border border-light-outline-variant px-4 py-2 text-label-md">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="rounded bg-light-error text-light-on-error px-4 py-2 font-label text-label-md">
                Confirm Audited Void
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Issue Refund */}
      <Modal open={refundOpen} onClose={() => setRefundOpen(false)} title={`Issue Refund · ${selected?.id ?? ""}`}>
        <form onSubmit={handleRefund} className="space-y-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Refund Amount ({currency})</span>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Reason (logged to Audit Trail)</span>
            <input
              required
              minLength={3}
              placeholder="e.g. Early departure refund"
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRefundOpen(false)} className="rounded border border-light-outline-variant px-4 py-2 text-label-md">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded bg-light-error text-light-on-error px-4 py-2 font-label text-label-md">
              Confirm Refund
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Email Legal Tax Invoice PDF */}
      <Modal
        open={emailInvOpen}
        onClose={() => setEmailInvOpen(false)}
        title={`Email Legal Tax Invoice · ${selected?.id ?? ""}`}
        subtitle={`Attaches the ${activeWindow === "all" ? "Full Folio" : `Window ${activeWindow}`} PDF via Resend`}
      >
        <form onSubmit={handleEmailInvoice} className="space-y-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Recipient Email (leave blank to use guest reservation email)</span>
            <input
              type="email"
              placeholder="guest@example.com or billing@company.com"
              value={emailInvTo}
              onChange={(e) => setEmailInvTo(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEmailInvOpen(false)}
              className="rounded border border-light-outline-variant px-4 py-2 text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
            >
              {busy ? "Sending..." : "Send Tax Invoice PDF"}
            </button>
          </div>
        </form>
      </Modal>
      <FolioCorrectionsPanel onChanged={reload} />
        </>
      )}
    </div>
  );
}
