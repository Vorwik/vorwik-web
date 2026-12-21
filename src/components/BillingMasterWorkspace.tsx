"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Modal } from "@/components/Modal";
import { useBackend } from "@/components/BackendProvider";
import {
  billingApi,
  CorporateAccountDetail,
  DiscountPolicyRule,
  FiscalDocSummary,
  FolioChargeDetail,
  FolioWorkspaceResponse,
  TaxComponentRule,
} from "@/lib/billingApi";

export function BillingMasterWorkspace({
  folioCode,
  propertyId,
  onUpdated,
}: {
  folioCode: string;
  propertyId?: string;
  onUpdated?: () => void;
}) {
  const { hasPermission, isSuperadmin } = useBackend();
  const canWrite = hasPermission("billing:write");
  const canTaxManage = hasPermission("billing:tax:manage");
  const canApproveDiscount = hasPermission("billing:discount:approve");
  const canApproveRefund = hasPermission("billing:refund:approve");
  const canIssueCN = hasPermission("billing:credit_note:issue");

  const [ws, setWs] = useState<FolioWorkspaceResponse | null>(null);
  const [selectedBillId, setSelectedBillId] = useState<string>("all");
  const [corps, setCorps] = useState<CorporateAccountDetail[]>([]);
  const [taxRules, setTaxRules] = useState<TaxComponentRule[]>([]);
  const [discPolicies, setDiscPolicies] = useState<DiscountPolicyRule[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Modals
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [newBillLabel, setNewBillLabel] = useState("Company / Payer Bill");
  const [newBillType, setNewBillType] = useState("company");
  const [newBillPayer, setNewBillPayer] = useState("");
  const [newBillEmail, setNewBillEmail] = useState("");
  const [newBillTaxId, setNewBillTaxId] = useState("");
  const [newBillCorpId, setNewBillCorpId] = useState("");

  const [splitTarget, setSplitTarget] = useState<FolioChargeDetail | null>(null);
  const [splitMode, setSplitMode] = useState<"percentage" | "amount">("percentage");
  const [splitShares, setSplitShares] = useState<{ billId: string; value: string }[]>([]);
  const [splitPreview, setSplitPreview] = useState<{ billId: string; amount: number; taxAmount: number; percentage: number }[] | null>(null);

  const [discModalOpen, setDiscModalOpen] = useState(false);
  const [discType, setDiscType] = useState<"percentage" | "fixed">("percentage");
  const [discVal, setDiscVal] = useState("10");
  const [discReason, setDiscReason] = useState("");

  const [advModalOpen, setAdvModalOpen] = useState(false);
  const [advAmount, setAdvAmount] = useState("");
  const [advMethod, setAdvMethod] = useState("Cash");
  const [advRef, setAdvRef] = useState("");
  const [advIsAdvance, setAdvIsAdvance] = useState(true);

  const [taxModalOpen, setTaxModalOpen] = useState(false);
  const [txCode, setTxCode] = useState("VAT");
  const [txName, setTxName] = useState("Value Added Tax");
  const [txRate, setTxRate] = useState("18");
  const [txMode, setTxMode] = useState<"exclusive" | "inclusive">("exclusive");
  const [txCompound, setTxCompound] = useState(false);
  const [txCats, setTxCats] = useState("all");

  const [routingModalOpen, setRoutingModalOpen] = useState(false);
  const [routeArr, setRouteArr] = useState("guest_all");
  const [routeCorpId, setRouteCorpId] = useState("");

  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [pdfPreviewDoc, setPdfPreviewDoc] = useState<FiscalDocSummary | null>(null);
  const [cnTarget, setCnTarget] = useState<FiscalDocSummary | null>(null);
  const [cnAmount, setCnAmount] = useState("");
  const [cnReason, setCnReason] = useState("");

  const [refModalOpen, setRefModalOpen] = useState(false);
  const [refAmount, setRefAmount] = useState("");
  const [refMethod, setRefMethod] = useState("Cash");
  const [refPayId, setRefPayId] = useState("");
  const [refReason, setRefReason] = useState("");

  const [delivTarget, setDelivTarget] = useState<FiscalDocSummary | null>(null);
  const [delivEmail, setDelivEmail] = useState("");
  const [delivPhone, setDelivPhone] = useState("");

  const [corrTarget, setCorrTarget] = useState<FolioChargeDetail | null>(null);
  const [corrTargetBillId, setCorrTargetBillId] = useState("");
  const [corrReason, setCorrReason] = useState("");
  const [corrIssueCn, setCorrIssueCn] = useState(true);

  const loadWorkspace = useCallback(async () => {
    if (!folioCode) return;
    setLoading(true);
    setErr(null);
    try {
      const [w, ca, tx] = await Promise.all([
        billingApi.getWorkspace(folioCode, propertyId),
        billingApi.listCorporateAccounts(propertyId).catch(() => []),
        billingApi.listTaxComponents(propertyId).catch(() => []),
      ]);
      setWs(w);
      setCorps(ca);
      setTaxRules(tx);
      setRouteArr(w.folio.billingArrangement || "guest_all");
      setRouteCorpId(w.folio.corporateAccountId || "");
      if (canTaxManage || canApproveDiscount) {
        billingApi.listDiscountPolicies(propertyId).then(setDiscPolicies).catch(() => {});
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load Master Folio workspace");
    } finally {
      setLoading(false);
    }
  }, [folioCode, propertyId, canTaxManage, canApproveDiscount]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const notifyAndReload = async (text: string) => {
    setMsg(text);
    await loadWorkspace();
    onUpdated?.();
  };

  if (loading && !ws) {
    return <div className="rounded-lg border border-light-outline-variant p-4 text-body-sm text-light-on-surface-variant">Loading Master Folio workspace...</div>;
  }
  if (!ws) return null;

  const curr = ws.folio.currencyCode || "USD";
  const bills = ws.bills;
  const invoicedBillIds = new Set<string>();
  let wholeFolioInvoiced = false;
  for (const d of ws.documents) {
    const isInv = d.docType === "invoice" || d.docType === "corporate_invoice";
    const isActiveDoc = !["DRAFT", "VOID", "CANCELLED"].includes((d.status || "").toUpperCase());
    if (isInv && isActiveDoc) {
      if (d.billId) invoicedBillIds.add(d.billId);
      else wholeFolioInvoiced = true;
    }
  }
  const isBillEditable = (bid?: string | null) => {
    if (!bid || wholeFolioInvoiced) return false;
    const b = bills.find((x) => x.id === bid);
    if (!b) return false;
    return (b.status || "").toUpperCase() === "OPEN" && !invoicedBillIds.has(b.id);
  };
  const openEditableBills = bills.filter((b) => isBillEditable(b.id));
  const canCorrectBilling = canApproveRefund || canApproveDiscount || canIssueCN;
  const visibleCharges = ws.charges.filter((c) => selectedBillId === "all" || c.billId === selectedBillId);
  const pendingDiscounts = ws.discountRequests.filter((d) => d.status === "PENDING_APPROVAL");
  const pendingRefunds = ws.refundRequests.filter((r) => r.status === "PENDING_APPROVAL");

  const handleCreateBill = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await billingApi.createBill(
        ws.folio.id,
        {
          label: newBillLabel,
          payerType: newBillType,
          payerName: newBillPayer || newBillLabel,
          payerEmail: newBillEmail,
          payerTaxId: newBillTaxId,
          corporateAccountId: newBillCorpId || null,
        },
        propertyId
      );
      setBillModalOpen(false);
      await notifyAndReload("Created additional payer bill under master folio.");
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Failed to create bill");
    } finally {
      setBusy(false);
    }
  };

  const openSplitForItem = (it: FolioChargeDetail) => {
    setSplitTarget(it);
    setSplitPreview(null);
    setSplitMode("percentage");
    const targets = bills.length >= 2 ? bills.slice(0, 2) : bills;
    setSplitShares(targets.map((b, idx) => ({ billId: b.id, value: idx === 0 ? "50" : "50" })));
  };

  const handlePreviewSplit = async () => {
    if (!splitTarget) return;
    setBusy(true);
    setErr(null);
    try {
      const shares = splitShares.map((s) =>
        splitMode === "percentage" ? { billId: s.billId, percentage: Number(s.value) } : { billId: s.billId, amount: Number(s.value) }
      );
      const res = await billingApi.previewSplit(ws.folio.id, splitTarget.id, { mode: splitMode, shares }, propertyId);
      setSplitPreview(res.allocations as { billId: string; amount: number; taxAmount: number; percentage: number }[]);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Split preview invalid");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmSplit = async () => {
    if (!splitTarget) return;
    setBusy(true);
    setErr(null);
    try {
      const shares = splitShares.map((s) =>
        splitMode === "percentage" ? { billId: s.billId, percentage: Number(s.value) } : { billId: s.billId, amount: Number(s.value) }
      );
      await billingApi.confirmSplit(ws.folio.id, splitTarget.id, { mode: splitMode, shares }, propertyId);
      setSplitTarget(null);
      await notifyAndReload("Charge split cleanly across selected bills with exact decimal reconciliation.");
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Split confirmation failed");
    } finally {
      setBusy(false);
    }
  };

  const handleApplyDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const targetBill = selectedBillId !== "all" ? selectedBillId : bills[0]?.id;
      const res = await billingApi.applyDiscount(
        ws.folio.id,
        {
          billId: targetBill,
          scope: "bill",
          discountType: discType,
          discountValue: Number(discVal),
          reason: discReason,
        },
        propertyId
      );
      setDiscModalOpen(false);
      setDiscReason("");
      await notifyAndReload(
        res.requiresApproval
          ? `Discount (${curr} ${Number(res.discountAmount).toFixed(2)}) queued for Manager approval.`
          : `Discount (${curr} ${Number(res.discountAmount).toFixed(2)}) applied immediately.`
      );
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Discount failed");
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPaymentOrAdv = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const targetBill = selectedBillId !== "all" ? selectedBillId : bills[0]?.id;
      await billingApi.recordPaymentOrAdvance(
        ws.folio.id,
        {
          amount: Number(advAmount),
          method: advMethod,
          referenceNo: advRef,
          isAdvance: advIsAdvance,
          billId: advIsAdvance ? null : targetBill,
        },
        propertyId
      );
      setAdvModalOpen(false);
      setAdvAmount("");
      setAdvRef("");
      await notifyAndReload(advIsAdvance ? "Advance deposit recorded safely (held unallocated until applied)." : "Payment recorded and allocated.");
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Payment failed");
    } finally {
      setBusy(false);
    }
  };

  const handleIssueDocument = async (docType: "proforma" | "invoice" | "receipt") => {
    setBusy(true);
    setErr(null);
    try {
      const targetBill = selectedBillId !== "all" ? selectedBillId : null;
      const res = await billingApi.issueDocument(ws.folio.id, { docType, billId: targetBill }, propertyId);
      await notifyAndReload(`Issued sequential ${docType.toUpperCase()} #${res.docNumber}`);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Document issuance failed");
    } finally {
      setBusy(false);
    }
  };

  const handleOpenPdfPreview = async (doc: FiscalDocSummary) => {
    setBusy(true);
    setErr(null);
    try {
      const url = await billingApi.fetchPdfBlobUrl(`${doc.downloadUrl}?inline=true`);
      setPdfPreviewUrl(url);
      setPdfPreviewDoc(doc);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Could not load PDF preview");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
        <div>
          <div className="font-headline text-title-sm text-light-on-surface">
            Master Folio Engine (Requirement 4.5) · {ws.folio.id}
          </div>
          <div className="text-[12px] text-light-on-surface-variant">
            Arrangement: <span className="font-mono font-semibold">{ws.folio.billingArrangement}</span> · Advance Pool:{" "}
            <span className="font-mono font-semibold text-light-primary">
              {curr} {ws.folio.advanceBalance.toFixed(2)}
            </span>{" "}
            · Business Date: <span className="font-mono">{ws.folio.propertyBusinessDate}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {canWrite && (
            <>
              <button type="button" onClick={() => setBillModalOpen(true)} className="rounded border border-light-outline-variant px-2.5 py-1 text-label-sm">
                + Bill / Payer
              </button>
              <button
                type="button"
                onClick={() => {
                  setErr(null);
                  setRoutingModalOpen(true);
                  billingApi.listCorporateAccounts(propertyId).then(setCorps).catch(() => {});
                }}
                className="rounded border border-light-outline-variant px-2.5 py-1 text-label-sm"
              >
                Corporate Routing
              </button>
              <button type="button" onClick={() => setDiscModalOpen(true)} className="rounded border border-light-outline-variant px-2.5 py-1 text-label-sm">
                Discount
              </button>
              <button type="button" onClick={() => { setAdvIsAdvance(true); setAdvModalOpen(true); }} className="rounded border border-light-outline-variant px-2.5 py-1 text-label-sm">
                + Advance Deposit
              </button>
              {ws.folio.advanceBalance > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await billingApi.applyAdvances(ws.folio.id, selectedBillId !== "all" ? selectedBillId : undefined, propertyId);
                    await notifyAndReload("Available advances allocated to open bill balance.");
                    setBusy(false);
                  }}
                  className="rounded bg-light-secondary-container text-light-on-secondary-container px-2.5 py-1 font-label text-label-sm"
                >
                  Apply Advance
                </button>
              )}
              <button type="button" onClick={() => setRefModalOpen(true)} className="rounded border border-light-error/40 text-light-error px-2.5 py-1 text-label-sm">
                Request Refund
              </button>
            </>
          )}
          {canTaxManage && (
            <button type="button" onClick={() => setTaxModalOpen(true)} className="rounded border border-light-outline-variant px-2.5 py-1 text-label-sm">
              Taxes &amp; Limits
            </button>
          )}
        </div>
      </div>

      {msg && <div className="rounded border border-success/40 bg-success-container/40 px-3 py-2 text-body-sm text-on-success-container">{msg}</div>}
      {err && <div className="rounded border border-light-error/40 bg-light-error-container/60 px-3 py-2 text-body-sm text-light-on-error-container">{err}</div>}

      {/* Bills Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => setSelectedBillId("all")}
          className={`rounded-lg border p-3 text-left ${selectedBillId === "all" ? "border-light-primary bg-light-primary-container/25" : "border-light-outline-variant"}`}
        >
          <div className="text-[11px] uppercase tracking-wider text-light-on-surface-variant">All Bills (Consolidated)</div>
          <div className="mt-1 font-mono text-mono-md font-bold">
            Total {curr} {ws.folio.total.toFixed(2)} · Bal {curr} {ws.folio.balance.toFixed(2)}
          </div>
        </button>
        {bills.map((b) => (
          <div
            key={b.id}
            onClick={() => setSelectedBillId(b.id)}
            className={`cursor-pointer rounded-lg border p-3 ${selectedBillId === b.id ? "border-light-primary bg-light-primary-container/25" : "border-light-outline-variant"}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-sm">
                Bill #{b.billNumber} · {b.label}
              </span>
              <span className="rounded-full bg-light-surface-container-low px-2 py-0.5 text-[10px] font-semibold">{b.status}</span>
            </div>
            <div className="text-[12px] text-light-on-surface-variant truncate">{b.payerName} ({b.payerType})</div>
            <div className="mt-1 flex items-center justify-between font-mono text-mono-sm">
              <span>Bal: {curr} {b.balanceAmount.toFixed(2)}</span>
              {canWrite && b.status !== "CLOSED" && (
                <button
                  type="button"
                  onClick={async (ev) => {
                    ev.stopPropagation();
                    setBusy(true);
                    await billingApi.updateBill(b.id, { finalize: true }, propertyId);
                    await notifyAndReload(`Bill #${b.billNumber} finalized and locked.`);
                    setBusy(false);
                  }}
                  className="text-[11px] text-light-primary underline"
                >
                  Finalize
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Pending Approvals for Managers */}
      {(pendingDiscounts.length > 0 || pendingRefunds.length > 0) && (
        <div className="rounded-lg border border-warning bg-warning-container/25 p-3 space-y-2">
          <div className="font-label text-label-sm">Pending Financial Approvals</div>
          {pendingDiscounts.map((dr) => (
            <div key={dr.id} className="flex flex-wrap items-center justify-between gap-2 text-body-sm">
              <span>
                Discount {curr} {dr.discountAmount.toFixed(2)} — {dr.reason} (by {dr.requestedBy})
              </span>
              {canApproveDiscount && (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await billingApi.approveDiscount(dr.id, "Approved via billing console", propertyId);
                      await notifyAndReload("Discount approved and applied.");
                    }}
                    className="rounded bg-light-primary text-light-on-primary px-2.5 py-1 text-[11px]"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await billingApi.rejectDiscount(dr.id, "Rejected", propertyId);
                      await notifyAndReload("Discount request rejected.");
                    }}
                    className="rounded border border-light-error text-light-error px-2.5 py-1 text-[11px]"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
          {pendingRefunds.map((rr) => (
            <div key={rr.id} className="flex flex-wrap items-center justify-between gap-2 text-body-sm">
              <span>
                Refund {curr} {rr.amount.toFixed(2)} ({rr.refundMethod}) — {rr.reason} (by {rr.requestedBy})
              </span>
              {canApproveRefund && (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await billingApi.approveRefundRequest(rr.id, { confirmExternalCompleted: true, decisionNote: "Approved" }, propertyId);
                      await notifyAndReload("Refund approved & completed.");
                    }}
                    className="rounded bg-light-primary text-light-on-primary px-2.5 py-1 text-[11px]"
                  >
                    Approve &amp; Disburse
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await billingApi.rejectRefundRequest(rr.id, "Declined", propertyId);
                      await notifyAndReload("Refund request declined.");
                    }}
                    className="rounded border border-light-error text-light-error px-2.5 py-1 text-[11px]"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Multi-Bill Charge Actions (Move / Split / Snapshot) */}
      <div className="space-y-1.5">
        <div className="font-label text-label-sm text-light-on-surface-variant">Itemized Charges, Tax Snapshots &amp; Bill Split Controls</div>
        <div className="max-h-64 overflow-y-auto divide-y divide-light-outline-variant rounded border border-light-outline-variant">
          {visibleCharges.map((ch) => (
            <div key={ch.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-body-sm">
              <div className="min-w-0 flex-1">
                <div className={`truncate ${ch.isVoided ? "line-through text-light-on-surface-variant" : "font-medium"}`}>
                  {ch.label}
                </div>
                <div className="text-[11px] text-light-on-surface-variant">
                  {ch.category} · src: {ch.sourceModule} · tax: {curr} {ch.taxAmount.toFixed(2)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold">
                  {ch.isCredit || ch.amount < 0 ? "-" : ""}
                  {curr} {Math.abs(ch.amount).toFixed(2)}
                </span>
                {canWrite && isBillEditable(ch.billId) && !ch.isVoided && !ch.isCredit && ch.amount > 0 && openEditableBills.length >= 2 && (
                  <>
                    <select
                      aria-label="Move charge to bill"
                      value={ch.billId || ""}
                      onChange={async (ev) => {
                        if (!ev.target.value) return;
                        await billingApi.moveChargeToBill(ws.folio.id, ch.id, ev.target.value, propertyId);
                        await notifyAndReload("Charge moved to target bill.");
                      }}
                      className="rounded border border-light-outline-variant px-1.5 py-0.5 text-[11px]"
                    >
                      {openEditableBills.map((b) => (
                        <option key={b.id} value={b.id}>
                          Bill #{b.billNumber}
                        </option>
                      ))}
                    </select>
                    <button type="button" onClick={() => openSplitForItem(ch)} className="rounded border border-light-outline-variant px-2 py-0.5 text-[11px] hover:bg-light-surface-container-low">
                      Split
                    </button>
                  </>
                )}
                {canCorrectBilling && !isBillEditable(ch.billId) && !ch.isVoided && !ch.isCredit && ch.amount > 0 && bills.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      const other = bills.find((b) => b.id !== ch.billId) ?? bills[0];
                      setCorrTarget(ch);
                      setCorrTargetBillId(other?.id || "");
                      setCorrReason("");
                      setCorrIssueCn(true);
                    }}
                    className="rounded border border-amber-400 bg-amber-50 text-amber-900 px-2 py-0.5 text-[11px] hover:bg-amber-100"
                  >
                    Request Billing Correction
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        {ws.splitGroups.filter((sg) => sg.status === "APPLIED").length > 0 && canWrite && (
          <div className="flex flex-wrap gap-2 pt-1">
            {ws.splitGroups
              .filter((sg) => sg.status === "APPLIED")
              .map((sg) => (
                <button
                  key={sg.id}
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setErr(null);
                    try {
                      await billingApi.restoreSplit(sg.id, propertyId);
                      await notifyAndReload("Restored open split back to original single charge.");
                    } catch (e2) {
                      setErr(e2 instanceof Error ? e2.message : "Could not restore split");
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="rounded border border-light-outline-variant px-2 py-0.5 text-[11px] hover:bg-light-surface-container-low disabled:opacity-50"
                >
                  {busy ? "Restoring..." : `Restore Split (${curr} ${sg.originalAmount.toFixed(2)})`}
                </button>
              ))}
          </div>
        )}
      </div>

      {/* Sequential Fiscal Documents (Invoices, Pro Forma, Receipts, Credit Notes & Deliveries) */}
      <div className="space-y-2 border-t border-light-outline-variant pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-label text-label-sm text-light-on-surface-variant">Sequential Fiscal Documents &amp; Delivery</div>
          {canWrite && (
            <div className="flex flex-wrap gap-1.5">
              <button type="button" disabled={busy} onClick={() => void handleIssueDocument("proforma")} className="rounded border border-light-outline-variant px-2.5 py-1 text-label-sm">
                Issue Pro Forma
              </button>
              <button type="button" disabled={busy} onClick={() => void handleIssueDocument("invoice")} className="rounded bg-light-primary text-light-on-primary px-3 py-1 font-label text-label-sm">
                Issue Sequential Tax Invoice
              </button>
              <button type="button" disabled={busy} onClick={() => void handleIssueDocument("receipt")} className="rounded border border-light-outline-variant px-2.5 py-1 text-label-sm">
                Issue Official Receipt
              </button>
            </div>
          )}
        </div>
        {ws.documents.length > 0 && (
          <div className="divide-y divide-light-outline-variant rounded border border-light-outline-variant">
            {ws.documents.map((doc) => (
              <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-body-sm">
                <div>
                  <span className="font-mono font-semibold text-light-primary">{doc.docNumber}</span>{" "}
                  <span className="text-[11px] uppercase text-light-on-surface-variant">
                    ({doc.docType} · {doc.status} · {doc.issueDate})
                  </span>
                  <div className="text-[11px] text-light-on-surface-variant">
                    Payer: {doc.payerName} · Total: {curr} {doc.totalAmount.toFixed(2)} · Bal: {curr} {doc.balanceAmount.toFixed(2)}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => void handleOpenPdfPreview(doc)} className="rounded border border-light-outline-variant px-2 py-1 text-[11px]">
                    Preview PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDelivTarget(doc);
                      setDelivEmail("");
                      setDelivPhone("");
                    }}
                    className="rounded border border-light-outline-variant px-2 py-1 text-[11px]"
                  >
                    Send Email / WhatsApp ({doc.sentCount})
                  </button>
                  {canIssueCN && (doc.docType === "invoice" || doc.docType === "corporate_invoice") && (
                    <button
                      type="button"
                      onClick={() => {
                        setCnTarget(doc);
                        setCnAmount(String(doc.totalAmount));
                        setCnReason("");
                      }}
                      className="rounded border border-light-error/40 text-light-error px-2 py-1 text-[11px]"
                    >
                      Issue Credit Note
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {corrTarget && (
        <Modal
          open={!!corrTarget}
          onClose={() => setCorrTarget(null)}
          title="Request Billing Correction (Audited Reversal & Reallocation)"
          subtitle={`${corrTarget.label} · ${curr} ${corrTarget.amount.toFixed(2)}`}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setErr(null);
              try {
                const res = await billingApi.reallocateCorrection(
                  ws.folio.id,
                  {
                    itemId: corrTarget.id,
                    targetBillId: corrTargetBillId,
                    reason: corrReason.trim(),
                    issueCreditNoteIfInvoiced: corrIssueCn,
                  },
                  propertyId
                );
                setCorrTarget(null);
                const cnNote = res.creditNoteNumber ? ` Issued Credit Note ${String(res.creditNoteNumber)}.` : "";
                await notifyAndReload(`Billing correction posted (reversal + reallocated charge).${cnNote}`);
              } catch (e2) {
                setErr(e2 instanceof Error ? e2.message : "Billing correction failed");
              } finally {
                setBusy(false);
              }
            }}
            className="space-y-3"
          >
            <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              Because this bill is locked (Finalized, Settled, Closed, or Tax Invoiced), VORWIK will <strong>not</strong> edit the original charge in place. Instead, it posts an immutable negative reversal on the source bill and a corrected charge on the target bill with full audit trail.
            </div>
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-label">Reallocate To Target Bill</span>
              <select
                required
                value={corrTargetBillId}
                onChange={(e) => setCorrTargetBillId(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              >
                {bills
                  .filter((b) => b.id !== corrTarget.billId)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      Bill #{b.billNumber} · {b.label} ({b.status})
                    </option>
                  ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-label">Mandatory Audit Reason (min 5 chars)</span>
              <input
                required
                minLength={5}
                placeholder="e.g. Restaurant charge was wrongly allocated to Company Bill instead of Guest Bill"
                value={corrReason}
                onChange={(e) => setCorrReason(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
            <label className="flex items-start gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={corrIssueCn}
                onChange={(e) => setCorrIssueCn(e.target.checked)}
                className="mt-0.5 accent-light-primary"
              />
              <span>Automatically issue a linked Credit Note if a Tax Invoice was already issued on the source bill.</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCorrTarget(null)} className="rounded border px-3 py-1.5 text-label-sm">
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || corrReason.trim().length < 5 || !corrTargetBillId}
                className="rounded bg-amber-700 text-white px-4 py-1.5 text-label-sm disabled:opacity-60"
              >
                {busy ? "Posting Correction..." : "Post Reversal & Reallocate"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modals */}
      <Modal open={billModalOpen} onClose={() => setBillModalOpen(false)} title="Create Payer Bill under Master Folio">
        <form onSubmit={handleCreateBill} className="space-y-3">
          <input required placeholder="Bill label (e.g. Company Room Bill)" value={newBillLabel} onChange={(e) => setNewBillLabel(e.target.value)} className="w-full rounded border border-light-outline-variant px-3 py-2 text-body-sm" />
          <div className="grid grid-cols-2 gap-2">
            <select value={newBillType} onChange={(e) => setNewBillType(e.target.value)} className="rounded border border-light-outline-variant px-3 py-2 text-body-sm">
              <option value="company">Company / Corporate</option>
              <option value="institution">Institution</option>
              <option value="guest">Guest Split</option>
              <option value="other">Other Payer</option>
            </select>
            <select value={newBillCorpId} onChange={(e) => setNewBillCorpId(e.target.value)} className="rounded border border-light-outline-variant px-3 py-2 text-body-sm">
              <option value="">-- Optional Corporate Account --</option>
              {corps.map((c) => (
                <option key={c.id} value={c.id}>{c.companyName} ({c.contractCode})</option>
              ))}
            </select>
          </div>
          <input placeholder="Payer Legal Name" value={newBillPayer} onChange={(e) => setNewBillPayer(e.target.value)} className="w-full rounded border border-light-outline-variant px-3 py-2 text-body-sm" />
          <div className="grid grid-cols-2 gap-2">
            <input placeholder="Payer Email" value={newBillEmail} onChange={(e) => setNewBillEmail(e.target.value)} className="rounded border border-light-outline-variant px-3 py-2 text-body-sm" />
            <input placeholder="Payer Tax / VAT ID" value={newBillTaxId} onChange={(e) => setNewBillTaxId(e.target.value)} className="rounded border border-light-outline-variant px-3 py-2 text-body-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBillModalOpen(false)} className="rounded border px-3 py-1.5 text-label-sm">Cancel</button>
            <button type="submit" disabled={busy} className="rounded bg-light-primary text-light-on-primary px-4 py-1.5 text-label-sm">Create Bill</button>
          </div>
        </form>
      </Modal>

      {splitTarget && (
        <Modal open={!!splitTarget} onClose={() => setSplitTarget(null)} title={`Split Charge · ${splitTarget.label}`} subtitle={`Original: ${curr} ${splitTarget.amount.toFixed(2)}`}>
          <div className="space-y-3">
            <select value={splitMode} onChange={(e) => { setSplitMode(e.target.value as "percentage" | "amount"); setSplitPreview(null); }} className="w-full rounded border border-light-outline-variant px-3 py-2 text-body-sm">
              <option value="percentage">Split by Percentage (must total 100%)</option>
              <option value="amount">Split by Exact Amount (must equal {curr} {splitTarget.amount.toFixed(2)})</option>
            </select>
            {splitShares.map((s, idx) => (
              <div key={idx} className="grid grid-cols-2 gap-2">
                <select value={s.billId} onChange={(e) => { const next = [...splitShares]; next[idx].billId = e.target.value; setSplitShares(next); }} className="rounded border px-2 py-1.5 text-body-sm">
                  {bills.map((b) => <option key={b.id} value={b.id}>Bill #{b.billNumber} · {b.label}</option>)}
                </select>
                <input type="number" step="0.01" value={s.value} onChange={(e) => { const next = [...splitShares]; next[idx].value = e.target.value; setSplitShares(next); }} className="rounded border px-2 py-1.5 font-mono text-mono-sm" />
              </div>
            ))}
            {splitPreview && (
              <div className="rounded bg-light-surface-container-low p-2.5 text-body-sm space-y-1">
                <div className="font-label text-label-sm">Preview Allocation:</div>
                {splitPreview.map((p, i) => (
                  <div key={i} className="font-mono text-mono-sm">Share {i + 1}: {curr} {p.amount.toFixed(2)} ({p.percentage}% · Tax {p.taxAmount.toFixed(2)})</div>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={handlePreviewSplit} className="rounded border px-3 py-1.5 text-label-sm">Preview</button>
              <button type="button" onClick={handleConfirmSplit} disabled={busy} className="rounded bg-light-primary text-light-on-primary px-4 py-1.5 text-label-sm">Confirm Split</button>
            </div>
          </div>
        </Modal>
      )}

      <Modal open={discModalOpen} onClose={() => setDiscModalOpen(false)} title="Apply Controlled Discount">
        <form onSubmit={handleApplyDiscount} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <select value={discType} onChange={(e) => setDiscType(e.target.value as "percentage" | "fixed")} className="rounded border px-3 py-2 text-body-sm">
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed ({curr})</option>
            </select>
            <input type="number" step="0.01" min="0.01" required value={discVal} onChange={(e) => setDiscVal(e.target.value)} className="rounded border px-3 py-2 font-mono text-mono-sm" />
          </div>
          <input required minLength={3} placeholder="Reason (mandatory for audit / approval)" value={discReason} onChange={(e) => setDiscReason(e.target.value)} className="w-full rounded border px-3 py-2 text-body-sm" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDiscModalOpen(false)} className="rounded border px-3 py-1.5 text-label-sm">Cancel</button>
            <button type="submit" disabled={busy} className="rounded bg-light-primary text-light-on-primary px-4 py-1.5 text-label-sm">Submit Discount</button>
          </div>
        </form>
      </Modal>

      <Modal open={advModalOpen} onClose={() => setAdvModalOpen(false)} title="Record Advance Deposit">
        <form onSubmit={handleRecordPaymentOrAdv} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <input type="number" step="0.01" min="0.01" required placeholder={`Amount (${curr})`} value={advAmount} onChange={(e) => setAdvAmount(e.target.value)} className="rounded border px-3 py-2 font-mono text-mono-sm" />
            <select value={advMethod} onChange={(e) => setAdvMethod(e.target.value)} className="rounded border px-3 py-2 text-body-sm">
              <option value="Cash">Cash</option>
              <option value="Card">Card POS</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </div>
          <input placeholder="Receipt / Bank Reference" value={advRef} onChange={(e) => setAdvRef(e.target.value)} className="w-full rounded border px-3 py-2 text-body-sm" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAdvModalOpen(false)} className="rounded border px-3 py-1.5 text-label-sm">Cancel</button>
            <button type="submit" disabled={busy} className="rounded bg-light-primary text-light-on-primary px-4 py-1.5 text-label-sm">Save Advance</button>
          </div>
        </form>
      </Modal>

      <Modal open={routingModalOpen} onClose={() => setRoutingModalOpen(false)} title="Corporate & Split Billing Arrangement">
        <div className="space-y-3">
          <select value={routeArr} onChange={(e) => setRouteArr(e.target.value)} className="w-full rounded border px-3 py-2 text-body-sm">
            <option value="guest_all">Guest Pays All Charges</option>
            <option value="company_all">Company Pays All Eligible Charges (Bill 2)</option>
            <option value="company_room">Company Pays Room &amp; Taxes; Guest Pays Extras</option>
            <option value="company_categories">Company Pays Selected Categories</option>
            <option value="hybrid">Custom Hybrid Split</option>
          </select>
          <select value={routeCorpId} onChange={(e) => setRouteCorpId(e.target.value)} className="w-full rounded border px-3 py-2 text-body-sm">
            <option value="">-- Select Corporate Account --</option>
            {corps.filter((c) => c.isActive !== false).map((c) => <option key={c.id} value={c.id}>{c.companyName} (Limit: {curr} {c.creditLimit.toFixed(0)})</option>)}
          </select>
          {corps.filter((c) => c.isActive !== false).length === 0 && (
            <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
              No active corporate accounts yet. Add one under the <strong>Corporate AR &amp; Aging</strong> tab first.
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRoutingModalOpen(false)} className="rounded border px-3 py-1.5 text-label-sm">Cancel</button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await billingApi.configureRouting(ws.folio.id, { billingArrangement: routeArr, corporateAccountId: routeCorpId || null }, propertyId);
                  setRoutingModalOpen(false);
                  await notifyAndReload("Billing arrangement updated.");
                } catch (e2) {
                  setErr(e2 instanceof Error ? e2.message : "Could not update routing");
                } finally {
                  setBusy(false);
                }
              }}
              className="rounded bg-light-primary text-light-on-primary px-4 py-1.5 text-label-sm"
            >
              Save Routing
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={refModalOpen} onClose={() => setRefModalOpen(false)} title="Request Payment Refund">
        <div className="space-y-3">
          <select value={refPayId} onChange={(e) => setRefPayId(e.target.value)} className="w-full rounded border px-3 py-2 text-body-sm">
            <option value="">-- Folio Total Refund Pool --</option>
            {ws.payments.map((p) => (
              <option key={p.id} value={p.id}>{p.paymentCode} · {p.method} · {curr} {p.amount.toFixed(2)} (Refunded: {p.refundedAmount.toFixed(2)})</option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" step="0.01" min="0.01" placeholder={`Amount (${curr})`} value={refAmount} onChange={(e) => setRefAmount(e.target.value)} className="rounded border px-3 py-2 font-mono text-mono-sm" />
            <select value={refMethod} onChange={(e) => setRefMethod(e.target.value)} className="rounded border px-3 py-2 text-body-sm">
              <option value="Cash">Cash</option>
              <option value="Card">Card Reversal</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </div>
          <input placeholder="Mandatory refund reason" value={refReason} onChange={(e) => setRefReason(e.target.value)} className="w-full rounded border px-3 py-2 text-body-sm" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRefModalOpen(false)} className="rounded border px-3 py-1.5 text-label-sm">Cancel</button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await billingApi.createRefundRequest(ws.folio.id, { paymentId: refPayId || null, amount: Number(refAmount), refundMethod: refMethod, reason: refReason }, propertyId);
                  setRefModalOpen(false);
                  await notifyAndReload("Refund request logged for manager approval.");
                } catch (e2) {
                  setErr(e2 instanceof Error ? e2.message : "Refund request failed");
                } finally {
                  setBusy(false);
                }
              }}
              className="rounded bg-light-error text-light-on-error px-4 py-1.5 text-label-sm"
            >
              Submit Refund Request
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={taxModalOpen} onClose={() => setTaxModalOpen(false)} title="Property Tax Components & Role Discount Caps" size="lg">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="font-label text-label-sm">Configured Tax &amp; Service Charge Rules ({taxRules.length})</div>
            {taxRules.map((tr) => (
              <div key={tr.id} className="flex items-center justify-between rounded border px-3 py-1.5 text-body-sm">
                <span>
                  <strong>{tr.code}</strong> · {tr.name} ({tr.rateValue}% {tr.taxMode}{tr.isCompound ? ", compound" : ""}) · [{tr.applicableCategories.join(", ")}]
                </span>
                <button type="button" onClick={async () => { await billingApi.deleteTaxComponent(tr.id, propertyId); await loadWorkspace(); }} className="text-[11px] text-light-error">
                  Deactivate
                </button>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2 border-t pt-3">
            <input placeholder="Code (VAT / SSCL)" value={txCode} onChange={(e) => setTxCode(e.target.value)} className="rounded border px-2 py-1.5 text-body-sm" />
            <input placeholder="Name" value={txName} onChange={(e) => setTxName(e.target.value)} className="rounded border px-2 py-1.5 text-body-sm" />
            <input type="number" step="0.01" placeholder="Rate %" value={txRate} onChange={(e) => setTxRate(e.target.value)} className="rounded border px-2 py-1.5 font-mono text-mono-sm" />
            <select value={txMode} onChange={(e) => setTxMode(e.target.value as "exclusive" | "inclusive")} className="rounded border px-2 py-1.5 text-body-sm">
              <option value="exclusive">Exclusive</option>
              <option value="inclusive">Inclusive</option>
            </select>
            <input placeholder="Categories (all or room,fnb)" value={txCats} onChange={(e) => setTxCats(e.target.value)} className="rounded border px-2 py-1.5 text-body-sm" />
            <label className="flex items-center gap-1.5 text-body-sm">
              <input type="checkbox" checked={txCompound} onChange={(e) => setTxCompound(e.target.checked)} /> Compound tax
            </label>
          </div>
          <button
            type="button"
            onClick={async () => {
              await billingApi.saveTaxComponent({
                code: txCode,
                name: txName,
                rateValue: Number(txRate),
                taxMode: txMode,
                isCompound: txCompound,
                applicableCategories: txCats.split(",").map((s) => s.trim()).filter(Boolean),
              }, propertyId);
              await loadWorkspace();
            }}
            className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 text-label-sm"
          >
            Save Tax Component
          </button>

          {discPolicies.length > 0 && (
            <div className="border-t pt-3 space-y-1.5">
              <div className="font-label text-label-sm">Role Discount Ceilings</div>
              <div className="grid grid-cols-3 gap-2 text-[11px] font-label text-light-on-surface-variant px-0.5">
                <span>Role</span>
                <span>Max Discount (%)</span>
                <span>Max Fixed ({curr})</span>
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {discPolicies
                  .filter((dp) => isSuperadmin || dp.roleName.trim().toLowerCase() !== "superadmin")
                  .map((dp) => (
                    <div key={dp.roleName} className="grid grid-cols-3 gap-2 items-center text-body-sm">
                      <span>{dp.roleName}</span>
                      <input
                        type="number"
                        value={dp.maxPct}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setDiscPolicies((prev) => prev.map((x) => (x.roleName === dp.roleName ? { ...x, maxPct: val } : x)));
                        }}
                        className="rounded border px-2 py-1 font-mono text-mono-sm"
                      />
                      <input
                        type="number"
                        value={dp.maxFixedAmount}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setDiscPolicies((prev) => prev.map((x) => (x.roleName === dp.roleName ? { ...x, maxFixedAmount: val } : x)));
                        }}
                        className="rounded border px-2 py-1 font-mono text-mono-sm"
                      />
                    </div>
                  ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  void billingApi.saveDiscountPolicies(
                    discPolicies.filter((dp) => isSuperadmin || dp.roleName.trim().toLowerCase() !== "superadmin"),
                    propertyId
                  )
                }
                className="rounded border px-3 py-1 text-label-sm"
              >
                Save Role Discount Limits
              </button>
            </div>
          )}
        </div>
      </Modal>

      {pdfPreviewUrl && pdfPreviewDoc && (
        <Modal open={!!pdfPreviewUrl} onClose={() => { URL.revokeObjectURL(pdfPreviewUrl); setPdfPreviewUrl(null); }} title={`Document Preview · ${pdfPreviewDoc.docNumber}`} size="xl">
          <div className="space-y-2">
            <iframe src={pdfPreviewUrl} title={pdfPreviewDoc.docNumber} className="w-full h-[520px] rounded border border-light-outline-variant" />
            <div className="flex justify-end gap-2">
              <a href={pdfPreviewUrl} download={`${pdfPreviewDoc.docNumber}.pdf`} className="rounded bg-light-primary text-light-on-primary px-4 py-1.5 text-label-sm">
                Download PDF
              </a>
            </div>
          </div>
        </Modal>
      )}

      {cnTarget && (
        <Modal open={!!cnTarget} onClose={() => setCnTarget(null)} title={`Issue Credit Note · ${cnTarget.docNumber}`}>
          <div className="space-y-3">
            <input type="number" step="0.01" min="0.01" value={cnAmount} onChange={(e) => setCnAmount(e.target.value)} className="w-full rounded border px-3 py-2 font-mono text-mono-sm" />
            <input placeholder="Mandatory credit note reason" value={cnReason} onChange={(e) => setCnReason(e.target.value)} className="w-full rounded border px-3 py-2 text-body-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCnTarget(null)} className="rounded border px-3 py-1.5 text-label-sm">Cancel</button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await billingApi.issueCreditNote(cnTarget.id, { amount: Number(cnAmount), reason: cnReason }, propertyId);
                    setCnTarget(null);
                    await notifyAndReload("Credit note issued without altering original invoice history.");
                  } catch (e2) {
                    setErr(e2 instanceof Error ? e2.message : "Credit note failed");
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded bg-light-error text-light-on-error px-4 py-1.5 text-label-sm"
              >
                Issue Sequential Credit Note
              </button>
            </div>
          </div>
        </Modal>
      )}

      {delivTarget && (
        <Modal open={!!delivTarget} onClose={() => setDelivTarget(null)} title={`Deliver ${delivTarget.docNumber}`}>
          <div className="space-y-3">
            <div className="flex gap-2">
              <input type="email" placeholder="Guest / company email" value={delivEmail} onChange={(e) => setDelivEmail(e.target.value)} className="flex-1 rounded border px-3 py-2 text-body-sm" />
              <button
                type="button"
                disabled={!delivEmail || busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const r = await billingApi.deliverEmail(delivTarget.id, delivEmail, propertyId);
                    await notifyAndReload(`Email delivery status: ${String(r.status)}${r.error ? ` (${String(r.error)})` : ""}`);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 text-label-sm"
              >
                Send Email
              </button>
            </div>
            <div className="flex gap-2">
              <input placeholder="+9477... WhatsApp phone" value={delivPhone} onChange={(e) => setDelivPhone(e.target.value)} className="flex-1 rounded border px-3 py-2 text-body-sm" />
              <button
                type="button"
                disabled={!delivPhone || busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const r = await billingApi.deliverWhatsApp(delivTarget.id, delivPhone, propertyId);
                    await notifyAndReload(`WhatsApp delivery status: ${String(r.status)}${r.errorMessage ? ` — ${String(r.errorMessage)}` : ""}`);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded border border-light-outline-variant px-3 py-1.5 text-label-sm"
              >
                Send WhatsApp API
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
