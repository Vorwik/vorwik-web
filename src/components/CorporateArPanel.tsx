"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { API_BASE_URL, apiFetch, getAccessToken } from "@/lib/api";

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
  const [accountFilter, setAccountFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAr = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const pq = selectedProperty.uuid ? `?property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
      const res = await apiFetch<ArAgingResponse>(`/folios/ar-aging${pq}`);
      setData(res);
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
    </div>
  );
}
