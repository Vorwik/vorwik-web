"use client";

import React, { useMemo, useState } from "react";
import { INITIAL_FOLIOS, type Folio } from "@/data/mockData";
import { useAppContext } from "@/components/AppShell";
import { useServiceData } from "@/components/BackendProvider";
import { Modal } from "@/components/Modal";
import { API_BASE_URL, apiFetch, getAccessToken } from "@/lib/api";

type BillingTab = "folios" | "invoices" | "refunds";

function folioBadge(status: Folio["status"]) {
  switch (status) {
    case "Open":
      return "bg-warning-container text-on-warning-container";
    case "Settled":
      return "bg-success-container text-on-success-container";
    case "Deposit":
      return "bg-light-secondary-container text-light-on-secondary-container";
  }
}

export default function BillingPage() {
  const { globalSearch } = useAppContext();
  const {
    data: folios,
    setData: setFolios,
    isLive,
    reload,
  } = useServiceData<Folio[]>("/folios", INITIAL_FOLIOS);

  const [selectedId, setSelectedId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<BillingTab>("folios");
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("250.00");
  const [paymentMethod, setPaymentMethod] = useState("Visa ••4812");
  const [invoiceNotice, setInvoiceNotice] = useState(false);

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

  const outstandingTotal = folios.reduce((acc, f) => acc + Math.max(0, f.balance), 0);
  const collectedToday = folios.reduce((acc, f) => acc + Math.max(0, f.total - f.balance), 0);

  const handleCollectFull = async () => {
    if (!selected || selected.balance <= 0) return;
    const paid = selected.balance;
    if (isLive) {
      await apiFetch(`/folios/${selected.id}/payments`, {
        method: "POST",
        idempotent: true,
        body: JSON.stringify({ amount: paid.toFixed(2), method: "Card Settlement (POS)" }),
      });
      await reload();
    } else {
      setFolios((prev) =>
        prev.map((f) =>
          f.id === selected.id
            ? {
                ...f,
                balance: 0,
                status: "Settled",
                charges: [
                  ...f.charges,
                  { label: "Card Settlement (POS)", amount: -paid, isCredit: true },
                ],
              }
            : f
        )
      );
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const amt = Math.max(0, parseFloat(paymentAmount) || 0);
    if (amt <= 0) return;
    if (isLive) {
      await apiFetch(`/folios/${selected.id}/payments`, {
        method: "POST",
        idempotent: true,
        body: JSON.stringify({ amount: amt.toFixed(2), method: paymentMethod }),
      });
      await reload();
    } else {
      const applied = Math.min(amt, selected.balance || amt);
      setFolios((prev) =>
        prev.map((f) => {
          if (f.id !== selected.id) return f;
          const nextBal = Math.max(0, Number((f.balance - applied).toFixed(2)));
          return {
            ...f,
            balance: nextBal,
            status: nextBal === 0 ? "Settled" : f.status,
            charges: [
              ...f.charges,
              { label: `Payment (${paymentMethod})`, amount: -applied, isCredit: true },
            ],
          };
        })
      );
    }
    setPaymentModalOpen(false);
  };

  const handleDownloadInvoice = async () => {
    if (!selected) return;
    if (isLive) {
      try {
        await apiFetch(`/folios/${selected.id}/invoice`, { method: "POST" });
        const token = getAccessToken();
        const res = await fetch(`${API_BASE_URL}/folios/${selected.id}/invoice/download`, {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          credentials: "include",
        });
        if (res.ok) {
          const pdfBlob = await res.blob();
          const url = URL.createObjectURL(pdfBlob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `${selected.id}-invoice.pdf`;
          a.click();
          URL.revokeObjectURL(url);
          setInvoiceNotice(true);
          setTimeout(() => setInvoiceNotice(false), 2500);
          return;
        }
      } catch {
        // Fallback to demo text export if gateway unavailable
      }
    }

    const lines = [
      `VORVIK PMS — GUEST INVOICE`,
      `Folio: ${selected.id} | Reservation: ${selected.reservationId}`,
      `Guest: ${selected.guestName}`,
      `Stay: ${selected.roomLabel} · ${selected.stayDates}`,
      `----------------------------------------`,
      ...selected.charges.map(
        (c) => `${c.label}: ${c.amount < 0 ? "-" : ""}$${Math.abs(c.amount).toFixed(2)}`
      ),
      `----------------------------------------`,
      `Balance Due: $${selected.balance.toFixed(2)}`,
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selected.id}-invoice.txt`;
    a.click();
    URL.revokeObjectURL(url);
    setInvoiceNotice(true);
    setTimeout(() => setInvoiceNotice(false), 2000);
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Billing, Folios &amp; Payments
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Guest folios, room &amp; F&amp;B charges, deposits, invoices, and refunds
          </p>
        </div>
        <button
          type="button"
          disabled={!selected}
          onClick={() => {
            if (!selected) return;
            setPaymentAmount(selected.balance > 0 ? selected.balance.toFixed(2) : "100.00");
            setPaymentModalOpen(true);
          }}
          className="inline-flex items-center gap-gutter-sm rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90 disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            payments
          </span>
          <span>Record Payment</span>
        </button>
      </div>

      {/* Financial Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Outstanding Balances
          </span>
          <p className="font-headline text-headline-lg text-warning tabular-nums">
            ${outstandingTotal.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </p>
        </div>
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Deposits Held
          </span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            $12,400.00
          </p>
        </div>
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Collected Today
          </span>
          <p className="font-headline text-headline-lg text-success tabular-nums">
            ${collectedToday.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </p>
        </div>
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Pending Refunds
          </span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            $320.00
          </p>
        </div>
      </div>

      {/* Folios Table + Folio Detail */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md items-start">
        <div className="xl:col-span-7 flex flex-col gap-gutter-md">
          <div
            role="tablist"
            aria-label="Billing views"
            className="inline-flex items-center gap-1 rounded bg-light-surface-container-low border border-light-outline-variant p-1 self-start"
          >
            {(
              [
                { key: "folios", label: "Guest Folios" },
                { key: "invoices", label: "Invoices" },
                { key: "refunds", label: "Refunds" },
              ] as { key: BillingTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.key}
                role="tab"
                type="button"
                aria-selected={activeTab === tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`rounded-sm px-gutter-md py-1.5 font-label text-label-md transition-colors duration-state-change ${
                  activeTab === tab.key
                    ? "bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant"
                    : "text-light-on-surface-variant hover:text-light-on-surface"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="w-full overflow-x-auto rounded-md bg-light-surface-container-lowest border border-light-outline-variant">
            {activeTab === "refunds" ? (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                    <th className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                      Refund ID
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                      Guest / Res
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                      Amount
                    </th>
                    <th className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  <tr className="hover:bg-light-surface-container-low/60">
                    <td className="px-gutter-md py-3 font-mono text-mono-sm text-light-on-surface">
                      REF-1042
                    </td>
                    <td className="px-gutter-md py-3 font-body text-body-md text-light-on-surface">
                      Soren Kierk
                      <br />
                      <span className="font-mono text-mono-sm text-light-on-surface-variant">
                        VRV-8831 · RM 104
                      </span>
                    </td>
                    <td className="px-gutter-md py-3 font-mono text-mono-sm text-light-error tabular-nums">
                      $320.00
                    </td>
                    <td className="px-gutter-md py-3">
                      <span className="inline-flex rounded-full bg-warning-container text-on-warning-container px-2 py-0.5 font-label text-label-sm">
                        Processing
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                    <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                      {activeTab === "invoices" ? "Invoice" : "Folio"}
                    </th>
                    <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                      Guest / Res
                    </th>
                    <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                      Total
                    </th>
                    <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                      Balance
                    </th>
                    <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-gutter-md py-8 text-center font-body text-body-sm text-light-on-surface-variant">
                        No folios yet. Folios are created when reservations are booked.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((folio) => {
                      const isSelected = folio.id === selected?.id;
                      return (
                        <tr
                          key={folio.id}
                          onClick={() => setSelectedId(folio.id)}
                          className={`cursor-pointer transition-colors duration-state-change ${
                            isSelected
                              ? "bg-light-primary-container/40"
                              : "hover:bg-light-surface-container-low/60"
                          }`}
                        >
                          <td className="px-gutter-md py-3 font-mono text-mono-sm text-light-on-surface tabular-nums">
                            {activeTab === "invoices" ? folio.id.replace("FOL", "INV") : folio.id}
                          </td>
                          <td className="px-gutter-md py-3 font-body text-body-md text-light-on-surface">
                            {folio.guestName}
                            <br />
                            <span className="font-mono text-mono-sm text-light-on-surface-variant">
                              {folio.reservationId} · {folio.roomLabel}
                            </span>
                          </td>
                          <td className="px-gutter-md py-3 font-mono text-mono-sm text-light-on-surface tabular-nums">
                            ${folio.total.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                          </td>
                          <td
                            className={`px-gutter-md py-3 font-mono text-mono-sm tabular-nums ${
                              folio.balance === 0 ? "text-success" : "text-warning"
                            }`}
                          >
                            ${folio.balance.toFixed(2)}
                          </td>
                          <td className="px-gutter-md py-3">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 font-label text-label-sm ${folioBadge(
                                folio.status
                              )}`}
                            >
                              {folio.status}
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
        </div>

        {/* Active Folio Breakdown */}
        <aside className="xl:col-span-5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          {!selected ? (
            <div className="py-10 text-center space-y-2">
              <p className="font-headline text-title-md text-light-on-surface">No active folio selected</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Guest folios and tax invoices will appear here once stays are booked.
              </p>
            </div>
          ) : (
            <>
              <header className="flex items-start justify-between border-b border-light-outline-variant pb-gutter-md">
                <div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant">
                    {selected.id} · {selected.reservationId}
                  </span>
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    {selected.guestName}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {selected.roomLabel} · {selected.stayDates}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${
                    selected.balance > 0
                      ? "bg-warning-container text-on-warning-container"
                      : "bg-success-container text-on-success-container"
                  }`}
                >
                  {selected.balance > 0 ? "Balance Due" : "Settled"}
                </span>
              </header>

              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Itemized Charges
                </span>
                {selected.charges.map((charge, idx) => (
                  <div
                    key={`${charge.label}-${idx}`}
                    className={`flex justify-between font-body text-body-sm py-1 ${
                      charge.isCredit ? "border-t border-light-outline-variant pt-2 text-success" : ""
                    }`}
                  >
                    <span>{charge.label}</span>
                    <span className="font-mono tabular-nums">
                      {charge.amount < 0 ? "-" : ""}${Math.abs(charge.amount).toFixed(2)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between font-label text-label-md py-1 border-t border-light-outline-variant pt-2">
                  <span>Balance Due</span>
                  <span
                    className={`font-mono tabular-nums ${
                      selected.balance > 0 ? "text-warning" : "text-success"
                    }`}
                  >
                    ${selected.balance.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm">
                <button
                  type="button"
                  disabled={selected.balance <= 0}
                  onClick={handleCollectFull}
                  className="rounded bg-light-primary text-light-on-primary py-2 font-label text-label-md hover:opacity-90 disabled:opacity-50"
                >
                  {selected.balance > 0 ? `Collect $${selected.balance.toFixed(2)}` : "Folio Settled"}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadInvoice}
                  className="rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface py-2 font-label text-label-md hover:bg-light-surface-container-low"
                >
                  {invoiceNotice ? "Downloaded" : "Download Invoice"}
                </button>
              </div>
            </>
          )}
        </aside>
      </div>

      {selected && (
        <Modal
          open={paymentModalOpen}
          onClose={() => setPaymentModalOpen(false)}
          title={`Record Payment — ${selected.id}`}
          subtitle={`Idempotent ledger posting via billing-service · Balance $${selected.balance.toFixed(2)}`}
        >
          <form onSubmit={handleRecordPayment} className="flex flex-col gap-gutter-md">
            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Amount
                </span>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-mono-sm text-light-on-surface"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">Method</span>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-on-surface"
                >
                  <option>Card POS Terminal</option>
                  <option>Cash</option>
                  <option>Bank Transfer</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-gutter-sm pt-2">
              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90"
              >
                Apply Payment
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
