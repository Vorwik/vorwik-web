"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { FinanceNav, downloadAuthorizedFile, formatMoney } from "@/components/FinanceNav";
import { apiFetch } from "@/lib/api";

interface ExportJob {
  id: string;
  exportCode: string;
  exportType: string;
  exportFormat: string;
  status: string;
  rowCount: number;
  fileName: string;
  downloadUrl: string;
  requestedBy: string;
  createdAt: string;
}

const EXPORT_TYPES = [
  { id: "income_expenses", label: "Income & Expense Summary" },
  { id: "income", label: "Income Breakdown" },
  { id: "expenses", label: "Expenses Ledger" },
  { id: "expense_approvals", label: "Expense Approval History" },
  { id: "budgets", label: "Monthly Budgets" },
  { id: "cash_shifts", label: "Cashier Shifts & Variance" },
  { id: "cash_movements", label: "Cash Movements Ledger" },
  { id: "cash_reconciliations", label: "Cash Reconciliation Audit" },
  { id: "suppliers", label: "Supplier Directory" },
  { id: "purchase_orders", label: "Purchase Orders" },
  { id: "goods_received", label: "Goods Received Notes (GRN)" },
  { id: "stock_movements", label: "Inventory Stock Movements" },
];

export default function FinanceReportsAndExportsPage() {
  const { selectedProperty } = useAppContext();
  const { hasPermission } = useBackend();
  const [dateFrom, setDateFrom] = useState(() => `${new Date().toISOString().slice(0, 7)}-01`);
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [exportType, setExportType] = useState("expenses");
  const [exportFormat, setExportFormat] = useState<"xlsx" | "csv">("xlsx");
  const [report, setReport] = useState<{
    currency: string;
    grossIncome: number;
    discountsTotal: number;
    refundsTotal: number;
    taxesCollectedSeparately: number;
    netRecordedIncome: number;
    recordedExpenses: number;
    operatingResult: number;
    cashReceivedSeparateMetric: number;
    disclaimer: string;
    incomeByDepartment: Array<{ department: string; amount: number }>;
    expensesByCategory: Array<{ category: string; amount: number }>;
  } | null>(null);
  const [jobs, setJobs] = useState<ExportJob[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [repData, jobsData] = await Promise.all([
        apiFetch<typeof report>(`/finance/reports/income-expenses?date_from=${dateFrom}&date_to=${dateTo}`),
        hasPermission("finance:exports:run") ? apiFetch<ExportJob[]>("/finance/exports") : Promise.resolve([]),
      ]);
      setReport(repData);
      setJobs(jobsData);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed loading financial report");
    }
  }, [dateFrom, dateTo, hasPermission]);

  useEffect(() => {
    load();
  }, [load, selectedProperty.uuid]);

  const generateExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const created = await apiFetch<ExportJob>("/finance/exports", {
        method: "POST",
        body: JSON.stringify({ exportType, exportFormat, dateFrom, dateTo }),
      });
      await downloadAuthorizedFile(created.downloadUrl, created.fileName, selectedProperty.uuid);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setBusy(false);
    }
  };

  const curr = report?.currency || selectedProperty.currencyCode || "USD";

  return (
    <div className="space-y-5">
      <FinanceNav subtitle="E4 Income vs Expenses report & Part 8 permission-controlled Excel (XLSX) and CSV accounting exports." />

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</div>}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Income & Expense Report */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">Income vs Expenses Statement</h2>
            <div className="flex gap-2 text-xs">
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="rounded-lg border px-2 py-1" />
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="rounded-lg border px-2 py-1" />
            </div>
          </div>
          {report && (
            <div className="space-y-2 text-xs">
              <div className="flex justify-between"><span>Gross Income</span><span className="font-semibold">{formatMoney(report.grossIncome, curr)}</span></div>
              <div className="flex justify-between text-slate-500"><span>Discounts</span><span>-{formatMoney(report.discountsTotal, curr)}</span></div>
              <div className="flex justify-between text-slate-500"><span>Refunds</span><span>-{formatMoney(report.refundsTotal, curr)}</span></div>
              <div className="flex justify-between border-t pt-2 font-bold"><span>Net Recorded Income</span><span>{formatMoney(report.netRecordedIncome, curr)}</span></div>
              <div className="flex justify-between text-amber-800 font-bold"><span>Approved Operating Expenses</span><span>-{formatMoney(report.recordedExpenses, curr)}</span></div>
              <div className={`flex justify-between border-t pt-2 text-sm font-bold ${report.operatingResult >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                <span>Operating Result</span><span>{formatMoney(report.operatingResult, curr)}</span>
              </div>
              <div className="mt-3 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-600">
                <p><strong>Taxes Collected (Excluded from Income):</strong> {formatMoney(report.taxesCollectedSeparately, curr)}</p>
                <p><strong>Cash Received (Settlement Date Basis):</strong> {formatMoney(report.cashReceivedSeparateMetric, curr)}</p>
                <p className="mt-1 italic">{report.disclaimer}</p>
              </div>
            </div>
          )}
        </div>

        {/* Excel & CSV Export Generator */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-bold text-slate-900">Export Data (Excel .xlsx &amp; CSV)</h2>
          <form onSubmit={generateExport} className="space-y-3 text-xs">
            <div>
              <label className="font-semibold text-slate-600">Dataset</label>
              <select value={exportType} onChange={(e) => setExportType(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm">
                {EXPORT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-600">Format</label>
                <select value={exportFormat} onChange={(e) => setExportFormat(e.target.value as "xlsx" | "csv")} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm">
                  <option value="xlsx">Excel Workbook (.xlsx)</option>
                  <option value="csv">UTF-8 CSV (.csv)</option>
                </select>
              </div>
              <div className="flex items-end">
                <button type="submit" disabled={busy || !hasPermission("finance:exports:run")} className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
                  {busy ? "Generating..." : "Generate & Download"}
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Excel files include formatted summary &amp; category sheets with numeric spreadsheet cells; CSV exports sanitize formula prefixes cleanly.
            </p>
          </form>
        </div>
      </div>

      {/* Export History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-slate-900">Export History ({jobs.length})</h2>
        {jobs.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">No exports generated yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b text-slate-500">
                <tr><th className="py-2">Job</th><th className="py-2">Type</th><th className="py-2">Format</th><th className="py-2">Rows</th><th className="py-2">Requested By</th><th className="py-2 text-right">Download</th></tr>
              </thead>
              <tbody className="divide-y">
                {jobs.map((j) => (
                  <tr key={j.id}>
                    <td className="py-2 font-mono font-semibold">{j.exportCode}</td>
                    <td className="py-2">{j.exportType}</td>
                    <td className="py-2 uppercase font-bold">{j.exportFormat}</td>
                    <td className="py-2">{j.rowCount}</td>
                    <td className="py-2">{j.requestedBy}</td>
                    <td className="py-2 text-right">
                      <button
                        onClick={() => downloadAuthorizedFile(j.downloadUrl, j.fileName, selectedProperty.uuid)}
                        className="rounded-lg border px-2.5 py-1 font-semibold text-emerald-700 hover:bg-emerald-50"
                      >
                        Download {j.exportFormat.toUpperCase()}
                      </button>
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
