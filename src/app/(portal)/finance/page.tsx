"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { FinanceNav, formatMoney } from "@/components/FinanceNav";
import { Modal } from "@/components/Modal";
import { apiFetch } from "@/lib/api";

interface FinanceOverviewData {
  currency: string;
  period: { from: string; to: string; month: string };
  today: { income: number; expenses: number; operatingResult: number };
  monthly: {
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
  };
  budgetSummary: { totalBudget: number; approvedSpent: number; utilizationPct: number };
  pendingApprovals: { count: number; amount: number };
  unpaidApprovedExpenses: { count: number; amount: number };
  cashReconciliationWarnings: Array<{ shiftCode: string; variance: number; state: string }>;
  timeSeries: Array<{ date: string; income: number; expenses: number }>;
  recentTransactions: Array<{
    code: string;
    title: string;
    category: string;
    amount: number;
    currency: string;
    date: string;
    approvalStatus: string;
    paymentStatus: string;
  }>;
}

interface FinanceSettings {
  allowSelfExpenseApproval: boolean;
  selfApprovalMaxAmount: number;
  smallExpenseThreshold: number;
  highValueThreshold: number;
  budgetWarnThresholds: number[];
  allowPoOverDelivery: boolean;
}

export default function FinanceOverviewPage() {
  const { selectedProperty } = useAppContext();
  const { hasPermission } = useBackend();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [data, setData] = useState<FinanceOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<FinanceSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<FinanceOverviewData>(`/finance/overview?month=${encodeURIComponent(month)}`);
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load financial overview");
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load, selectedProperty.uuid]);

  const openSettings = async () => {
    try {
      const s = await apiFetch<FinanceSettings>("/finance/settings");
      setSettings(s);
      setSettingsOpen(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load governance settings");
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    try {
      const updated = await apiFetch<FinanceSettings>("/finance/settings", {
        method: "PATCH",
        body: JSON.stringify(settings),
      });
      setSettings(updated);
      setSettingsOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed saving settings");
    } finally {
      setSavingSettings(false);
    }
  };

  const curr = data?.currency || selectedProperty.currencyCode || "USD";
  const maxBar = Math.max(
    1,
    ...(data?.timeSeries.map((d) => Math.max(d.income, d.expenses)) || [1])
  );

  return (
    <div className="space-y-5">
      <FinanceNav subtitle="Operational income, approved expenses, budget utilization, cash shift variances & quick actions." />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-600" htmlFor="fin-month">
            Period Month:
          </label>
          <input
            id="fin-month"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-800"
          />
          <button
            onClick={load}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/finance/expenses"
            className="rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            + Add Expense
          </Link>
          <Link
            href="/finance/procurement"
            className="rounded-xl border border-emerald-700 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
          >
            + New PO / Receive
          </Link>
          {hasPermission("finance:settings:manage") && (
            <button
              onClick={openSettings}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Governance Policies
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : (
        data && (
          <>
            {/* Primary Today & Monthly KPIs */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Today&apos;s Result</p>
                <p className={`mt-1 text-2xl font-bold ${data.today.operatingResult >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                  {formatMoney(data.today.operatingResult, curr)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Income {formatMoney(data.today.income, curr)} &bull; Exp {formatMoney(data.today.expenses, curr)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Period Net Income</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {formatMoney(data.monthly.netRecordedIncome, curr)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Taxes (sep): {formatMoney(data.monthly.taxesCollectedSeparately, curr)} &bull; Cash rec&apos;d: {formatMoney(data.monthly.cashReceivedSeparateMetric, curr)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Period Approved Expenses</p>
                <p className="mt-1 text-2xl font-bold text-amber-700">
                  {formatMoney(data.monthly.recordedExpenses, curr)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Budget used: {data.budgetSummary.utilizationPct}% of {formatMoney(data.budgetSummary.totalBudget, curr)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Operating Result</p>
                <p className={`mt-1 text-2xl font-bold ${data.monthly.operatingResult >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                  {formatMoney(data.monthly.operatingResult, curr)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {data.pendingApprovals.count} pending ({formatMoney(data.pendingApprovals.amount, curr)}) &bull; {data.unpaidApprovedExpenses.count} unpaid
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-600">
              {data.monthly.disclaimer}
            </div>

            {/* Alerts & Action Queue */}
            {(data.pendingApprovals.count > 0 || data.unpaidApprovedExpenses.count > 0 || data.cashReconciliationWarnings.length > 0) && (
              <div className="grid gap-3 md:grid-cols-3">
                <Link href="/finance/expenses" className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 hover:bg-amber-50">
                  <p className="text-xs font-bold uppercase text-amber-900">Pending Approvals</p>
                  <p className="mt-1 text-lg font-bold text-amber-950">{data.pendingApprovals.count} requests &bull; {formatMoney(data.pendingApprovals.amount, curr)}</p>
                </Link>
                <Link href="/finance/expenses" className="rounded-2xl border border-blue-200 bg-blue-50/80 p-4 hover:bg-blue-50">
                  <p className="text-xs font-bold uppercase text-blue-900">Approved &amp; Unpaid</p>
                  <p className="mt-1 text-lg font-bold text-blue-950">{data.unpaidApprovedExpenses.count} bills &bull; {formatMoney(data.unpaidApprovedExpenses.amount, curr)}</p>
                </Link>
                <Link href="/finance/cash" className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 hover:bg-rose-50">
                  <p className="text-xs font-bold uppercase text-rose-900">Cash Shift Variances</p>
                  <p className="mt-1 text-lg font-bold text-rose-950">{data.cashReconciliationWarnings.length} closed shifts need review</p>
                </Link>
              </div>
            )}

            {/* Chart & Breakdowns */}
            <div className="grid gap-5 lg:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">Income vs Expenses Over Time</h2>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" /> Income</span>
                    <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Expenses</span>
                  </div>
                </div>
                {data.timeSeries.length === 0 ? (
                  <p className="py-12 text-center text-sm text-slate-500">No recorded income or approved expenses for this period.</p>
                ) : (
                  <div className="flex h-48 items-end gap-1.5 overflow-x-auto pb-2">
                    {data.timeSeries.map((pt) => {
                      const incH = Math.max(4, Math.round((pt.income / maxBar) * 140));
                      const expH = Math.max(4, Math.round((pt.expenses / maxBar) * 140));
                      return (
                        <div key={pt.date} className="flex min-w-[26px] flex-1 flex-col items-center gap-1" title={`${pt.date}: In ${pt.income} / Out ${pt.expenses}`}>
                          <div className="flex items-end gap-0.5">
                            <div style={{ height: incH }} className="w-2.5 rounded-t bg-emerald-600" />
                            <div style={{ height: expH }} className="w-2.5 rounded-t bg-amber-500" />
                          </div>
                          <span className="text-[10px] text-slate-400">{pt.date.slice(8)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900">Income by Department</h2>
                {data.monthly.incomeByDepartment.length === 0 ? (
                  <p className="text-xs text-slate-500">No income recorded in this range.</p>
                ) : (
                  <div className="space-y-2">
                    {data.monthly.incomeByDepartment.map((d) => (
                      <div key={d.department} className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{d.department}</span>
                        <span className="font-bold text-slate-900">{formatMoney(d.amount, curr)}</span>
                      </div>
                    ))}
                  </div>
                )}
                <hr className="border-slate-100" />
                <h2 className="text-sm font-bold text-slate-900">Top Expense Categories</h2>
                {data.monthly.expensesByCategory.length === 0 ? (
                  <p className="text-xs text-slate-500">No approved expenses in this range.</p>
                ) : (
                  <div className="space-y-2">
                    {data.monthly.expensesByCategory.slice(0, 6).map((c) => (
                      <div key={c.category} className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{c.category}</span>
                        <span className="font-bold text-amber-800">{formatMoney(c.amount, curr)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Recent Financial Transactions */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Recent Expense Activity</h2>
                <Link href="/finance/expenses" className="text-xs font-semibold text-emerald-700 hover:underline">
                  View All Expenses &rarr;
                </Link>
              </div>
              {data.recentTransactions.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No expense entries yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2">Ref</th>
                        <th className="py-2">Title</th>
                        <th className="py-2">Category</th>
                        <th className="py-2">Date</th>
                        <th className="py-2">Approval</th>
                        <th className="py-2">Payment</th>
                        <th className="py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.recentTransactions.map((tx) => (
                        <tr key={tx.code}>
                          <td className="py-2 font-mono font-semibold text-slate-800">{tx.code}</td>
                          <td className="py-2 text-slate-700">{tx.title}</td>
                          <td className="py-2 text-slate-600">{tx.category}</td>
                          <td className="py-2 text-slate-500">{tx.date}</td>
                          <td className="py-2"><span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">{tx.approvalStatus}</span></td>
                          <td className="py-2"><span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">{tx.paymentStatus}</span></td>
                          <td className="py-2 text-right font-bold text-slate-900">{formatMoney(tx.amount, tx.currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )
      )}

      {settingsOpen && settings && (
        <Modal open={settingsOpen} title="Finance Governance & Approval Policy" onClose={() => setSettingsOpen(false)}>
          <form onSubmit={saveSettings} className="space-y-4">
            <label className="flex items-center gap-2 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={settings.allowSelfExpenseApproval}
                onChange={(e) => setSettings({ ...settings, allowSelfExpenseApproval: e.target.checked })}
              />
              Allow managers to approve their own submitted expenses (recorded as policy exception)
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-600">Self-Approval Cap ({curr})</label>
                <input
                  type="number"
                  step="0.01"
                  value={settings.selfApprovalMaxAmount}
                  onChange={(e) => setSettings({ ...settings, selfApprovalMaxAmount: Number(e.target.value) })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">High-Value Threshold ({curr})</label>
                <input
                  type="number"
                  step="0.01"
                  value={settings.highValueThreshold}
                  onChange={(e) => setSettings({ ...settings, highValueThreshold: Number(e.target.value) })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={settings.allowPoOverDelivery}
                onChange={(e) => setSettings({ ...settings, allowPoOverDelivery: e.target.checked })}
              />
              Permit Goods Received (GRN) quantities above Purchase Order quantity
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSettingsOpen(false)} className="rounded-xl border px-4 py-2 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={savingSettings} className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white">
                {savingSettings ? "Saving..." : "Save Policy"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
