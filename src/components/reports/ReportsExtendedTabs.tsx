"use client";

import React, { useState } from "react";
import { downloadAuthorizedFile, formatMoney } from "@/components/FinanceNav";
import { apiFetch } from "@/lib/api";
import type {
  ActivityReceivablesPayload,
  BookingSourcesPayload,
  ReportExportJob,
  ScheduleDeliveryLog,
  ScheduledReportConfig,
  StaffAuditPayload,
} from "./ReportsTypes";

export function BookingSourcesTab({ data }: { data: BookingSourcesPayload | null }) {
  if (!data) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">No booking source data available for the selected range.</div>;
  }
  const maxRev = Math.max(1, ...data.sources.map((s) => s.roomRevenue));
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900">Source Contribution Share</h3>
          <p className="mt-1 text-xs text-slate-500">{data.totalReservations} bookings across {data.sources.length} stored channels ({data.dateFrom} to {data.dateTo})</p>
          <div className="mt-4 space-y-3">
            {data.sources.map((s) => (
              <div key={s.source} className="space-y-1">
                <div className="flex justify-between text-xs font-medium text-slate-700">
                  <span>{s.source}</span>
                  <span>{s.contributionPct}% &bull; {formatMoney(s.roomRevenue, data.currency)}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.max(3, (s.roomRevenue / maxRev) * 100)}%` }} />
                </div>
              </div>
            ))}
            {data.sources.length === 0 && <p className="text-xs text-slate-400">No reservations in this date range.</p>}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2 overflow-x-auto">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Booking Source Performance Matrix</h3>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-2 pr-3">Booking Source</th>
                <th className="py-2 pr-3 text-right">Bookings</th>
                <th className="py-2 pr-3 text-right">Nights</th>
                <th className="py-2 pr-3 text-right">Room Revenue</th>
                <th className="py-2 pr-3 text-right">Avg Value</th>
                <th className="py-2 pr-3 text-right">Avg LOS</th>
                <th className="py-2 pr-3 text-right">Canc.</th>
                <th className="py-2 text-right">No-Show</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.sources.map((s) => (
                <tr key={s.source} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-3 font-semibold text-slate-900">{s.source}</td>
                  <td className="py-2.5 pr-3 text-right">{s.reservationsCount}</td>
                  <td className="py-2.5 pr-3 text-right">{s.roomNights}</td>
                  <td className="py-2.5 pr-3 text-right font-semibold">{formatMoney(s.roomRevenue, data.currency)}</td>
                  <td className="py-2.5 pr-3 text-right">{formatMoney(s.avgBookingValue, data.currency)}</td>
                  <td className="py-2.5 pr-3 text-right">{s.avgLengthOfStay} nt</td>
                  <td className="py-2.5 pr-3 text-right text-amber-700">{s.cancellationCount}</td>
                  <td className="py-2.5 text-right text-rose-700">{s.noShowCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function ActivityReceivablesTab({ data }: { data: ActivityReceivablesPayload | null }) {
  if (!data) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">No receivables &amp; booking activity data loaded.</div>;
  }
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Cancellations</div>
          <div className="mt-1 text-xl font-bold text-slate-900">{data.cancellations.count} <span className="text-xs font-normal text-slate-500">({data.cancellations.cancelledRoomNights} nights)</span></div>
          <div className="mt-1 text-[11px] text-slate-500">Refunded: {formatMoney(data.cancellations.refundAmount, data.currency)} &bull; Retained: {formatMoney(data.cancellations.retainedCharges, data.currency)}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">No-Shows</div>
          <div className="mt-1 text-xl font-bold text-rose-700">{data.noShows.count} <span className="text-xs font-normal text-slate-500">({data.noShows.affectedRoomNights} nights)</span></div>
          <div className="mt-1 text-[11px] text-slate-500">Fees: {formatMoney(data.noShows.associatedCharges, data.currency)} &bull; Open: {formatMoney(data.noShows.outstandingAmount, data.currency)}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Advance Liability (Not Revenue)</div>
          <div className="mt-1 text-xl font-bold text-emerald-700">{formatMoney(data.advances.unallocatedBalance, data.currency)}</div>
          <div className="mt-1 text-[11px] text-slate-500">Received: {formatMoney(data.advances.received, data.currency)} &bull; Allocated: {formatMoney(data.advances.allocated, data.currency)}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Total Guest + Corporate Receivables</div>
          <div className="mt-1 text-xl font-bold text-amber-800">{formatMoney(data.receivables.totalOutstanding, data.currency)}</div>
          <div className="mt-1 text-[11px] text-slate-500">Guest: {formatMoney(data.receivables.guestOutstanding, data.currency)} &bull; Corp: {formatMoney(data.receivables.corporateOutstanding, data.currency)}</div>
        </div>
      </div>

      {/* Ageing Buckets */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-bold text-slate-900 mb-3">Receivables Ageing Schedule</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {data.receivables.ageingBuckets.map((b) => (
            <div key={b.bucket} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">{b.bucket}</div>
              <div className="mt-1 text-sm font-bold text-slate-900">{formatMoney(b.amount, data.currency)}</div>
            </div>
          ))}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-2 pr-3">Payer</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Invoice / Folio #</th>
                <th className="py-2 pr-3">Due Date</th>
                <th className="py-2 pr-3 text-right">Original</th>
                <th className="py-2 pr-3 text-right">Paid</th>
                <th className="py-2 pr-3 text-right">Outstanding</th>
                <th className="py-2 text-right">Ageing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...data.receivables.corporateInvoices, ...data.receivables.guestItems].slice(0, 30).map((r, i) => (
                <tr key={`${r.documentNumber}-${i}`} className="hover:bg-slate-50">
                  <td className="py-2 pr-3 font-semibold text-slate-900">{r.payerName}</td>
                  <td className="py-2 pr-3">{r.payerType}</td>
                  <td className="py-2 pr-3 font-mono">{r.documentNumber}</td>
                  <td className="py-2 pr-3">{r.dueDate}</td>
                  <td className="py-2 pr-3 text-right">{formatMoney(r.originalAmount, data.currency)}</td>
                  <td className="py-2 pr-3 text-right">{formatMoney(r.paidAmount, data.currency)}</td>
                  <td className="py-2 pr-3 text-right font-bold text-amber-800">{formatMoney(r.outstandingAmount, data.currency)}</td>
                  <td className="py-2 text-right">{r.ageingBucket} ({r.daysOverdue}d)</td>
                </tr>
              ))}
              {data.receivables.corporateInvoices.length === 0 && data.receivables.guestItems.length === 0 && (
                <tr><td colSpan={8} className="py-6 text-center text-slate-400">Zero outstanding guest or corporate receivables.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function StaffAuditTab({
  data,
  searchQuery,
  onSearchChange,
}: {
  data: StaffAuditPayload | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}) {
  if (!data) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Staff &amp; shift data requires staff reporting permission.</div>;
  }
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
        <h3 className="text-sm font-bold text-slate-900">Staff Sales Attribution vs Cashier Collections</h3>
        <p className="text-xs text-slate-500 mb-3">Sales credited to the staff member who originated the order vs actual money collected by each cashier.</p>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 text-slate-500 uppercase">
            <tr>
              <th className="py-2 pr-3">Staff Member</th>
              <th className="py-2 pr-3 text-right">Orders</th>
              <th className="py-2 pr-3 text-right">Attributed Sales</th>
              <th className="py-2 pr-3 text-right">Discounts</th>
              <th className="py-2 pr-3 text-right">Voids</th>
              <th className="py-2 pr-3 text-right">Cash Coll.</th>
              <th className="py-2 pr-3 text-right">Card Coll.</th>
              <th className="py-2 text-right">Total Collected</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.staffAttributionVsCollections.map((s) => (
              <tr key={s.staffEmail} className="hover:bg-slate-50">
                <td className="py-2 pr-3 font-semibold text-slate-900">{s.staffEmail}</td>
                <td className="py-2 pr-3 text-right">{s.attributedTxCount}</td>
                <td className="py-2 pr-3 text-right font-semibold">{formatMoney(s.attributedSales, data.currency)}</td>
                <td className="py-2 pr-3 text-right">{formatMoney(s.discountsApplied, data.currency)}</td>
                <td className="py-2 pr-3 text-right text-rose-700">{formatMoney(s.voidsAmount, data.currency)}</td>
                <td className="py-2 pr-3 text-right">{formatMoney(s.cashCollected, data.currency)}</td>
                <td className="py-2 pr-3 text-right">{formatMoney(s.cardCollected, data.currency)}</td>
                <td className="py-2 text-right font-bold text-emerald-700">{formatMoney(s.totalCollected, data.currency)}</td>
              </tr>
            ))}
            {data.staffAttributionVsCollections.length === 0 && (
              <tr><td colSpan={8} className="py-5 text-center text-slate-400">No staff sales or collections recorded in this range.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Immutable Voids, Discounts &amp; Refunds Audit Log</h3>
            <p className="text-xs text-slate-500">Includes folio charge voids, discount approvals, F&amp;B approvals, and refund requests.</p>
          </div>
          <input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter by ref, reason, or staff..."
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 text-slate-500 uppercase">
            <tr>
              <th className="py-2 pr-3">Timestamp</th>
              <th className="py-2 pr-3">Action</th>
              <th className="py-2 pr-3">Ref</th>
              <th className="py-2 pr-3">Requested By</th>
              <th className="py-2 pr-3">Approver</th>
              <th className="py-2 pr-3 text-right">Impact</th>
              <th className="py-2">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.voidsAndDiscountsAudit.slice(0, 60).map((a, idx) => (
              <tr key={`${a.reference}-${idx}`} className="hover:bg-slate-50">
                <td className="py-2 pr-3 font-mono text-[11px]">{a.timestamp.slice(0, 16).replace("T", " ")}</td>
                <td className="py-2 pr-3 font-semibold">{a.eventType}</td>
                <td className="py-2 pr-3 font-mono">{a.reference}</td>
                <td className="py-2 pr-3">{a.staffMember}</td>
                <td className="py-2 pr-3">{a.approver || "-"}</td>
                <td className="py-2 pr-3 text-right font-semibold text-rose-700">{formatMoney(a.impactAmount, data.currency)}</td>
                <td className="py-2 text-slate-700">{a.reason}</td>
              </tr>
            ))}
            {data.voidsAndDiscountsAudit.length === 0 && (
              <tr><td colSpan={7} className="py-5 text-center text-slate-400">No void, discount, or refund audit events in this period.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ExportsAndSchedulesTab({
  propId,
  exportsList,
  schedules,
  deliveries,
  canExport,
  canSchedule,
  onRefresh,
  onTriggerExport,
}: {
  propId: string;
  exportsList: ReportExportJob[];
  schedules: ScheduledReportConfig[];
  deliveries: ScheduleDeliveryLog[];
  canExport: boolean;
  canSchedule: boolean;
  onRefresh: () => Promise<void>;
  onTriggerExport: (reportType: string, fmt: "pdf" | "xlsx" | "csv") => Promise<void>;
}) {
  const [name, setName] = useState("Daily Owner Summary");
  const [channel, setChannel] = useState<"email" | "whatsapp" | "both">("email");
  const [emails, setEmails] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [deliveryTime, setDeliveryTime] = useState("08:00");
  const [includePdf, setIncludePdf] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const createSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await apiFetch("/reports/schedules", {
        method: "POST",
        propertyId: propId,
        body: JSON.stringify({
          propertyId: propId,
          scheduleName: name.trim(),
          deliveryChannel: channel,
          recipientEmails: emails.split(",").map((x) => x.trim()).filter(Boolean),
          recipientWhatsapp: whatsapp.trim(),
          deliveryTime,
          includePdf,
        }),
      });
      setMsg("Scheduled Daily Owner Summary saved.");
      await onRefresh();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Could not create schedule");
    } finally {
      setBusy(false);
    }
  };

  const toggleSchedule = async (s: ScheduledReportConfig) => {
    await apiFetch(`/reports/schedules/${encodeURIComponent(s.id)}`, {
      method: "PATCH",
      propertyId: propId,
      body: JSON.stringify({ enabled: !s.enabled }),
    });
    await onRefresh();
  };

  const sendNow = async (s: ScheduledReportConfig) => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await apiFetch<{ deliveries: Array<{ channel: string; recipient: string; status: string; errorMessage?: string }> }>(
        `/reports/schedules/${encodeURIComponent(s.id)}/send-now`,
        { method: "POST", propertyId: propId }
      );
      const summary = res.deliveries.map((d) => `${d.channel} (${d.recipient}): ${d.status}${d.errorMessage ? ` - ${d.errorMessage}` : ""}`).join(" | ");
      setMsg(summary || "Triggered summary dispatch.");
      await onRefresh();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Failed to dispatch");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">{msg}</div>}
      {err && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-900">{err}</div>}

      {canExport && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Report Export Center (PDF, Excel .xlsx &amp; CSV)</h3>
              <p className="text-xs text-slate-500">Exports preserve active filters &amp; exact backend definitions.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {(["owner_summary", "occupancy", "sales", "expenses", "booking_sources", "activity_receivables", "staff_audit"] as const).map((rt) => (
                <div key={rt} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px]">
                  <span className="font-semibold text-slate-700">{rt.replace("_", " ")}:</span>
                  <button type="button" onClick={() => void onTriggerExport(rt, "pdf")} className="font-bold text-emerald-700 hover:underline">PDF</button>
                  <span className="text-slate-300">/</span>
                  <button type="button" onClick={() => void onTriggerExport(rt, "xlsx")} className="font-bold text-blue-700 hover:underline">XLSX</button>
                </div>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="py-2 pr-3">Export Code</th>
                  <th className="py-2 pr-3">Report</th>
                  <th className="py-2 pr-3">Format</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3 text-right">Rows</th>
                  <th className="py-2 text-right">Download</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {exportsList.map((ex) => (
                  <tr key={ex.id}>
                    <td className="py-2 pr-3 font-mono">{ex.exportCode}</td>
                    <td className="py-2 pr-3 font-semibold">{ex.reportType}</td>
                    <td className="py-2 pr-3 uppercase">{ex.exportFormat}</td>
                    <td className="py-2 pr-3">{ex.status}</td>
                    <td className="py-2 pr-3 text-right">{ex.rowCount}</td>
                    <td className="py-2 text-right">
                      {ex.status === "COMPLETED" && (
                        <button
                          type="button"
                          onClick={() => void downloadAuthorizedFile(ex.downloadUrl, ex.fileName, propId)}
                          className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                        >
                          Download
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {exportsList.length === 0 && (
                  <tr><td colSpan={6} className="py-5 text-center text-slate-400">No exports generated yet. Click PDF or XLSX above.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {canSchedule && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <form onSubmit={createSchedule} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Configure Scheduled Daily Owner Summary</h3>
            <p className="text-xs text-slate-500">Idempotent daily briefing with PDF attachment over Email &amp; WhatsApp Business API.</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium text-slate-700">
                Schedule Name
                <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs" required />
              </label>
              <label className="text-xs font-medium text-slate-700">
                Channel
                <select value={channel} onChange={(e) => setChannel(e.target.value as "email" | "whatsapp" | "both")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs">
                  <option value="email">Email Only</option>
                  <option value="whatsapp">WhatsApp Only</option>
                  <option value="both">Email &amp; WhatsApp</option>
                </select>
              </label>
              <label className="text-xs font-medium text-slate-700">
                Recipient Email(s)
                <input value={emails} onChange={(e) => setEmails(e.target.value)} placeholder="owner@hotel.com, gm@hotel.com" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs" />
              </label>
              <label className="text-xs font-medium text-slate-700">
                WhatsApp Number
                <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="+94771234567" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs" />
              </label>
              <label className="text-xs font-medium text-slate-700">
                Delivery Time (Property TZ)
                <input type="time" value={deliveryTime} onChange={(e) => setDeliveryTime(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs" />
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-5">
                <input type="checkbox" checked={includePdf} onChange={(e) => setIncludePdf(e.target.checked)} />
                Attach Owner PDF Summary
              </label>
            </div>
            <button type="submit" disabled={busy} className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
              {busy ? "Saving..." : "+ Save Daily Summary Schedule"}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Active Schedules &amp; Delivery History</h3>
            {schedules.map((s) => (
              <div key={s.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{s.scheduleName} ({s.deliveryTime} {s.timezone})</span>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => void toggleSchedule(s)} className="rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold">
                      {s.enabled ? "Pause" : "Resume"}
                    </button>
                    <button type="button" disabled={busy} onClick={() => void sendNow(s)} className="rounded-lg bg-emerald-700 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      Send Now
                    </button>
                  </div>
                </div>
                <div className="text-slate-600">
                  Channel: <strong className="uppercase">{s.deliveryChannel}</strong> &bull; {s.recipientEmails.join(", ") || s.recipientWhatsapp}
                </div>
                {!s.whatsappConfigured && s.deliveryChannel !== "email" && (
                  <div className="text-[11px] text-amber-700">WhatsApp API credentials are not configured on the backend; email delivery remains active.</div>
                )}
              </div>
            ))}
            {schedules.length === 0 && <p className="text-xs text-slate-400">No automated daily schedules configured yet.</p>}

            {deliveries.length > 0 && (
              <div className="pt-2 border-t border-slate-100">
                <div className="text-[11px] font-bold uppercase text-slate-500 mb-1.5">Recent Dispatches</div>
                <div className="space-y-1 max-h-40 overflow-y-auto text-[11px]">
                  {deliveries.slice(0, 12).map((d) => (
                    <div key={d.id} className="flex items-center justify-between gap-2 border-b border-slate-100 py-1">
                      <span>{d.businessDate} &bull; {d.channel} &rarr; {d.recipient}</span>
                      <span className={`font-bold ${d.status === "SENT" || d.status === "DELIVERED" ? "text-emerald-700" : "text-rose-700"}`} title={d.errorMessage}>
                        {d.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
