"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { Modal } from "@/components/Modal";
import { Pagination } from "@/components/Pagination";
import { apiFetch } from "@/lib/api";
import { escapeCsvCell, escapeHtml } from "@/lib/html";

interface ExpenseItem {
  id: string;
  code: string;
  category: string;
  vendor: string;
  description: string;
  billMonth: string;
  billDate: string;
  dueDate: string | null;
  amount: number;
  currency: string;
  meterUnits: number | null;
  unitLabel: string;
  status: string;
  paymentMethod: string;
  referenceNo: string;
}

interface ExpenseResponse {
  currencyCode: string;
  month: string;
  categories: string[];
  totalAmount: number;
  unpaidAmount: number;
  overdueCount: number;
  byCategory: Array<{ category: string; amount: number }>;
  items: ExpenseItem[];
}

interface PayrollProfile {
  id: string;
  employeeName: string;
  roleTitle: string;
  department: string;
  baseSalary: number;
  defaultAllowance: number;
  bankDetails: string;
}

interface PayrollRun {
  id: string;
  code: string;
  employeeName: string;
  roleTitle: string;
  department: string;
  payMonth: string;
  baseSalary: number;
  overtimeBonus: number;
  serviceChargeShare: number;
  deductions: number;
  netPay: number;
  currency: string;
  status: string;
  paymentMethod: string;
  referenceNo: string;
  notes: string;
}

interface PayrollRunsResponse {
  currencyCode: string;
  payMonth: string;
  totalNetPay: number;
  paidNetPay: number;
  pendingNetPay: number;
  items: PayrollRun[];
}

interface HotelPnl {
  propertyName: string;
  currencyCode: string;
  month: string;
  grossRevenue: number;
  occupiedRoomNights: number;
  totalPayroll: number;
  paidPayroll: number;
  electricityCost: number;
  electricityKwh: number;
  waterCost: number;
  waterM3: number;
  totalUtilities: number;
  otherOperatingExpenses: number;
  totalExpenses: number;
  netProfit: number;
  profitMarginPct: number;
  payrollToRevenuePct: number;
  costPerOccupiedRoom: number;
  utilityPerRoomNight: number;
  expenseBreakdown: Array<{ category: string; amount: number; meterUnits: number }>;
  intelligenceInsights: string[];
}

const EXPENSE_CATEGORIES = [
  "Electricity",
  "Water",
  "Internet & Telecom",
  "Gas & Fuel",
  "Laundry & Linen",
  "F&B Supplies",
  "Housekeeping Supplies",
  "Maintenance & Repairs",
  "Marketing & OTA",
  "Rent & Lease",
  "Taxes & Licenses",
  "Other",
];

const DEPARTMENTS = [
  "Front Desk",
  "Housekeeping",
  "Kitchen & F&B",
  "Maintenance",
  "Security",
  "Management",
  "Operations",
];

export default function ExpensesAndPayrollPage() {
  const { selectedProperty } = useAppContext();
  const { status: authStatus, activeProperty, hasPermission } = useBackend();
  const propUuid = activeProperty?.uuid;
  const canEdit = hasPermission("billing:refund");

  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [activeTab, setActiveTab] = useState<"bills" | "payroll" | "profiles">("bills");
  const [catFilter, setCatFilter] = useState("All");

  const [pnl, setPnl] = useState<HotelPnl | null>(null);
  const [expenses, setExpenses] = useState<ExpenseResponse | null>(null);
  const [payroll, setPayroll] = useState<PayrollRunsResponse | null>(null);
  const [profiles, setProfiles] = useState<PayrollProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // New Bill form
  const [billCat, setBillCat] = useState("Electricity");
  const [billVendor, setBillVendor] = useState("");
  const [billDesc, setBillDesc] = useState("");
  const [billAmount, setBillAmount] = useState("");
  const [billUnits, setBillUnits] = useState("");
  const [billDue, setBillDue] = useState("");
  const [billStatus, setBillStatus] = useState<"Unpaid" | "Paid">("Unpaid");

  // New Profile form
  const [empName, setEmpName] = useState("");
  const [empRole, setEmpRole] = useState("Front Desk Agent");
  const [empDept, setEmpDept] = useState("Front Desk");
  const [empSalary, setEmpSalary] = useState("");
  const [empAllowance, setEmpAllowance] = useState("0");
  const [empBank, setEmpBank] = useState("");
  const [profileSearch, setProfileSearch] = useState("");
  const [profileDeptFilter, setProfileDeptFilter] = useState("All");
  const [profilePage, setProfilePage] = useState(1);
  const [profilePageSize, setProfilePageSize] = useState(15);
  const [editingProfile, setEditingProfile] = useState<PayrollProfile | null>(null);
  const [editEmpName, setEditEmpName] = useState("");
  const [editEmpRole, setEditEmpRole] = useState("");
  const [editEmpDept, setEditEmpDept] = useState("Front Desk");
  const [editEmpSalary, setEditEmpSalary] = useState("");
  const [editEmpAllowance, setEditEmpAllowance] = useState("");
  const [editEmpBank, setEditEmpBank] = useState("");

  // Generate Payroll form
  const [scPool, setScPool] = useState("0");
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    if (authStatus !== "live" || !propUuid) return;
    setLoading(true);
    setError(null);
    try {
      const [pnlRes, expRes, payRes, profRes] = await Promise.all([
        apiFetch<HotelPnl>(`/finance/pnl?month=${month}`, { propertyId: propUuid }),
        apiFetch<ExpenseResponse>(
          `/expenses?month=${month}${catFilter !== "All" ? `&category=${encodeURIComponent(catFilter)}` : ""}`,
          { propertyId: propUuid }
        ),
        apiFetch<PayrollRunsResponse>(`/payroll/runs?month=${month}`, { propertyId: propUuid }),
        apiFetch<PayrollProfile[]>("/payroll/profiles", { propertyId: propUuid }),
      ]);
      setPnl(pnlRes);
      setExpenses(expRes);
      setPayroll(payRes);
      setProfiles(profRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load payroll & utility bills");
    } finally {
      setLoading(false);
    }
  }, [authStatus, propUuid, month, catFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const curr = pnl?.currencyCode || selectedProperty.currencyCode || "USD";

  const handleCreateBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propUuid) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/expenses", {
        method: "POST",
        propertyId: propUuid,
        body: JSON.stringify({
          category: billCat,
          vendor: billVendor.trim(),
          description: billDesc.trim(),
          billMonth: month,
          dueDate: billDue || null,
          amount: Number(billAmount),
          meterUnits: billUnits.trim() ? Number(billUnits) : null,
          unitLabel: billCat === "Electricity" ? "kWh" : billCat === "Water" ? "m3" : "",
          status: billStatus,
          paymentMethod: billStatus === "Paid" ? "Bank Transfer" : "",
        }),
      });
      setBillVendor("");
      setBillDesc("");
      setBillAmount("");
      setBillUnits("");
      setBillDue("");
      await loadAll();
      setNotice(`${billCat} bill logged for ${month}. Live P&L updated.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log bill");
    } finally {
      setBusy(false);
    }
  };

  const handlePayBill = async (exp: ExpenseItem) => {
    setError(null);
    try {
      await apiFetch(`/expenses/${exp.id}/pay`, {
        method: "POST",
        body: JSON.stringify({ paymentMethod: "Bank Transfer", referenceNo: `PAID-${month}` }),
      });
      await loadAll();
      setNotice(`Marked ${exp.category} (${exp.code}) as Paid.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to mark paid");
    }
  };

  const handleDeleteBill = async (id: string) => {
    try {
      await apiFetch(`/expenses/${id}`, { method: "DELETE" });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const handleAddProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propUuid) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/payroll/profiles", {
        method: "POST",
        propertyId: propUuid,
        body: JSON.stringify({
          employeeName: empName.trim(),
          roleTitle: empRole.trim(),
          department: empDept,
          baseSalary: Number(empSalary) || 0,
          defaultAllowance: Number(empAllowance) || 0,
          bankDetails: empBank.trim(),
        }),
      });
      setEmpName("");
      setEmpSalary("");
      setEmpAllowance("0");
      setEmpBank("");
      await loadAll();
      setNotice("Staff payroll profile saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add employee profile");
    } finally {
      setBusy(false);
    }
  };

  const handleGeneratePayroll = async () => {
    if (!propUuid) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ createdSlips: number; perEmployeeServiceCharge: number }>(
        "/payroll/runs/generate",
        {
          method: "POST",
          propertyId: propUuid,
          body: JSON.stringify({
            payMonth: month,
            serviceChargePool: Number(scPool) || 0,
          }),
        }
      );
      await loadAll();
      setNotice(
        res.createdSlips > 0
          ? `Generated ${res.createdSlips} payslip(s) for ${month} (+${curr} ${res.perEmployeeServiceCharge.toFixed(2)} service charge/staff).`
          : `All active staff already have payslips generated for ${month}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payroll generation failed");
    } finally {
      setBusy(false);
    }
  };

  const handlePaySlip = async (run: PayrollRun) => {
    try {
      await apiFetch(`/payroll/runs/${run.id}/pay`, {
        method: "POST",
        body: JSON.stringify({ paymentMethod: "Bank Transfer", referenceNo: `SAL-${month}` }),
      });
      await loadAll();
      setNotice(`Marked ${run.employeeName}'s ${month} salary as Paid.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to mark salary paid");
    }
  };

  const handlePrintPayslip = (run: PayrollRun) => {
    const win = window.open("", "_blank", "width=720,height=780");
    if (!win) return;
    win.opener = null;
    const h = escapeHtml;
    win.document.write(`
      <html>
        <head>
          <title>Payslip — ${h(run.employeeName)} (${h(run.payMonth)})</title>
          <style>
            body { font-family: Inter, Arial, sans-serif; padding: 36px; color: #18392B; }
            .hdr { border-bottom: 2px solid #066839; padding-bottom: 12px; margin-bottom: 24px; display: flex; justify-content: space-between; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; }
            th, td { border-bottom: 1px solid #d8e3dd; padding: 10px 8px; text-align: left; font-size: 14px; }
            .amt { text-align: right; font-family: monospace; }
            .tot { font-weight: 800; font-size: 16px; color: #066839; border-top: 2px solid #066839; }
          </style>
        </head>
        <body>
          <div class="hdr">
            <div><h2 style="margin:0">${h(selectedProperty.name)}</h2><div style="font-size:12px;color:#555">Official Staff Payslip · ${h(run.payMonth)}</div></div>
            <div style="text-align:right;font-family:monospace"><strong>${h(run.code)}</strong><div>${h(run.status)}</div></div>
          </div>
          <p><strong>Employee:</strong> ${h(run.employeeName)} · <strong>Role:</strong> ${h(run.roleTitle)} (${h(run.department)})</p>
          <table>
            <tr><th>Earnings / Deductions</th><th class="amt">Amount (${h(run.currency)})</th></tr>
            <tr><td>Base Monthly Salary</td><td class="amt">${run.baseSalary.toFixed(2)}</td></tr>
            <tr><td>Allowance / Overtime Bonus</td><td class="amt">${run.overtimeBonus.toFixed(2)}</td></tr>
            <tr><td>Service Charge Share</td><td class="amt">${run.serviceChargeShare.toFixed(2)}</td></tr>
            <tr><td>Deductions / Advances</td><td class="amt">-${run.deductions.toFixed(2)}</td></tr>
            <tr class="tot"><td>Net Salary Payable</td><td class="amt">${h(run.currency)} ${run.netPay.toFixed(2)}</td></tr>
          </table>
          <script>window.onload = function(){ window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const handleExportPayrollCsv = () => {
    if (!payroll || payroll.items.length === 0) return;
    const header = ["Slip Code", "Month", "Employee", "Role", "Department", "Base", "Bonus", "Service Charge", "Deductions", "Net Pay", "Currency", "Status"];
    const rows = payroll.items.map((r) => [
      r.code, r.payMonth, r.employeeName, r.roleTitle, r.department,
      r.baseSalary, r.overtimeBonus, r.serviceChargeShare, r.deductions, r.netPay, r.currency, r.status,
    ]);
    const csv = [header, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selectedProperty.slug || "hotel"}-payroll-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Staff Payroll, Utility Bills &amp; Live Hotel P&amp;L
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Track Electricity, Water (with meter units), operating bills, and monthly payroll — feeding the VORWIK Intelligence Layer.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="month"
            aria-label="Select accounting month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
          />
          <button
            type="button"
            onClick={loadAll}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-label text-label-sm hover:bg-light-surface-container-low"
          >
            {loading ? "Syncing..." : "Refresh"}
          </button>
        </div>
      </div>

      {/* Live Monthly Hotel P&L Hero */}
      <section className="rounded-lg bg-gradient-to-r from-[#0F5132] via-[#066839] to-[#1B7D4F] text-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-white/15 px-3 py-0.5 font-label text-[11px] uppercase tracking-wide">
            Live Monthly P&amp;L · {month} · VORWIK Intelligence Dataset
          </span>
          <span className="font-mono text-xs text-white/85">
            {pnl?.occupiedRoomNights ?? 0} occupied room-nights · CPOR: {curr}{" "}
            {Math.round(pnl?.costPerOccupiedRoom ?? 0).toLocaleString()}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="rounded-lg bg-black/20 p-3">
            <div className="text-[11px] text-white/75">Gross Revenue</div>
            <div className="font-mono text-lg font-bold mt-0.5">
              {curr} {Math.round(pnl?.grossRevenue ?? 0).toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg bg-black/20 p-3">
            <div className="text-[11px] text-white/75">Staff Payroll</div>
            <div className="font-mono text-lg font-bold mt-0.5">
              {curr} {Math.round(pnl?.totalPayroll ?? 0).toLocaleString()}
            </div>
            <div className="text-[10px] text-white/70">{pnl?.payrollToRevenuePct ?? 0}% of rev</div>
          </div>
          <div className="rounded-lg bg-black/20 p-3">
            <div className="text-[11px] text-white/75">Electricity &amp; Water</div>
            <div className="font-mono text-lg font-bold mt-0.5">
              {curr} {Math.round(pnl?.totalUtilities ?? 0).toLocaleString()}
            </div>
            <div className="text-[10px] text-white/70">
              {pnl?.electricityKwh ? `${pnl.electricityKwh} kWh` : "0 kWh"} · {pnl?.waterM3 ? `${pnl.waterM3} m³` : "0 m³"}
            </div>
          </div>
          <div className="rounded-lg bg-black/20 p-3">
            <div className="text-[11px] text-white/75">Other Operating Bills</div>
            <div className="font-mono text-lg font-bold mt-0.5">
              {curr} {Math.round(pnl?.otherOperatingExpenses ?? 0).toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg bg-white text-[#066839] p-3 col-span-2 lg:col-span-1">
            <div className="text-[11px] font-semibold uppercase">Net Operating Profit</div>
            <div
              className={`font-mono text-xl font-extrabold mt-0.5 ${
                (pnl?.netProfit ?? 0) < 0 ? "text-red-700" : "text-[#066839]"
              }`}
            >
              {curr} {Math.round(pnl?.netProfit ?? 0).toLocaleString()}
            </div>
            <div className="text-[11px] font-mono">Margin: {pnl?.profitMarginPct ?? 0}%</div>
          </div>
        </div>

        {pnl && pnl.intelligenceInsights.length > 0 && (
          <div className="rounded-md bg-black/20 px-3.5 py-2.5 text-xs text-white/90 space-y-1">
            <div className="font-semibold uppercase tracking-wide text-[10px] text-white/75">
              VORWIK Intelligence Signals
            </div>
            {pnl.intelligenceInsights.map((ins, i) => (
              <div key={i}>• {ins}</div>
            ))}
          </div>
        )}
      </section>

      {notice && (
        <div className="rounded border border-success/40 bg-success-container/40 px-4 py-2.5 text-body-sm text-on-success-container">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded border border-light-error/40 bg-light-error-container/60 px-4 py-2.5 text-body-sm text-light-on-error-container">
          {error}
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-light-outline-variant pb-2">
        {(
          [
            ["bills", `Utility & Operating Bills (${expenses?.items.length ?? 0})`],
            ["payroll", `Monthly Staff Payroll (${payroll?.items.length ?? 0})`],
            ["profiles", `Staff Salary Profiles (${profiles.length})`],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setActiveTab(k)}
            className={`px-4 py-2 rounded font-label text-label-md ${
              activeTab === k
                ? "bg-light-primary-container text-light-on-primary-container"
                : "text-light-on-surface-variant hover:bg-light-surface-container-low"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {/* TAB 1: Utility & Operating Bills */}
      {activeTab === "bills" && (
        <div className="space-y-5">
          {canEdit && (
            <form
              onSubmit={handleCreateBill}
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-3"
            >
              <h2 className="font-headline text-title-md">Log Utility / Operating Bill ({month})</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <select
                  value={billCat}
                  onChange={(e) => setBillCat(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  placeholder="Vendor (e.g. CEB, NWSDB, Dialog)"
                  value={billVendor}
                  onChange={(e) => setBillVendor(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
                />
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder={`Amount (${curr}) *`}
                  value={billAmount}
                  onChange={(e) => setBillAmount(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm"
                />
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  placeholder={billCat === "Electricity" ? "Meter kWh (optional)" : billCat === "Water" ? "Meter m³ (optional)" : "Units (optional)"}
                  value={billUnits}
                  onChange={(e) => setBillUnits(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm"
                />
                <input
                  placeholder="Notes / Account # (optional)"
                  value={billDesc}
                  onChange={(e) => setBillDesc(e.target.value)}
                  className="sm:col-span-2 rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
                />
                <input
                  type="date"
                  value={billDue}
                  onChange={(e) => setBillDue(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm"
                />
                <select
                  value={billStatus}
                  onChange={(e) => setBillStatus(e.target.value as "Unpaid" | "Paid")}
                  className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
                >
                  <option value="Unpaid">Unpaid / Pending</option>
                  <option value="Paid">Already Paid</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-sm hover:opacity-95 disabled:opacity-50"
              >
                {busy ? "Saving..." : "+ Log Bill"}
              </button>
            </form>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {["All", "Electricity", "Water", "Internet & Telecom", "Laundry & Linen", "F&B Supplies", "Maintenance & Repairs", "Rent & Lease"].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className={`rounded-full px-3 py-1 text-xs font-label border ${
                  catFilter === c
                    ? "bg-light-primary text-light-on-primary border-light-primary"
                    : "bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface-variant"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest divide-y divide-light-outline-variant">
            {!expenses || expenses.items.length === 0 ? (
              <div className="p-8 text-center text-body-sm text-light-on-surface-variant">
                No utility or operating bills recorded for {month}. Log your Electricity (CEB), Water (NWSDB), or other bills above to see live Net Profit!
              </div>
            ) : (
              expenses.items.map((exp) => (
                <div key={exp.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-light-on-surface-variant">{exp.code}</span>
                      <strong className="font-label text-label-md text-light-on-surface">
                        {exp.category}
                        {exp.vendor ? ` · ${exp.vendor}` : ""}
                      </strong>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-label ${
                          exp.status === "Paid"
                            ? "bg-success-container text-on-success-container"
                            : exp.status === "Overdue"
                            ? "bg-light-error-container text-light-on-error-container"
                            : "bg-warning-container text-on-warning-container"
                        }`}
                      >
                        {exp.status}
                      </span>
                    </div>
                    <p className="text-xs text-light-on-surface-variant">
                      {exp.description || `Bill for ${exp.billMonth}`}
                      {exp.meterUnits !== null ? ` · Meter: ${exp.meterUnits} ${exp.unitLabel}` : ""}
                      {exp.dueDate ? ` · Due ${exp.dueDate}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-base font-bold text-light-on-surface">
                      {exp.currency} {exp.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                    {canEdit && exp.status !== "Paid" && (
                      <button
                        type="button"
                        onClick={() => handlePayBill(exp)}
                        className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 font-label text-xs"
                      >
                        Mark Paid
                      </button>
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleDeleteBill(exp.id)}
                        className="text-xs text-light-error hover:underline"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Monthly Staff Payroll */}
      {activeTab === "payroll" && (
        <div className="space-y-5">
          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-headline text-title-md">Run Monthly Staff Payroll ({month})</h2>
              <p className="text-body-sm text-light-on-surface-variant">
                Generates payslips for all {profiles.length} active staff profiles. Optional Service Charge Pool splits evenly per employee.
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex flex-col gap-1">
                <span className="font-label text-xs text-light-on-surface-variant">Service Charge Pool ({curr})</span>
                <input
                  type="number"
                  min="0"
                  value={scPool}
                  onChange={(e) => setScPool(e.target.value)}
                  className="w-36 rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-1.5 font-mono text-sm"
                />
              </label>
              {canEdit && (
                <button
                  type="button"
                  disabled={busy || profiles.length === 0}
                  onClick={handleGeneratePayroll}
                  className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm hover:opacity-95 disabled:opacity-50"
                >
                  Generate {month} Payroll
                </button>
              )}
              {payroll && payroll.items.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportPayrollCsv}
                  className="rounded border border-light-outline-variant px-3.5 py-2 font-label text-label-sm"
                >
                  Export CSV
                </button>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest divide-y divide-light-outline-variant">
            {!payroll || payroll.items.length === 0 ? (
              <div className="p-8 text-center text-body-sm text-light-on-surface-variant">
                No payslips generated for {month} yet. Add staff under <strong>Staff Salary Profiles</strong> and click <strong>Generate {month} Payroll</strong>.
              </div>
            ) : (
              payroll.items.map((run) => (
                <div key={run.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-light-on-surface-variant">{run.code}</span>
                      <strong className="font-label text-label-md">{run.employeeName}</strong>
                      <span className="text-xs text-light-on-surface-variant">
                        {run.roleTitle} · {run.department}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-label ${
                          run.status === "Paid"
                            ? "bg-success-container text-on-success-container"
                            : "bg-warning-container text-on-warning-container"
                        }`}
                      >
                        {run.status}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-light-on-surface-variant">
                      Base: {run.baseSalary.toLocaleString()} + Bonus: {run.overtimeBonus.toLocaleString()} + Svc Chg:{" "}
                      {run.serviceChargeShare.toLocaleString()} − Ded: {run.deductions.toLocaleString()}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="font-mono text-base font-bold text-light-primary mr-2">
                      {run.currency} {run.netPay.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePrintPayslip(run)}
                      className="rounded border border-light-outline-variant px-2.5 py-1.5 font-label text-xs"
                    >
                      Payslip
                    </button>
                    {canEdit && run.status !== "Paid" && (
                      <button
                        type="button"
                        onClick={() => handlePaySlip(run)}
                        className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 font-label text-xs"
                      >
                        Mark Paid
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Staff Salary Profiles */}
      {activeTab === "profiles" && (
        <div className="space-y-5">
          {canEdit && (
            <form
              onSubmit={handleAddProfile}
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-3"
            >
              <h2 className="font-headline text-title-md">Add Staff Member to Payroll</h2>
              <p className="text-xs text-light-on-surface-variant">
                Add any hotel employee (including Kitchen, Housekeeping, Gardeners &amp; Security who don&apos;t need a PMS login).
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input
                  required
                  placeholder="Employee Full Name *"
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
                />
                <input
                  required
                  placeholder="Role Title (e.g. Head Chef, Housekeeper)"
                  value={empRole}
                  onChange={(e) => setEmpRole(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
                />
                <select
                  value={empDept}
                  onChange={(e) => setEmpDept(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder={`Base Monthly Salary (${curr}) *`}
                  value={empSalary}
                  onChange={(e) => setEmpSalary(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder={`Monthly Allowance (${curr})`}
                  value={empAllowance}
                  onChange={(e) => setEmpAllowance(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm"
                />
                <input
                  placeholder="Bank / Account Details (optional)"
                  value={empBank}
                  onChange={(e) => setEmpBank(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-sm"
              >
                + Save Employee Profile
              </button>
            </form>
          )}

          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-3.5 flex flex-wrap items-center gap-2.5">
            <label className="relative flex items-center flex-1 min-w-[200px]">
              <span className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 pointer-events-none" aria-hidden="true">
                search
              </span>
              <input
                type="search"
                value={profileSearch}
                onChange={(e) => {
                  setProfileSearch(e.target.value);
                  setProfilePage(1);
                }}
                placeholder="Search employee name, role, department, or bank..."
                className="w-full rounded-lg bg-light-surface-container-low border border-light-outline-variant pl-9 pr-3 py-1.5 text-xs text-light-on-surface placeholder:text-light-outline focus:border-accent focus:ring-1 focus:ring-accent"
              />
            </label>
            <select
              aria-label="Filter by department"
              value={profileDeptFilter}
              onChange={(e) => {
                setProfileDeptFilter(e.target.value);
                setProfilePage(1);
              }}
              className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-label text-xs text-light-on-surface"
            >
              <option value="All">All Departments</option>
              {Array.from(new Set([...DEPARTMENTS, ...profiles.map((p) => p.department)])).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            {(profileSearch.trim() || profileDeptFilter !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setProfileSearch("");
                  setProfileDeptFilter("All");
                  setProfilePage(1);
                }}
                className="rounded-lg border border-light-outline-variant bg-white hover:bg-light-surface-container-low px-2.5 py-1.5 font-label text-xs text-light-primary"
              >
                Clear
              </button>
            )}
          </div>

          {(() => {
            const q = profileSearch.trim().toLowerCase();
            const filteredProfiles = profiles.filter((p) => {
              if (profileDeptFilter !== "All" && p.department !== profileDeptFilter) return false;
              if (!q) return true;
              return (
                p.employeeName.toLowerCase().includes(q) ||
                p.roleTitle.toLowerCase().includes(q) ||
                p.department.toLowerCase().includes(q) ||
                (p.bankDetails || "").toLowerCase().includes(q)
              );
            });
            const pagedProfiles = filteredProfiles.slice(
              (profilePage - 1) * profilePageSize,
              profilePage * profilePageSize
            );
            return (
              <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden">
                <div className="divide-y divide-light-outline-variant">
                  {filteredProfiles.length === 0 ? (
                    <div className="p-8 text-center text-body-sm text-light-on-surface-variant">
                      {profiles.length === 0
                        ? "No staff salary profiles yet. Add your team above to run monthly payroll in 1 click."
                        : "No staff profiles match your search or department filter."}
                    </div>
                  ) : (
                    pagedProfiles.map((p) => (
                      <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="font-label text-label-md">
                            {p.employeeName} · <span className="text-light-on-surface-variant">{p.roleTitle}</span>
                          </div>
                          <div className="text-xs text-light-on-surface-variant">
                            {p.department}
                            {p.bankDetails ? ` · Bank: ${p.bankDetails}` : ""}
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right font-mono text-sm">
                            <div className="font-bold text-light-primary">
                              {curr} {p.baseSalary.toLocaleString()} / mo
                            </div>
                            {p.defaultAllowance > 0 && (
                              <div className="text-xs text-light-on-surface-variant">
                                +{curr} {p.defaultAllowance.toLocaleString()} allowance
                              </div>
                            )}
                          </div>
                          {canEdit && (
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProfile(p);
                                  setEditEmpName(p.employeeName);
                                  setEditEmpRole(p.roleTitle);
                                  setEditEmpDept(p.department);
                                  setEditEmpSalary(String(p.baseSalary));
                                  setEditEmpAllowance(String(p.defaultAllowance || 0));
                                  setEditEmpBank(p.bankDetails || "");
                                }}
                                className="text-xs font-semibold text-light-primary hover:underline"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/payroll/profiles/${p.id}`, { method: "DELETE" });
                                  await loadAll();
                                }}
                                className="text-xs text-light-error hover:underline"
                              >
                                Remove
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <Pagination
                  totalItems={filteredProfiles.length}
                  currentPage={profilePage}
                  pageSize={profilePageSize}
                  onPageChange={setProfilePage}
                  onPageSizeChange={setProfilePageSize}
                  itemLabel="staff"
                />
              </div>
            );
          })()}

          <Modal
            open={Boolean(editingProfile)}
            onClose={() => setEditingProfile(null)}
            title={editingProfile ? `Edit Staff Profile — ${editingProfile.employeeName}` : "Edit Staff Profile"}
          >
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!editingProfile) return;
                setBusy(true);
                setError(null);
                try {
                  await apiFetch(`/payroll/profiles/${editingProfile.id}`, {
                    method: "PATCH",
                    body: JSON.stringify({
                      employeeName: editEmpName.trim(),
                      roleTitle: editEmpRole.trim(),
                      department: editEmpDept,
                      baseSalary: Number(editEmpSalary) || 0,
                      defaultAllowance: Number(editEmpAllowance) || 0,
                      bankDetails: editEmpBank.trim(),
                    }),
                  });
                  setEditingProfile(null);
                  await loadAll();
                  setNotice(`Updated payroll profile for ${editEmpName.trim()}.`);
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Could not update staff profile");
                } finally {
                  setBusy(false);
                }
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-xs text-light-on-surface-variant">Employee Full Name</span>
                  <input
                    required
                    value={editEmpName}
                    onChange={(e) => setEditEmpName(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-xs text-light-on-surface-variant">Role Title</span>
                  <input
                    required
                    value={editEmpRole}
                    onChange={(e) => setEditEmpRole(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-xs text-light-on-surface-variant">Department</span>
                  <select
                    value={editEmpDept}
                    onChange={(e) => setEditEmpDept(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
                  >
                    {Array.from(new Set([...DEPARTMENTS, editEmpDept])).map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-xs text-light-on-surface-variant">Base Monthly Salary ({curr})</span>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={editEmpSalary}
                    onChange={(e) => setEditEmpSalary(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-xs text-light-on-surface-variant">Monthly Allowance ({curr})</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={editEmpAllowance}
                    onChange={(e) => setEditEmpAllowance(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-xs text-light-on-surface-variant">Bank / Account Details</span>
                  <input
                    value={editEmpBank}
                    onChange={(e) => setEditEmpBank(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProfile(null)}
                  className="rounded border border-light-outline-variant px-4 py-2 font-label text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded bg-light-primary text-light-on-primary px-5 py-2 font-label text-xs disabled:opacity-50"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </Modal>
        </div>
      )}
    </div>
  );
}
