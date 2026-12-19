"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { downloadAuthorizedFile, formatMoney } from "@/components/FinanceNav";
import { Modal } from "@/components/Modal";
import {
  ActivityReceivablesTab,
  BookingSourcesTab,
  ExportsAndSchedulesTab,
  StaffAuditTab,
} from "@/components/reports/ReportsExtendedTabs";
import {
  type ActivityReceivablesPayload,
  type BookingSourcesPayload,
  type ExpenseReportPayload,
  type OccupancyReportPayload,
  type OwnerDashboardPayload,
  type ReportExportJob,
  type ReportPreset,
  type SalesReportPayload,
  type ScheduleDeliveryLog,
  type ScheduledReportConfig,
  type StaffAuditPayload,
  fmtComparison,
} from "@/components/reports/ReportsTypes";
import { apiFetch } from "@/lib/api";

type TabId = "owner" | "occupancy" | "sales" | "expenses" | "sources" | "activity" | "staff" | "exports";

interface RoomTypeOption {
  id: string;
  name: string;
}

const PRESET_OPTIONS: Array<{ value: ReportPreset; label: string }> = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last_7d", label: "Last 7 Days" },
  { value: "last_30d", label: "Last 30 Days" },
  { value: "this_week", label: "This Week" },
  { value: "this_month", label: "This Month" },
  { value: "previous_month", label: "Previous Month" },
  { value: "custom", label: "Custom Range" },
];

export default function ReportsAndDashboardPage() {
  const { selectedProperty } = useAppContext();
  const { hasPermission } = useBackend();
  const propId = selectedProperty.uuid;

  const [tab, setTab] = useState<TabId>("owner");
  const [preset, setPreset] = useState<ReportPreset>("last_30d");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [roomTypeId, setRoomTypeId] = useState("");
  const [department, setDepartment] = useState("");
  const [bookingSource, setBookingSource] = useState("");
  const [expenseCategory, setExpenseCategory] = useState("");
  const [salesSort, setSalesSort] = useState<"revenue" | "quantity">("revenue");
  const [auditSearch, setAuditSearch] = useState("");

  const [roomTypes, setRoomTypes] = useState<RoomTypeOption[]>([]);
  const [ownerDash, setOwnerDash] = useState<OwnerDashboardPayload | null>(null);
  const [occupancyRep, setOccupancyRep] = useState<OccupancyReportPayload | null>(null);
  const [salesRep, setSalesRep] = useState<SalesReportPayload | null>(null);
  const [expenseRep, setExpenseRep] = useState<ExpenseReportPayload | null>(null);
  const [sourcesRep, setSourcesRep] = useState<BookingSourcesPayload | null>(null);
  const [activityRep, setActivityRep] = useState<ActivityReceivablesPayload | null>(null);
  const [staffRep, setStaffRep] = useState<StaffAuditPayload | null>(null);
  const [exportsList, setExportsList] = useState<ReportExportJob[]>([]);
  const [schedules, setSchedules] = useState<ScheduledReportConfig[]>([]);
  const [deliveries, setDeliveries] = useState<ScheduleDeliveryLog[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  const [drillTitle, setDrillTitle] = useState("");
  const [drillItems, setDrillItems] = useState<Array<Record<string, unknown>>>([]);
  const [drillOpen, setDrillOpen] = useState(false);

  const canFinance = hasPermission("reports:finance:read") || hasPermission("finance:reports:read");
  const canOcc = hasPermission("reports:occupancy:read") || hasPermission("reports:read");
  const canSales = hasPermission("reports:sales:read") || hasPermission("reports:read");
  const canStaff = hasPermission("reports:staff:read") || hasPermission("reports:read");
  const canExport = hasPermission("reports:export") || hasPermission("finance:exports:run");
  const canSchedule = hasPermission("reports:schedule:manage");

  const buildQs = useCallback(
    (extra?: Record<string, string>) => {
      const qs = new URLSearchParams({ preset: preset === "custom" ? "last_30d" : preset });
      if (dateFrom) qs.set("date_from", dateFrom);
      if (dateTo) qs.set("date_to", dateTo);
      if (extra) {
        for (const [k, v] of Object.entries(extra)) {
          if (v) qs.set(k, v);
        }
      }
      return qs.toString();
    },
    [preset, dateFrom, dateTo]
  );

  const loadReports = useCallback(async () => {
    if (!propId) return;
    setLoading(true);
    setError(null);

    const tasks: Array<Promise<void>> = [
      apiFetch<RoomTypeOption[]>("/room-types", { propertyId: propId }).then(setRoomTypes).catch(() => {}),
      apiFetch<OwnerDashboardPayload>("/reports/owner-dashboard", { propertyId: propId }).then(setOwnerDash),
    ];
    if (canOcc) {
      tasks.push(
        apiFetch<OccupancyReportPayload>(`/reports/occupancy?${buildQs({ room_type_id: roomTypeId })}`, { propertyId: propId }).then(setOccupancyRep)
      );
    }
    if (canSales) {
      tasks.push(
        apiFetch<SalesReportPayload>(`/reports/sales?${buildQs({ department, sort_by: salesSort })}`, { propertyId: propId }).then(setSalesRep)
      );
    }
    if (canFinance) {
      tasks.push(
        apiFetch<ExpenseReportPayload>(`/reports/expenses?${buildQs({ category: expenseCategory })}`, { propertyId: propId }).then(setExpenseRep),
        apiFetch<ActivityReceivablesPayload>(`/reports/activity-receivables?${buildQs()}`, { propertyId: propId }).then(setActivityRep)
      );
    }
    tasks.push(
      apiFetch<BookingSourcesPayload>(`/reports/booking-sources?${buildQs({ booking_source: bookingSource })}`, { propertyId: propId }).then(setSourcesRep)
    );
    if (canStaff) {
      tasks.push(
        apiFetch<StaffAuditPayload>(`/reports/staff-audit?${buildQs({ search: auditSearch })}`, { propertyId: propId }).then(setStaffRep)
      );
    }
    if (canExport) {
      tasks.push(apiFetch<ReportExportJob[]>("/reports/exports", { propertyId: propId }).then(setExportsList));
    }
    if (canSchedule) {
      tasks.push(
        apiFetch<ScheduledReportConfig[]>("/reports/schedules", { propertyId: propId }).then(setSchedules),
        apiFetch<ScheduleDeliveryLog[]>("/reports/schedules/deliveries", { propertyId: propId }).then(setDeliveries)
      );
    }

    const res = await Promise.allSettled(tasks);
    const rejected = res.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    if (rejected.length > 0) {
      const msg = rejected[0].reason instanceof Error ? rejected[0].reason.message : "Failed to load one or more reports";
      setError(msg);
    }
    setLastUpdated(new Date().toLocaleTimeString());
    setLoading(false);
  }, [propId, buildQs, roomTypeId, department, salesSort, expenseCategory, bookingSource, auditSearch, canOcc, canSales, canFinance, canStaff, canExport, canSchedule]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const openDrilldown = async (title: string, metric: string, filterValue = "") => {
    setDrillTitle(title);
    setDrillItems([]);
    setDrillOpen(true);
    try {
      const res = await apiFetch<{ items: Array<Record<string, unknown>> }>(
        `/reports/drilldown?metric=${encodeURIComponent(metric)}&${buildQs({ filter_value: filterValue })}`,
        { propertyId: propId }
      );
      setDrillItems(res.items || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Drill-down failed");
    }
  };

  const triggerExport = async (reportType: string, exportFormat: "pdf" | "xlsx" | "csv") => {
    try {
      const created = await apiFetch<ReportExportJob>("/reports/exports", {
        method: "POST",
        propertyId: propId,
        body: JSON.stringify({
          propertyId: propId,
          reportType,
          exportFormat,
          preset: preset === "custom" ? "last_30d" : preset,
          dateFrom: dateFrom || null,
          dateTo: dateTo || null,
          roomTypeId: roomTypeId || null,
          department: department || null,
          category: expenseCategory || null,
          bookingSource: bookingSource || null,
          search: auditSearch || null,
        }),
      });
      await downloadAuthorizedFile(created.downloadUrl, created.fileName, propId);
      await loadReports();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed");
    }
  };

  const resetFilters = () => {
    setPreset("last_30d");
    setDateFrom("");
    setDateTo("");
    setRoomTypeId("");
    setDepartment("");
    setBookingSource("");
    setExpenseCategory("");
    setAuditSearch("");
  };

  const curr = ownerDash?.meta.currency || selectedProperty.currencyCode || "USD";
  const tabMap: Record<TabId, string> = {
    owner: "owner_summary",
    occupancy: "occupancy",
    sales: "sales",
    expenses: "expenses",
    sources: "booking_sources",
    activity: "activity_receivables",
    staff: "staff_audit",
    exports: "owner_summary",
  };

  return (
    <div className="space-y-5">
      {/* Header & Global Export Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-headline text-xl font-bold text-slate-900">Owner Executive BI &amp; Reports</h1>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
              {ownerDash?.reconciliation.balanced !== false ? "Reconciled Source of Truth" : "Check Reconciliation"}
            </span>
            {lastUpdated && <span className="text-[11px] text-slate-400">Updated {lastUpdated}</span>}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {selectedProperty.name} ({curr}) &bull; Business Date: {ownerDash?.meta.businessDate || "Live"} &bull; {ownerDash?.reconciliation.note}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void loadReports()} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            Refresh
          </button>
          {canExport && (
            <>
              <button type="button" onClick={() => void triggerExport(tabMap[tab], "pdf")} className="rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800">
                Export PDF
              </button>
              <button type="button" onClick={() => void triggerExport(tabMap[tab], "xlsx")} className="rounded-xl border border-emerald-700 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100">
                Export Excel (.xlsx)
              </button>
            </>
          )}
        </div>
      </div>

      {/* Shared Interactive Filter Bar */}
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm text-xs">
        <label className="font-medium text-slate-700">
          Date Range
          <select value={preset} onChange={(e) => setPreset(e.target.value as ReportPreset)} className="mt-1 block rounded-lg border border-slate-300 px-2.5 py-1.5">
            {PRESET_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        {preset === "custom" && (
          <>
            <label className="font-medium text-slate-700">
              From
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-2.5 py-1.5" />
            </label>
            <label className="font-medium text-slate-700">
              To
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-2.5 py-1.5" />
            </label>
          </>
        )}
        <label className="font-medium text-slate-700">
          Room Type
          <select value={roomTypeId} onChange={(e) => setRoomTypeId(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-2.5 py-1.5">
            <option value="">All Room Types</option>
            {roomTypes.map((rt) => <option key={rt.id} value={rt.id}>{rt.name}</option>)}
          </select>
        </label>
        <label className="font-medium text-slate-700">
          Department
          <select value={department} onChange={(e) => setDepartment(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-2.5 py-1.5">
            <option value="">All Departments</option>
            <option value="rooms">Rooms</option>
            <option value="kitchen">Kitchen / Restaurant</option>
            <option value="bar">Bar &amp; Beverage</option>
            <option value="otherServices">Other Services</option>
            <option value="misc">Miscellaneous</option>
          </select>
        </label>
        <label className="font-medium text-slate-700">
          Booking Source
          <select value={bookingSource} onChange={(e) => setBookingSource(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-2.5 py-1.5">
            <option value="">All Sources</option>
            <option value="Website">Website</option>
            <option value="Phone">Phone</option>
            <option value="Walk-In">Walk-In</option>
            <option value="OTA / Partner">OTA / Partner</option>
            <option value="Corporate / Group">Corporate / Group</option>
          </select>
        </label>
        <button type="button" onClick={resetFilters} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-100">
          Reset Filters
        </button>
      </div>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-900">{error}</div>}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["owner", "Owner Dashboard", true],
            ["occupancy", "Occupancy, ADR & RevPAR", canOcc],
            ["sales", "Department & Item Sales", canSales],
            ["expenses", "Expenses & MoM", canFinance],
            ["sources", "Booking Sources", true],
            ["activity", "Cancellations, Advances & AR", canFinance],
            ["staff", "Staff, Shifts & Voids", canStaff],
            ["exports", "Exports & Scheduled Briefs", canExport || canSchedule],
          ] as const
        )
          .filter(([, , allowed]) => allowed)
          .map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold border transition ${
                tab === id ? "bg-emerald-700 text-white border-emerald-700 shadow-sm" : "bg-white text-slate-700 border-slate-200 hover:bg-emerald-50"
              }`}
            >
              {lbl}
            </button>
          ))}
      </div>

      {loading && !ownerDash && <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Loading real-time PMS analytics...</div>}

      {/* TAB 1: OWNER DASHBOARD */}
      {tab === "owner" && ownerDash && (
        <div className="space-y-5">
          {ownerDash.alerts.length > 0 && (
            <div className="space-y-2">
              {ownerDash.alerts.map((al, i) => (
                <div key={i} className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs font-medium ${al.severity === "danger" ? "border-rose-200 bg-rose-50 text-rose-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
                  <span>{al.message}</span>
                  {al.drilldownMetric && (
                    <button type="button" onClick={() => void openDrilldown(al.code, al.drilldownMetric!)} className="rounded-lg bg-white px-2.5 py-1 font-bold shadow-xs">
                      Inspect &rarr;
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Today&apos;s Operations (Click Any Card for Drill-Down)</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                ["Today's Arrivals", String(ownerDash.operations.arrivalsToday), `${ownerDash.operations.pendingCheckins} pending check-in`, "arrivals"],
                ["Today's Departures", String(ownerDash.operations.departuresToday), `${ownerDash.operations.pendingCheckouts} pending checkout`, "departures"],
                ["In-House Guests", String(ownerDash.operations.inHouseGuests), `${ownerDash.operations.inHouseRooms} rooms occupied`, "in_house"],
                ["Occupancy %", `${ownerDash.operations.occupancyPct}%`, `${ownerDash.operations.occupiedRooms}/${ownerDash.operations.eligibleAvailableRooms} eligible`, "in_house"],
                ["Available Rooms", String(ownerDash.operations.availableRooms), `${ownerDash.operations.totalPhysicalRooms} physical total`, "available_rooms"],
                ["Maint. / Blocked", String(ownerDash.operations.blockedRooms), `${ownerDash.operations.maintenanceOrOooRooms} OOO / Maint.`, "ooo_rooms"],
              ].map(([lbl, val, sub, metric]) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => void openDrilldown(lbl, metric)}
                  className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm hover:border-emerald-400 hover:bg-emerald-50/40 transition"
                >
                  <div className="text-[11px] font-semibold text-slate-500">{lbl}</div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">{val}</div>
                  <div className="mt-1 text-[11px] text-emerald-700">{sub} &rarr;</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Financial Position (Earned Revenue vs Collections vs Advances vs Receivables vs Expenses)</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <button type="button" onClick={() => void openDrilldown("Posted Revenue Records", "revenue_items")} className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm hover:border-emerald-400">
                <div className="text-xs font-medium text-slate-500">Revenue Today (Earned)</div>
                <div className="mt-1 text-xl font-bold text-slate-900">{formatMoney(ownerDash.revenue.revenueToday, curr)}</div>
                <div className={`mt-1 text-[11px] font-semibold ${fmtComparison(ownerDash.revenue.dayComparison, curr).tone}`}>
                  vs Yesterday: {fmtComparison(ownerDash.revenue.dayComparison, curr).label}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">Rooms: {formatMoney(ownerDash.revenue.roomRevenueToday, curr)} &bull; F&amp;B: {formatMoney(ownerDash.revenue.fnbRevenueToday, curr)}</div>
              </button>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-xs font-medium text-slate-500">Revenue This Month (MTD)</div>
                <div className="mt-1 text-xl font-bold text-emerald-800">{formatMoney(ownerDash.revenue.revenueThisMonth, curr)}</div>
                <div className={`mt-1 text-[11px] font-semibold ${fmtComparison(ownerDash.revenue.monthComparison, curr).tone}`}>
                  {ownerDash.meta.comparisonLabel}: {fmtComparison(ownerDash.revenue.monthComparison, curr).label}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">Rooms: {formatMoney(ownerDash.revenue.roomRevenueThisMonth, curr)} &bull; F&amp;B: {formatMoney(ownerDash.revenue.fnbRevenueThisMonth, curr)}</div>
              </div>

              <button type="button" onClick={() => void openDrilldown("Pending Payment Slips & Confirmations", "pending_payments")} className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm hover:border-emerald-400">
                <div className="text-xs font-medium text-slate-500">Payments &amp; Advances Today</div>
                <div className="mt-1 text-xl font-bold text-blue-800">{formatMoney(ownerDash.collectionsAndBalances.paymentsReceivedToday, curr)}</div>
                <div className="mt-1 text-[11px] text-slate-600">Advances Today: {formatMoney(ownerDash.collectionsAndBalances.advancesReceivedToday, curr)} (Unalloc: {formatMoney(ownerDash.collectionsAndBalances.unallocatedAdvancesTotal, curr)})</div>
                <div className="mt-1 text-[11px] text-amber-700 font-semibold">Pending Slips ({ownerDash.collectionsAndBalances.pendingPaymentSlipsCount}): {formatMoney(ownerDash.collectionsAndBalances.pendingPaymentSlipsAmount, curr)} &rarr;</div>
              </button>

              <button type="button" onClick={() => void openDrilldown("Outstanding Guest Folio Balances", "unpaid_folios")} className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm hover:border-emerald-400">
                <div className="text-xs font-medium text-slate-500">Receivables &amp; Expenses (MTD)</div>
                <div className="mt-1 text-xl font-bold text-amber-800">{formatMoney(ownerDash.collectionsAndBalances.outstandingGuestBalances + ownerDash.collectionsAndBalances.corporateReceivables, curr)}</div>
                <div className="mt-1 text-[11px] text-slate-600">Guest: {formatMoney(ownerDash.collectionsAndBalances.outstandingGuestBalances, curr)} &bull; Corp AR: {formatMoney(ownerDash.collectionsAndBalances.corporateReceivables, curr)}</div>
                <div className="mt-1 text-[11px] text-rose-700 font-semibold">Approved Expenses MTD: {formatMoney(ownerDash.expenses.expensesThisMonth, curr)} (Today: {formatMoney(ownerDash.expenses.expensesToday, curr)})</div>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
              <h3 className="text-sm font-bold text-slate-900 mb-3">MTD Department Sales Breakdown</h3>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500 uppercase">
                  <tr>
                    <th className="py-2 pr-3">Department</th>
                    <th className="py-2 pr-3 text-right">Txns</th>
                    <th className="py-2 pr-3 text-right">Gross</th>
                    <th className="py-2 text-right">Net Sales</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ownerDash.revenue.departmentsThisMonth.map((d) => (
                    <tr key={d.key}>
                      <td className="py-2 pr-3 font-semibold text-slate-900">{d.department}</td>
                      <td className="py-2 pr-3 text-right">{d.transactionCount}</td>
                      <td className="py-2 pr-3 text-right">{formatMoney(d.grossSales, curr)}</td>
                      <td className="py-2 text-right font-bold text-emerald-700">{formatMoney(d.netSales, curr)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-2">Booking Activity (MTD)</h3>
              <div className="grid grid-cols-2 gap-3 text-xs mb-3">
                <div className="rounded-xl bg-slate-50 p-3">New Bookings Today: <strong>{ownerDash.bookings.newBookingsToday}</strong> (MTD: {ownerDash.bookings.newBookingsThisMonth})</div>
                <div className="rounded-xl bg-slate-50 p-3">Cancellations MTD: <strong className="text-amber-700">{ownerDash.bookings.cancellationsThisMonth}</strong> &bull; No-Shows: <strong className="text-rose-700">{ownerDash.bookings.noShowsThisMonth}</strong></div>
              </div>
              <div className="space-y-2">
                {ownerDash.bookings.sourceMix.map((s) => (
                  <div key={s.source} className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{s.source}</span>
                    <span>{s.reservationsCount} bookings ({s.contributionPct}%) &bull; {formatMoney(s.roomRevenue, curr)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: OCCUPANCY, ADR & REVPAR */}
      {tab === "occupancy" && occupancyRep && (
        <div className="space-y-5">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-900">{occupancyRep.policyNote}</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="text-xs text-slate-500">Period Occupancy</div><div className="text-2xl font-bold text-slate-900">{occupancyRep.summary.occupancyPct}%</div><div className="text-[11px] text-slate-500">{occupancyRep.summary.soldRoomNights} / {occupancyRep.summary.eligibleAvailableRoomNights} nights</div></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="text-xs text-slate-500">ADR</div><div className="text-2xl font-bold text-emerald-800">{formatMoney(occupancyRep.summary.adr, curr)}</div></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="text-xs text-slate-500">RevPAR</div><div className="text-2xl font-bold text-blue-800">{formatMoney(occupancyRep.summary.revpar, curr)}</div></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="text-xs text-slate-500">Blocked / OOO Nights</div><div className="text-2xl font-bold text-amber-800">{occupancyRep.summary.blockedRoomNights}</div></div>
          </div>

          {/* Daily Trend Bar Visualization */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Daily Occupancy Trend ({occupancyRep.dateFrom} &ndash; {occupancyRep.dateTo})</h3>
            <div className="flex items-end gap-1.5 h-36 overflow-x-auto pb-2">
              {occupancyRep.daily.map((d) => (
                <div key={d.date} className="flex flex-col items-center min-w-[26px] flex-1" title={`${d.date}: ${d.occupancyPct}% occ, ADR ${formatMoney(d.adr, curr)}`}>
                  <span className="text-[9px] text-slate-500 mb-1">{Math.round(d.occupancyPct)}%</span>
                  <div className="w-full max-w-[22px] rounded-t bg-emerald-600" style={{ height: `${Math.max(4, Math.min(100, d.occupancyPct))}%` }} />
                  <span className="text-[9px] text-slate-400 mt-1">{d.date.slice(5)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Room Type Performance</h3>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="py-2 pr-3">Room Type</th>
                  <th className="py-2 pr-3 text-right">Eligible Nights</th>
                  <th className="py-2 pr-3 text-right">Sold Nights</th>
                  <th className="py-2 pr-3 text-right">Occupancy</th>
                  <th className="py-2 pr-3 text-right">Room Revenue</th>
                  <th className="py-2 pr-3 text-right">ADR</th>
                  <th className="py-2 text-right">RevPAR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {occupancyRep.byRoomType.map((r) => (
                  <tr key={r.roomType}>
                    <td className="py-2 pr-3 font-semibold">{r.roomType}</td>
                    <td className="py-2 pr-3 text-right">{r.eligibleAvailableRoomNights}</td>
                    <td className="py-2 pr-3 text-right">{r.soldRoomNights}</td>
                    <td className="py-2 pr-3 text-right">{r.occupancyPct}%</td>
                    <td className="py-2 pr-3 text-right font-semibold">{formatMoney(r.roomRevenue, curr)}</td>
                    <td className="py-2 pr-3 text-right">{formatMoney(r.adr, curr)}</td>
                    <td className="py-2 text-right">{formatMoney(r.revpar, curr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: SALES (DEPARTMENT & ITEM) */}
      {tab === "sales" && salesRep && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-bold text-slate-900">Department Sales Summary</h3>
              <span className="text-[11px] text-slate-500">F&amp;B Folio Transfers Excluded from Dept Misc: {formatMoney(salesRep.fnbFolioTransferExcluded, curr)}</span>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="py-2 pr-3">Department</th>
                  <th className="py-2 pr-3 text-right">Txns</th>
                  <th className="py-2 pr-3 text-right">Gross</th>
                  <th className="py-2 pr-3 text-right">Discounts</th>
                  <th className="py-2 pr-3 text-right">Voids/Ref</th>
                  <th className="py-2 pr-3 text-right">Tax</th>
                  <th className="py-2 pr-3 text-right">Avg Ticket</th>
                  <th className="py-2 text-right">Net Sales</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {salesRep.departments.map((d) => (
                  <tr key={d.key}>
                    <td className="py-2 pr-3 font-semibold">{d.department}</td>
                    <td className="py-2 pr-3 text-right">{d.transactionCount}</td>
                    <td className="py-2 pr-3 text-right">{formatMoney(d.grossSales, curr)}</td>
                    <td className="py-2 pr-3 text-right">{formatMoney(d.discounts, curr)}</td>
                    <td className="py-2 pr-3 text-right text-rose-700">{formatMoney(d.voidsAndRefunds, curr)}</td>
                    <td className="py-2 pr-3 text-right">{formatMoney(d.taxAmount, curr)}</td>
                    <td className="py-2 pr-3 text-right">{formatMoney(d.avgTransactionValue, curr)}</td>
                    <td className="py-2 text-right font-bold text-emerald-700">{formatMoney(d.netSales, curr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-bold text-slate-900">Best-Selling Items (Click Row to View Orders)</h3>
              <div className="flex gap-2">
                <button type="button" onClick={() => setSalesSort("revenue")} className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${salesSort === "revenue" ? "bg-emerald-700 text-white" : "bg-slate-100 text-slate-700"}`}>Sort by Revenue</button>
                <button type="button" onClick={() => setSalesSort("quantity")} className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${salesSort === "quantity" ? "bg-emerald-700 text-white" : "bg-slate-100 text-slate-700"}`}>Sort by Quantity</button>
              </div>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Dept</th>
                  <th className="py-2 pr-3 text-right">Qty Sold</th>
                  <th className="py-2 pr-3 text-right">Avg Price</th>
                  <th className="py-2 pr-3 text-right">Voids</th>
                  <th className="py-2 text-right">Net Sales</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {salesRep.items.map((it, idx) => (
                  <tr key={`${it.itemName}-${idx}`} onClick={() => void openDrilldown(`Orders Containing ${it.itemName}`, "item_orders", it.itemName)} className="cursor-pointer hover:bg-emerald-50/40">
                    <td className="py-2 pr-3 font-semibold text-emerald-800">{it.itemName}</td>
                    <td className="py-2 pr-3">{it.category}</td>
                    <td className="py-2 pr-3">{it.department}</td>
                    <td className="py-2 pr-3 text-right font-semibold">{it.qtySold}</td>
                    <td className="py-2 pr-3 text-right">{formatMoney(it.avgSellingPrice, curr)}</td>
                    <td className="py-2 pr-3 text-right text-rose-700">{formatMoney(it.voidsAndRefunds, curr)}</td>
                    <td className="py-2 text-right font-bold">{formatMoney(it.netSales, curr)}</td>
                  </tr>
                ))}
                {salesRep.items.length === 0 && (
                  <tr><td colSpan={7} className="py-5 text-center text-slate-400">No completed F&amp;B item sales recorded in this date range.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: EXPENSES & MOM COMPARISON */}
      {tab === "expenses" && expenseRep && (
        <div className="space-y-5">
          {expenseRep.isPartialMonth && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs text-blue-900">
              Comparing partial MTD ({expenseRep.dateFrom} &ndash; {expenseRep.dateTo}) against equivalent previous MTD days ({expenseRep.compareFrom} &ndash; {expenseRep.compareTo}).
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="text-xs text-slate-500">Approved Expenses</div><div className="text-xl font-bold">{formatMoney(expenseRep.summary.totalApprovedExpenses, curr)}</div><div className={`text-[11px] font-semibold ${fmtComparison(expenseRep.summary.comparison, curr).tone}`}>{fmtComparison(expenseRep.summary.comparison, curr).label}</div></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="text-xs text-slate-500">Paid Expenses</div><div className="text-xl font-bold text-emerald-700">{formatMoney(expenseRep.summary.totalPaidExpenses, curr)}</div></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="text-xs text-slate-500">Approved Unpaid</div><div className="text-xl font-bold text-amber-700">{formatMoney(expenseRep.summary.outstandingUnpaidExpenses, curr)}</div></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="text-xs text-slate-500">Pending Approval</div><div className="text-xl font-bold text-slate-700">{formatMoney(expenseRep.summary.pendingApprovalExpenses, curr)}</div></div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Expense Category Breakdown ({expenseRep.compareLabel}) — Click Category to Drill Down</h3>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3 text-right">Current Period</th>
                  <th className="py-2 pr-3 text-right">Comparison Period</th>
                  <th className="py-2 pr-3 text-right">Difference</th>
                  <th className="py-2 text-right">Change %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenseRep.byCategory.map((c) => {
                  const cmp = fmtComparison(c, curr);
                  return (
                    <tr key={c.category} onClick={() => void openDrilldown(`Expenses: ${c.category}`, "expense_items", c.category)} className="cursor-pointer hover:bg-emerald-50/40">
                      <td className="py-2 pr-3 font-semibold text-emerald-800">{c.category}</td>
                      <td className="py-2 pr-3 text-right font-bold">{formatMoney(c.current, curr)}</td>
                      <td className="py-2 pr-3 text-right">{formatMoney(c.previous, curr)}</td>
                      <td className="py-2 pr-3 text-right">{formatMoney(c.delta, curr)}</td>
                      <td className={`py-2 text-right font-semibold ${cmp.tone}`}>{c.comparable && c.pctChange !== null ? `${c.pctChange}%` : "N/A (0 base)"}</td>
                    </tr>
                  );
                })}
                {expenseRep.byCategory.length === 0 && (
                  <tr><td colSpan={5} className="py-5 text-center text-slate-400">No approved expenses in this range.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "sources" && <BookingSourcesTab data={sourcesRep} />}
      {tab === "activity" && <ActivityReceivablesTab data={activityRep} />}
      {tab === "staff" && <StaffAuditTab data={staffRep} searchQuery={auditSearch} onSearchChange={setAuditSearch} />}
      {tab === "exports" && (
        <ExportsAndSchedulesTab
          propId={propId}
          exportsList={exportsList}
          schedules={schedules}
          deliveries={deliveries}
          canExport={canExport}
          canSchedule={canSchedule}
          onRefresh={loadReports}
          onTriggerExport={triggerExport}
        />
      )}

      {/* Universal Drill-Down Modal */}
      <Modal open={drillOpen} onClose={() => setDrillOpen(false)} title={`Drill-Down: ${drillTitle}`}>
        <div className="max-h-96 overflow-y-auto text-xs space-y-2">
          {drillItems.length === 0 ? (
            <p className="py-6 text-center text-slate-500">No underlying records matched this KPI.</p>
          ) : (
            drillItems.map((item, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-wrap justify-between gap-2">
                {Object.entries(item).map(([k, v]) => (
                  <div key={k} className="min-w-[110px]">
                    <span className="text-[10px] uppercase text-slate-400 block">{k}</span>
                    <span className="font-medium text-slate-800">{String(v ?? "-")}</span>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
}
