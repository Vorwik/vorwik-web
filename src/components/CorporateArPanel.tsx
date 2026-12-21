"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { API_BASE_URL, apiFetch, getAccessToken } from "@/lib/api";
import { billingApi, CorporateAccountDetail, CorporateReceivablesResponse } from "@/lib/billingApi";
import { Modal } from "@/components/Modal";

interface ArAgingItem {
  folioCode: string;
  reservationId: string;
  accountLabel: string;
  guestName: string;
  corporateCode: string;
  channel: string;
  roomLabel: string;
  stayDates: string;
  currency: string;
  totalAmount: number;
  balanceDue: number;
  ageDays: number;
  agingBucket: string;
  status: string;
}

interface ArAgingResponse {
  currencyCode: string;
  totalOutstanding: number;
  buckets: {
    current0to30: number;
    overdue31to60: number;
    overdue60Plus: number;
  };
  count: number;
  items: ArAgingItem[];
}

export function CorporateArPanel({ onSelectFolioCode }: { onSelectFolioCode?: (folioCode: string) => void }) {
  const { selectedProperty } = useAppContext();
  const [data, setData] = useState<ArAgingResponse | null>(null);
  const [corpAccounts, setCorpAccounts] = useState<CorporateAccountDetail[]>([]);
  const [corpRec, setCorpRec] = useState<CorporateReceivablesResponse | null>(null);
  const [corpModalOpen, setCorpModalOpen] = useState(false);
  const [cName, setCName] = useState("");
  const [cCode, setCCode] = useState("");
  const [cTaxId, setCTaxId] = useState("");
  const [cLimit, setCLimit] = useState("100000");
  const [cTerms, setCTerms] = useState("30");
  const [cEmail, setCEmail] = useState("");
  const [invModalOpen, setInvModalOpen] = useState(false);
  const [invCorpId, setInvCorpId] = useState("");
  const [invFolios, setInvFolios] = useState("");
  const [payInvId, setPayInvId] = useState<string | null>(null);
  const [payInvAmt, setPayInvAmt] = useState("");
  const [payInvRef, setPayInvRef] = useState("");
  const [accountFilter, setAccountFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAr = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const pq = selectedProperty.uuid ? `?property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
      const [res, ca, cr] = await Promise.all([
        apiFetch<ArAgingResponse>(`/folios/ar-aging${pq}`),
        billingApi.listCorporateAccounts(selectedProperty.uuid).catch(() => []),
        billingApi.getCorporateReceivables(selectedProperty.uuid).catch(() => null),
      ]);
      setData(res);
      setCorpAccounts(ca);
      setCorpRec(cr);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load AR Aging report");
    } finally {
      setLoading(false);
    }
  }, [selectedProperty.uuid]);

  useEffect(() => {
    void loadAr();
  }, [loadAr]);

  const filteredItems = useMemo(() => {
    const items = data?.items || [];
    const q = accountFilter.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.accountLabel.toLowerCase().includes(q) ||
        it.guestName.toLowerCase().includes(q) ||
        it.corporateCode.toLowerCase().includes(q) ||
        it.folioCode.toLowerCase().includes(q)
    );
  }, [data, accountFilter]);

  const handleDownloadStatement = async () => {
    setError(null);
    try {
      const token = getAccessToken();
      const params = new URLSearchParams();
      if (selectedProperty.uuid) params.set("property_id", selectedProperty.uuid);
      if (accountFilter.trim()) params.set("account", accountFilter.trim());
      const res = await fetch(`${API_BASE_URL}/folios/ar-statement/download?${params.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: "include",
      });
      if (!res.ok) throw new Error(`Statement download failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = accountFilter.trim()
        ? `ar-statement-${accountFilter.trim()}.pdf`
        : "corporate-ar-statement.pdf";
      a.click();
      URL.revokeObjectURL(url);
      setNotice("Downloaded Corporate AR & City Ledger Statement PDF.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not download AR Statement PDF");
    }
  };

  const currency = data?.currencyCode || selectedProperty.currencyCode || "USD";

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-title-md text-light-on-surface">
            Corporate Accounts Receivable (AR) &amp; City Ledger Aging
          </h2>
          <p className="text-body-sm text-light-on-surface-variant">
            Track unpaid corporate contracts and post-checkout City Ledger balances across 0–30, 31–60, and 60+ day aging buckets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAr()}
            className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-sm"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={handleDownloadStatement}
            className="rounded bg-light-primary text-light-on-primary px-4 py-1.5 font-label text-label-sm hover:opacity-90"
          >
            Download AR Statement PDF
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded border border-success/40 bg-success-container/40 px-4 py-2 text-body-sm text-on-success-container">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded border border-light-error/40 bg-light-error-container/60 px-4 py-2 text-body-sm text-light-on-error-container">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-4">
          <div className="text-label-sm text-light-on-surface-variant">Total AR Outstanding</div>
          <div className="font-headline text-headline-md mt-1">
            {currency} {(data?.totalOutstanding ?? 0).toFixed(2)}
          </div>
          <div className="text-[11px] text-light-on-surface-variant mt-0.5">{data?.count ?? 0} open folios</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <div className="text-label-sm text-emerald-900">Current (0–30 Days)</div>
          <div className="font-headline text-headline-md text-emerald-950 mt-1">
            {currency} {(data?.buckets.current0to30 ?? 0).toFixed(2)}
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="text-label-sm text-amber-900">Overdue (31–60 Days)</div>
          <div className="font-headline text-headline-md text-amber-950 mt-1">
            {currency} {(data?.buckets.overdue31to60 ?? 0).toFixed(2)}
          </div>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/70 p-4">
          <div className="text-label-sm text-red-900">Critical (60+ Days)</div>
          <div className="font-headline text-headline-md text-red-950 mt-1">
            {currency} {(data?.buckets.overdue60Plus ?? 0).toFixed(2)}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <input
            type="search"
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            placeholder="Filter by corporate contract code, company/guest name, or folio ID..."
            className="w-full sm:max-w-md rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
          />
          <span className="text-body-sm text-light-on-surface-variant">
            Showing {filteredItems.length} receivable(s)
          </span>
        </div>

        {loading ? (
          <p className="text-body-sm text-light-on-surface-variant py-4">Loading AR ledger...</p>
        ) : filteredItems.length === 0 ? (
          <p className="text-body-sm text-light-on-surface-variant py-4">
            No unpaid receivables match this filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant text-label-sm text-light-on-surface-variant">
                  <th className="py-2 pr-3">Account / Guest</th>
                  <th className="py-2 pr-3">Folio &amp; Res</th>
                  <th className="py-2 pr-3">Stay</th>
                  <th className="py-2 pr-3">Age</th>
                  <th className="py-2 pr-3">Total</th>
                  <th className="py-2 pr-3">Balance Due</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant text-body-sm">
                {filteredItems.map((it) => (
                  <tr key={it.folioCode}>
                    <td className="py-2.5 pr-3">
                      <div className="font-label text-label-md">{it.accountLabel}</div>
                      {it.corporateCode && (
                        <div className="text-[11px] text-light-on-surface-variant">
                          Guest: {it.guestName} · Contract {it.corporateCode}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-mono-sm">
                      <div>{it.folioCode}</div>
                      <div className="text-[11px] text-light-on-surface-variant">{it.reservationId}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div>{it.roomLabel}</div>
                      <div className="text-[11px] text-light-on-surface-variant">{it.stayDates}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-label ${
                          it.agingBucket === "60+ days"
                            ? "bg-red-100 text-red-900"
                            : it.agingBucket === "31-60 days"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-emerald-100 text-emerald-900"
                        }`}
                      >
                        {it.ageDays}d ({it.agingBucket})
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-mono-sm">
                      {it.currency} {it.totalAmount.toFixed(2)}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-mono-sm font-semibold text-light-error">
                      {it.currency} {it.balanceDue.toFixed(2)}
                    </td>
                    <td className="py-2.5 text-right">
                      {onSelectFolioCode && (
                        <button
                          type="button"
                          onClick={() => onSelectFolioCode(it.folioCode)}
                          className="rounded border border-light-primary text-light-primary px-2.5 py-1 text-label-sm hover:bg-light-primary-container/20"
                        >
                          Open Folio
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Requirement 4.5: Consolidated Corporate Accounts, Multi-Stay Invoicing & 5-Bucket Ageing */}
      <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-headline text-title-sm">Corporate &amp; Institution Accounts + Consolidated Invoices</h3>
            <p className="text-[12px] text-light-on-surface-variant">
              Manage company credit terms, consolidate multiple guest folios onto one corporate invoice, and settle partial/full remittances.
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setCorpModalOpen(true)} className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-sm">
              + Corporate Account
            </button>
            <button type="button" onClick={() => setInvModalOpen(true)} className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 font-label text-label-sm">
              + Issue Consolidated Invoice
            </button>
          </div>
        </div>

        {corpRec && Object.keys(corpRec.ageingBuckets).length > 0 && (
          <div className="flex flex-wrap gap-2">
            {Object.entries(corpRec.ageingBuckets).map(([bucket, amt]) => (
              <div key={bucket} className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-1.5 text-[12px]">
                <span className="font-label">{bucket}:</span> <span className="font-mono font-semibold">{currency} {amt.toFixed(2)}</span>
              </div>
            ))}
          </div>
        )}

        {corpAccounts.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {corpAccounts.map((ca) => (
              <div key={ca.id} className="rounded-lg border border-light-outline-variant p-3 text-body-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{ca.companyName}</span>
                  <span className="font-mono text-[11px] text-light-on-surface-variant">{ca.contractCode}</span>
                </div>
                <div className="text-[11px] text-light-on-surface-variant">
                  Terms: Net {ca.paymentTermsDays}d · Limit: {currency} {ca.creditLimit.toFixed(0)} · Tax ID: {ca.taxId || "—"}
                </div>
                <div className="mt-1 font-mono text-mono-sm text-light-primary font-semibold">
                  AR Balance: {currency} {ca.outstandingBalance.toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        )}

        {corpRec && corpRec.invoices.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-body-sm">
              <thead>
                <tr className="border-b border-light-outline-variant text-label-sm text-light-on-surface-variant">
                  <th className="py-2 pr-3">Invoice #</th>
                  <th className="py-2 pr-3">Company</th>
                  <th className="py-2 pr-3">Due Date / Ageing</th>
                  <th className="py-2 pr-3">Total / Paid</th>
                  <th className="py-2 pr-3">Outstanding</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {corpRec.invoices.map((ci) => (
                  <tr key={ci.id}>
                    <td className="py-2 pr-3 font-mono font-semibold">{ci.invoiceNumber}</td>
                    <td className="py-2 pr-3">{ci.companyName} ({ci.folioLinks.length} stay{ci.folioLinks.length === 1 ? "" : "s"})</td>
                    <td className="py-2 pr-3">{ci.dueDate} · <span className="text-[11px] font-semibold">{ci.ageingBucket}</span></td>
                    <td className="py-2 pr-3 font-mono">{currency} {ci.totalAmount.toFixed(2)} / {ci.paidAmount.toFixed(2)}</td>
                    <td className="py-2 pr-3 font-mono font-semibold text-light-error">{currency} {ci.balanceAmount.toFixed(2)}</td>
                    <td className="py-2 text-right">
                      {ci.balanceAmount > 0 && (
                        <button
                          type="button"
                          onClick={() => { setPayInvId(ci.id); setPayInvAmt(String(ci.balanceAmount)); setPayInvRef(""); }}
                          className="rounded border border-light-primary text-light-primary px-2.5 py-1 text-[11px]"
                        >
                          Record Payment
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={corpModalOpen}
        onClose={() => setCorpModalOpen(false)}
        title="Add / Edit Corporate or Institution Account"
        subtitle="Set up a company billing profile, credit limit, and payment terms for City Ledger invoicing."
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await billingApi.saveCorporateAccount(
              {
                companyName: cName.trim(),
                contractCode: cCode.trim(),
                taxId: cTaxId.trim(),
                creditLimit: Number(cLimit) || 0,
                paymentTermsDays: Number(cTerms) || 30,
                billingEmail: cEmail.trim(),
              },
              selectedProperty.uuid
            );
            setCorpModalOpen(false);
            await loadAr();
          }}
          className="space-y-3"
        >
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">Company / Institution Name *</span>
            <input
              required
              placeholder="e.g. Ceylon Travels (Pvt) Ltd or Ministry of Tourism"
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              className="w-full rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Contract Code *</span>
              <input
                required
                placeholder="e.g. CORP-01"
                value={cCode}
                onChange={(e) => setCCode(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
              <span className="text-[11px] text-light-on-surface-variant">Short internal reference code</span>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Tax / VAT Registration ID</span>
              <input
                placeholder="e.g. VAT-123456789"
                value={cTaxId}
                onChange={(e) => setCTaxId(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
              <span className="text-[11px] text-light-on-surface-variant">Printed on corporate tax invoices</span>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Credit Limit ({currency})</span>
              <input
                type="number"
                min="0"
                step="1"
                placeholder="100000"
                value={cLimit}
                onChange={(e) => setCLimit(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
              <span className="text-[11px] text-light-on-surface-variant">Maximum unpaid balance allowed</span>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Payment Terms (Days)</span>
              <input
                type="number"
                min="0"
                max="365"
                placeholder="30"
                value={cTerms}
                onChange={(e) => setCTerms(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
              <span className="text-[11px] text-light-on-surface-variant">Invoice due window (e.g. 30 = Net 30)</span>
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">Billing / Accounts Email</span>
            <input
              type="email"
              placeholder="e.g. accounts@company.com"
              value={cEmail}
              onChange={(e) => setCEmail(e.target.value)}
              className="w-full rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCorpModalOpen(false)} className="rounded border border-light-outline-variant px-3.5 py-1.5 text-label-sm">Cancel</button>
            <button
              type="submit"
              className="rounded bg-light-primary text-light-on-primary px-4 py-1.5 font-label text-label-sm"
            >
              Save Company
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={invModalOpen} onClose={() => setInvModalOpen(false)} title="Issue Consolidated Corporate Invoice">
        <div className="space-y-2.5">
          <select value={invCorpId} onChange={(e) => setInvCorpId(e.target.value)} className="w-full rounded border px-3 py-2 text-body-sm">
            <option value="">-- Select Company --</option>
            {corpAccounts.map((ca) => <option key={ca.id} value={ca.id}>{ca.companyName} ({ca.contractCode})</option>)}
          </select>
          <input placeholder="Folio codes comma-separated (e.g. FOL-1001, FOL-1002)" value={invFolios} onChange={(e) => setInvFolios(e.target.value)} className="w-full rounded border px-3 py-2 text-body-sm" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setInvModalOpen(false)} className="rounded border px-3 py-1.5 text-label-sm">Cancel</button>
            <button
              type="button"
              onClick={async () => {
                await billingApi.createCorporateInvoice({ corporateAccountId: invCorpId, folioCodes: invFolios.split(",").map((s) => s.trim()).filter(Boolean) }, selectedProperty.uuid);
                setInvModalOpen(false);
                await loadAr();
              }}
              className="rounded bg-light-primary text-light-on-primary px-4 py-1.5 text-label-sm"
            >
              Create Corporate Invoice
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={!!payInvId} onClose={() => setPayInvId(null)} title="Record Corporate Remittance">
        <div className="space-y-2.5">
          <input type="number" step="0.01" placeholder={`Amount (${currency})`} value={payInvAmt} onChange={(e) => setPayInvAmt(e.target.value)} className="w-full rounded border px-3 py-2 font-mono text-mono-sm" />
          <input placeholder="Bank / Cheque Reference #" value={payInvRef} onChange={(e) => setPayInvRef(e.target.value)} className="w-full rounded border px-3 py-2 text-body-sm" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPayInvId(null)} className="rounded border px-3 py-1.5 text-label-sm">Cancel</button>
            <button
              type="button"
              onClick={async () => {
                if (!payInvId) return;
                await billingApi.recordCorporatePayment(payInvId, { amount: Number(payInvAmt), method: "Bank Transfer", referenceNo: payInvRef }, selectedProperty.uuid);
                setPayInvId(null);
                await loadAr();
              }}
              className="rounded bg-light-primary text-light-on-primary px-4 py-1.5 text-label-sm"
            >
              Apply Payment
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
