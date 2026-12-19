"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { FinanceNav, downloadAuthorizedFile, formatMoney } from "@/components/FinanceNav";
import { Modal } from "@/components/Modal";
import { apiFetch } from "@/lib/api";

interface ExpenseCategory {
  id: string;
  code: string;
  name: string;
  department: string;
  description: string;
  isActive: boolean;
}

interface Attachment {
  id: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  url: string;
}

interface ExpenseRecord {
  id: string;
  code: string;
  title: string;
  description: string;
  category: string;
  department: string;
  expenseDate: string;
  billMonth: string;
  dueDate: string | null;
  amount: number;
  paidAmount: number;
  balanceDue: number;
  currency: string;
  vendor: string;
  supplierId: string | null;
  supplierInvoiceNo: string;
  paymentMethod: string;
  approvalStatus: string;
  paymentStatus: string;
  submittedBy: string;
  approvedBy: string;
  rejectionReason: string;
  clarificationNotes: string;
  attachments: Attachment[];
  approvalHistory: Array<{ id: string; previousStatus: string; newStatus: string; actorEmail: string; comment: string; createdAt: string }>;
  payments: Array<{ id: string; paymentCode: string; amount: number; paymentMethod: string; referenceNo: string; paidBy: string; paidAt: string }>;
}

interface ExpensesListResponse {
  currency: string;
  paymentMethods: string[];
  summary: {
    totalExpenses: number;
    pendingApprovalCount: number;
    pendingApprovalAmount: number;
    approvedUnpaidCount: number;
    approvedUnpaidAmount: number;
    paidAmount: number;
    currentMonthExpenses: number;
  };
  items: ExpenseRecord[];
}

interface BudgetRow {
  id: string;
  category: string;
  department: string;
  periodKey: string;
  currency: string;
  budgetAmount: number;
  approvedAmount: number;
  pendingAmount: number;
  paidAmount: number;
  remainingAmount: number;
  utilizationPct: number;
  exceeded: boolean;
}

interface BudgetsResponse {
  currency: string;
  periodKey: string;
  summary: { totalBudget: number; approvedSpent: number; pendingCommitment: number; remaining: number; utilizationPct: number };
  items: BudgetRow[];
  alerts: Array<{ id: string; thresholdPct: number; utilizationPct: number; message: string; acknowledged: boolean }>;
}

const DEPARTMENTS = ["Kitchen & F&B", "Housekeeping", "Front Desk", "Engineering & Maintenance", "Administration", "Sales & Marketing", "Operations", "General"];

export default function FinanceExpensesPage() {
  const { selectedProperty } = useAppContext();
  const { hasPermission } = useBackend();
  const [tab, setTab] = useState<"all" | "pending" | "approved_unpaid" | "paid" | "rejected" | "categories" | "budgets">("all");
  const [resp, setResp] = useState<ExpensesListResponse | null>(null);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [suppliers, setSuppliers] = useState<Array<{ id: string; name: string }>>([]);
  const [registers, setRegisters] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [budgets, setBudgets] = useState<BudgetsResponse | null>(null);
  const [periodKey, setPeriodKey] = useState(() => new Date().toISOString().slice(0, 7));

  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const [deptFilter, setDeptFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [detailExp, setDetailExp] = useState<ExpenseRecord | null>(null);
  const [payExp, setPayExp] = useState<ExpenseRecord | null>(null);
  const [decisionExp, setDecisionExp] = useState<{ exp: ExpenseRecord; mode: "approve" | "reject" | "clarify" } | null>(null);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [previewAtt, setPreviewAtt] = useState<Attachment | null>(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "Food Supplies",
    department: "Kitchen & F&B",
    expenseDate: new Date().toISOString().slice(0, 10),
    amount: "",
    supplierId: "",
    vendor: "",
    supplierInvoiceNo: "",
    paymentMethod: "Cash",
    submitImmediately: true,
    receiptDataUri: "",
    receiptFileName: "",
  });

  const [payForm, setPayForm] = useState({ amount: "", paymentMethod: "Bank Transfer", referenceNo: "", registerId: "", notes: "" });
  const [decisionText, setDecisionText] = useState("");
  const [budgetForm, setBudgetForm] = useState({ category: "Food Supplies", department: "", budgetAmount: "" });
  const [catForm, setCatForm] = useState({ name: "", department: "General", description: "" });
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set("q", q.trim());
      if (catFilter !== "All") qs.set("category", catFilter);
      if (deptFilter !== "All") qs.set("department", deptFilter);
      if (tab === "pending") qs.set("approval_status", "PENDING_APPROVAL");
      if (tab === "rejected") qs.set("approval_status", "REJECTED");
      if (tab === "approved_unpaid") {
        qs.set("approval_status", "APPROVED");
        qs.set("payment_status", "UNPAID");
      }
      if (tab === "paid") qs.set("payment_status", "PAID");

      const [expData, catsData] = await Promise.all([
        apiFetch<ExpensesListResponse>(`/finance/expenses?${qs.toString()}`),
        apiFetch<ExpenseCategory[]>("/finance/expense-categories"),
      ]);
      setResp(expData);
      setCategories(catsData);
      if (hasPermission("finance:procurement:manage")) {
        apiFetch<Array<{ id: string; name: string }>>("/finance/suppliers").then(setSuppliers).catch(() => {});
      }
      if (hasPermission("finance:cash:manage")) {
        apiFetch<Array<{ id: string; name: string; code: string }>>("/finance/cash-registers").then(setRegisters).catch(() => {});
      }
      if (hasPermission("finance:read")) {
        const budData = await apiFetch<BudgetsResponse>(`/finance/budgets/utilization?period_key=${encodeURIComponent(periodKey)}`);
        setBudgets(budData);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed loading finance expenses");
    } finally {
      setLoading(false);
    }
  }, [q, catFilter, deptFilter, tab, periodKey, hasPermission]);

  useEffect(() => {
    loadData();
  }, [loadData, selectedProperty.uuid]);

  const handleReceiptPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        receiptDataUri: String(reader.result || ""),
        receiptFileName: file.name,
      }));
    };
    reader.readAsDataURL(file);
  };

  const submitNewExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const created = await apiFetch<ExpenseRecord>("/finance/expenses", {
        method: "POST",
        idempotent: true,
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          category: form.category,
          department: form.department,
          expenseDate: form.expenseDate,
          amount: Number(form.amount),
          supplierId: form.supplierId || null,
          vendor: form.vendor,
          supplierInvoiceNo: form.supplierInvoiceNo,
          paymentMethod: form.paymentMethod,
          submitImmediately: form.submitImmediately,
        }),
      });
      if (form.receiptDataUri) {
        await apiFetch(`/finance/expenses/${created.id}/attachments`, {
          method: "POST",
          body: JSON.stringify({ fileName: form.receiptFileName || "receipt.jpg", dataUri: form.receiptDataUri }),
        });
      }
      setNotice(`Recorded ${created.code} (${created.approvalStatus}).`);
      setAddOpen(false);
      setForm({ ...form, title: "", description: "", amount: "", supplierInvoiceNo: "", receiptDataUri: "", receiptFileName: "" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save expense");
    } finally {
      setBusy(false);
    }
  };

  const uploadAdditionalReceipt = async (expenseId: string, file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await apiFetch(`/finance/expenses/${expenseId}/attachments`, {
          method: "POST",
          body: JSON.stringify({ fileName: file.name, dataUri: String(reader.result || "") }),
        });
        const refreshed = await apiFetch<ExpenseRecord>(`/finance/expenses/${expenseId}`);
        setDetailExp(refreshed);
        await loadData();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Receipt upload failed");
      }
    };
    reader.readAsDataURL(file);
  };

  const submitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionExp) return;
    setBusy(true);
    setError(null);
    try {
      const endpoint =
        decisionExp.mode === "approve"
          ? "approve"
          : decisionExp.mode === "reject"
            ? "reject"
            : "clarify";
      await apiFetch(`/finance/expenses/${decisionExp.exp.id}/${endpoint}`, {
        method: "POST",
        body: JSON.stringify({ comment: decisionText, reason: decisionText }),
      });
      setNotice(`Expense ${decisionExp.exp.code} ${decisionExp.mode}d.`);
      setDecisionExp(null);
      setDecisionText("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision failed");
    } finally {
      setBusy(false);
    }
  };

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payExp) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/finance/expenses/${payExp.id}/payments`, {
        method: "POST",
        idempotent: true,
        body: JSON.stringify({
          amount: Number(payForm.amount),
          paymentMethod: payForm.paymentMethod,
          referenceNo: payForm.referenceNo,
          registerId: payForm.registerId || null,
          notes: payForm.notes,
        }),
      });
      setNotice(`Payment recorded for ${payExp.code}.`);
      setPayExp(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment recording failed");
    } finally {
      setBusy(false);
    }
  };

  const createBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const [yy, mm] = periodKey.split("-").map(Number);
      await apiFetch("/finance/budgets", {
        method: "POST",
        body: JSON.stringify({
          category: budgetForm.category,
          department: budgetForm.department,
          budgetYear: yy,
          budgetMonth: mm,
          budgetAmount: Number(budgetForm.budgetAmount),
        }),
      });
      setBudgetOpen(false);
      setBudgetForm({ ...budgetForm, budgetAmount: "" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create budget");
    } finally {
      setBusy(false);
    }
  };

  const createCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch("/finance/expense-categories", { method: "POST", body: JSON.stringify(catForm) });
      setCatOpen(false);
      setCatForm({ name: "", department: "General", description: "" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add category");
    } finally {
      setBusy(false);
    }
  };

  const curr = resp?.currency || selectedProperty.currencyCode || "USD";

  return (
    <div className="space-y-5">
      <FinanceNav subtitle="E1 & E2 Daily expenses, receipt uploads (JPEG/PNG/WebP/PDF), manager approvals & monthly budgets." />

      {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900">{notice}</div>}
      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</div>}

      {/* KPI Cards */}
      {resp && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Total Valid Expenses</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{formatMoney(resp.summary.totalExpenses, curr)}</p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <p className="text-[11px] font-semibold uppercase text-amber-800">Pending Approval</p>
            <p className="mt-1 text-xl font-bold text-amber-950">{resp.summary.pendingApprovalCount} &bull; {formatMoney(resp.summary.pendingApprovalAmount, curr)}</p>
          </div>
          <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4">
            <p className="text-[11px] font-semibold uppercase text-blue-800">Approved &amp; Unpaid</p>
            <p className="mt-1 text-xl font-bold text-blue-950">{resp.summary.approvedUnpaidCount} &bull; {formatMoney(resp.summary.approvedUnpaidAmount, curr)}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <p className="text-[11px] font-semibold uppercase text-emerald-800">Paid Expenses</p>
            <p className="mt-1 text-xl font-bold text-emerald-950">{formatMoney(resp.summary.paidAmount, curr)}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Current Month</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{formatMoney(resp.summary.currentMonthExpenses, curr)}</p>
          </div>
        </div>
      )}

      {/* Sub-Tabs & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: "All Expenses" },
            { id: "pending", label: "Approval Queue" },
            { id: "approved_unpaid", label: "Approved Unpaid" },
            { id: "paid", label: "Paid" },
            { id: "rejected", label: "Rejected" },
            { id: "categories", label: "Categories" },
            { id: "budgets", label: "Monthly Budgets" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${tab === t.id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          {tab === "budgets" && hasPermission("finance:budgets:manage") && (
            <button onClick={() => setBudgetOpen(true)} className="rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white">
              + Set Monthly Budget
            </button>
          )}
          {tab === "categories" && hasPermission("finance:budgets:manage") && (
            <button onClick={() => setCatOpen(true)} className="rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white">
              + New Category
            </button>
          )}
          <button onClick={() => setAddOpen(true)} className="rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800">
            + Add Expense
          </button>
        </div>
      </div>

      {/* Filters for Expense List Tabs */}
      {!["categories", "budgets"].includes(tab) && (
        <div className="flex flex-wrap gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search code, title, vendor, or invoice ref..."
            className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          />
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
            <option value="All">All Categories</option>
            {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
          </select>
          <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
            <option value="All">All Departments</option>
            {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      )}

      {/* Categories Table */}
      {tab === "categories" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b text-slate-500">
                <tr><th className="py-2">Code</th><th className="py-2">Name</th><th className="py-2">Department</th><th className="py-2">Status</th></tr>
              </thead>
              <tbody className="divide-y">
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2 font-mono">{c.code}</td>
                    <td className="py-2 font-semibold">{c.name}</td>
                    <td className="py-2">{c.department}</td>
                    <td className="py-2">{c.isActive ? "Active" : "Inactive"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Budgets & Utilization Panel */}
      {tab === "budgets" && budgets && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <input type="month" value={periodKey} onChange={(e) => setPeriodKey(e.target.value)} className="rounded-xl border bg-white px-3 py-1.5 text-sm" />
            <span className="text-xs font-semibold text-slate-600">
              Approved Utilization: {budgets.summary.utilizationPct}% &bull; Remaining: {formatMoney(budgets.summary.remaining, curr)} &bull; Pending (separate): {formatMoney(budgets.summary.pendingCommitment, curr)}
            </span>
          </div>

          {budgets.alerts.length > 0 && (
            <div className="space-y-2">
              {budgets.alerts.map((al) => (
                <div key={al.id} className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-900">
                  <span><strong>{al.thresholdPct}% Alert:</strong> {al.message}</span>
                  {!al.acknowledged && hasPermission("finance:budgets:manage") && (
                    <button
                      onClick={async () => { await apiFetch(`/finance/budget-alerts/${al.id}/acknowledge`, { method: "POST" }); loadData(); }}
                      className="rounded-lg bg-white px-2.5 py-1 font-semibold text-rose-900 shadow-sm"
                    >
                      Acknowledge
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            {budgets.items.length === 0 ? (
              <p className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500 md:col-span-2">No monthly budgets configured for {periodKey}.</p>
            ) : (
              budgets.items.map((b) => (
                <div key={b.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{b.category}</h3>
                      <p className="text-xs text-slate-500">{b.department} &bull; {b.periodKey}</p>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${b.exceeded ? "bg-rose-100 text-rose-800" : b.utilizationPct >= 75 ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                      {b.utilizationPct}%
                    </span>
                  </div>
                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      style={{ width: `${Math.min(100, b.utilizationPct)}%` }}
                      className={`h-full ${b.exceeded ? "bg-rose-600" : b.utilizationPct >= 90 ? "bg-amber-600" : "bg-emerald-600"}`}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap justify-between text-xs text-slate-600">
                    <span>Approved: <strong>{formatMoney(b.approvedAmount, b.currency)}</strong></span>
                    <span>Pending: <strong>{formatMoney(b.pendingAmount, b.currency)}</strong></span>
                    <span>Budget: <strong>{formatMoney(b.budgetAmount, b.currency)}</strong></span>
                    <span>Rem: <strong>{formatMoney(b.remainingAmount, b.currency)}</strong></span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Expense List */}
      {!["categories", "budgets"].includes(tab) && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">Loading expenses...</p>
          ) : !resp || resp.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No matching expenses found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5">Ref</th>
                    <th className="py-2.5">Title &amp; Supplier</th>
                    <th className="py-2.5">Category / Dept</th>
                    <th className="py-2.5">Date</th>
                    <th className="py-2.5">Approval</th>
                    <th className="py-2.5">Payment</th>
                    <th className="py-2.5 text-right">Amount</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {resp.items.map((exp) => (
                    <tr key={exp.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 font-mono font-semibold text-slate-900">{exp.code}</td>
                      <td className="py-2.5">
                        <p className="font-semibold text-slate-900">{exp.title}</p>
                        <p className="text-[11px] text-slate-500">{exp.vendor || "Direct"} {exp.supplierInvoiceNo ? `• Inv #${exp.supplierInvoiceNo}` : ""} • By {exp.submittedBy}</p>
                      </td>
                      <td className="py-2.5">
                        <p className="font-medium text-slate-800">{exp.category}</p>
                        <p className="text-[11px] text-slate-500">{exp.department}</p>
                      </td>
                      <td className="py-2.5 text-slate-600">{exp.expenseDate}</td>
                      <td className="py-2.5">
                        <span className={`rounded-full px-2 py-0.5 font-semibold ${exp.approvalStatus === "APPROVED" ? "bg-emerald-100 text-emerald-800" : exp.approvalStatus === "REJECTED" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`}>
                          {exp.approvalStatus}
                        </span>
                      </td>
                      <td className="py-2.5">
                        <span className={`rounded-full px-2 py-0.5 font-semibold ${exp.paymentStatus === "PAID" ? "bg-emerald-100 text-emerald-800" : exp.paymentStatus === "PARTIALLY_PAID" ? "bg-blue-100 text-blue-800" : "bg-slate-100 text-slate-700"}`}>
                          {exp.paymentStatus}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-bold text-slate-900">{formatMoney(exp.amount, exp.currency)}</td>
                      <td className="py-2.5 text-right">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => setDetailExp(exp)} className="rounded-lg border px-2 py-1 font-semibold text-slate-700 hover:bg-slate-100">
                            Details ({exp.attachments.length})
                          </button>
                          {exp.approvalStatus === "DRAFT" && (
                            <button
                              onClick={async () => { await apiFetch(`/finance/expenses/${exp.id}/submit`, { method: "POST" }); loadData(); }}
                              className="rounded-lg bg-slate-900 px-2 py-1 font-semibold text-white"
                            >
                              Submit
                            </button>
                          )}
                          {(exp.approvalStatus === "PENDING_APPROVAL" || exp.approvalStatus === "CLARIFICATION_REQUESTED") && hasPermission("finance:expenses:approve") && (
                            <>
                              <button onClick={() => setDecisionExp({ exp, mode: "approve" })} className="rounded-lg bg-emerald-700 px-2 py-1 font-semibold text-white">Approve</button>
                              <button onClick={() => setDecisionExp({ exp, mode: "reject" })} className="rounded-lg bg-rose-700 px-2 py-1 font-semibold text-white">Reject</button>
                            </>
                          )}
                          {exp.approvalStatus === "APPROVED" && exp.paymentStatus !== "PAID" && hasPermission("finance:expenses:pay") && (
                            <button
                              onClick={() => {
                                setPayExp(exp);
                                setPayForm({ amount: String(exp.balanceDue), paymentMethod: exp.paymentMethod || "Bank Transfer", referenceNo: "", registerId: "", notes: "" });
                              }}
                              className="rounded-lg bg-blue-700 px-2 py-1 font-semibold text-white"
                            >
                              Pay
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Add Expense Modal */}
      {addOpen && (
        <Modal open={addOpen} title="Record Daily Expense" onClose={() => setAddOpen(false)}>
          <form onSubmit={submitNewExpense} className="space-y-3">
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Expense Title (e.g., Fresh Vegetable Market Run)" className="w-full rounded-xl border px-3 py-2 text-sm" />
            <div className="grid gap-3 sm:grid-cols-2">
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl border px-3 py-2 text-sm">
                {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
              <select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="rounded-xl border px-3 py-2 text-sm">
                {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <input required type="number" step="0.01" min="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder={`Amount (${curr})`} className="rounded-xl border px-3 py-2 text-sm" />
              <input type="date" value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
              <select value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })} className="rounded-xl border px-3 py-2 text-sm">
                <option value="">-- Optional Supplier --</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <input value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} placeholder="Or Vendor Name" className="rounded-xl border px-3 py-2 text-sm" />
              <input value={form.supplierInvoiceNo} onChange={(e) => setForm({ ...form, supplierInvoiceNo: e.target.value })} placeholder="Supplier Invoice #" className="rounded-xl border px-3 py-2 text-sm" />
              <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} className="rounded-xl border px-3 py-2 text-sm">
                {(resp?.paymentMethods || ["Cash", "Bank Transfer", "Card", "Company Account", "Petty Cash", "Other"]).map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Details / items purchased..." rows={2} className="w-full rounded-xl border px-3 py-2 text-sm" />
            <div>
              <label className="block text-xs font-semibold text-slate-600">Attach Receipt (JPEG, PNG, WebP, or PDF)</label>
              <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={handleReceiptPick} className="mt-1 text-xs" />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input type="checkbox" checked={form.submitImmediately} onChange={(e) => setForm({ ...form, submitImmediately: e.target.checked })} />
              Submit immediately for manager approval (unchecked saves as Draft)
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAddOpen(false)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white">{busy ? "Saving..." : "Save Expense"}</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Expense Detail + Attachments + History */}
      {detailExp && (
        <Modal open={Boolean(detailExp)} title={`${detailExp.code} — ${detailExp.title}`} onClose={() => setDetailExp(null)}>
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3">
              <div><strong>Amount:</strong> {formatMoney(detailExp.amount, detailExp.currency)}</div>
              <div><strong>Balance Due:</strong> {formatMoney(detailExp.balanceDue, detailExp.currency)}</div>
              <div><strong>Approval:</strong> {detailExp.approvalStatus}</div>
              <div><strong>Payment:</strong> {detailExp.paymentStatus}</div>
              <div><strong>Category:</strong> {detailExp.category}</div>
              <div><strong>Department:</strong> {detailExp.department}</div>
              <div><strong>Submitted By:</strong> {detailExp.submittedBy}</div>
              <div><strong>Approved By:</strong> {detailExp.approvedBy || "Pending"}</div>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <strong>Private Receipt Attachments ({detailExp.attachments.length})</strong>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadAdditionalReceipt(detailExp.id, f); }}
                  className="text-[11px]"
                />
              </div>
              {detailExp.attachments.length === 0 ? (
                <p className="text-slate-500">No attachments uploaded.</p>
              ) : (
                <div className="space-y-1.5">
                  {detailExp.attachments.map((att) => (
                    <div key={att.id} className="flex items-center justify-between rounded-lg border px-3 py-1.5">
                      <span>{att.fileName} ({Math.round(att.fileSizeBytes / 1024)} KB)</span>
                      <div className="flex gap-2">
                        {att.mimeType.startsWith("image/") && (
                          <button onClick={() => setPreviewAtt(att)} className="font-semibold text-emerald-700 hover:underline">Preview</button>
                        )}
                        <button onClick={() => downloadAuthorizedFile(att.url, att.fileName, selectedProperty.uuid)} className="font-semibold text-blue-700 hover:underline">Download</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <strong>Approval History</strong>
              <ul className="mt-1 space-y-1 text-slate-600">
                {detailExp.approvalHistory.map((h) => (
                  <li key={h.id}>{h.createdAt?.slice(0, 16)} &bull; {h.actorEmail}: {h.previousStatus || "NEW"} &rarr; <strong>{h.newStatus}</strong> {h.comment ? `(${h.comment})` : ""}</li>
                ))}
              </ul>
            </div>
          </div>
        </Modal>
      )}

      {previewAtt && (
        <Modal open={Boolean(previewAtt)} title={previewAtt.fileName} onClose={() => setPreviewAtt(null)}>
          <img src={previewAtt.url} alt={previewAtt.fileName} className="max-h-[70vh] w-full rounded-xl object-contain" />
        </Modal>
      )}

      {/* Decision Modal */}
      {decisionExp && (
        <Modal open={Boolean(decisionExp)} title={`${decisionExp.mode.toUpperCase()} — ${decisionExp.exp.code}`} onClose={() => setDecisionExp(null)}>
          <form onSubmit={submitDecision} className="space-y-3">
            <p className="text-xs text-slate-600">
              {decisionExp.exp.title} &bull; <strong>{formatMoney(decisionExp.exp.amount, decisionExp.exp.currency)}</strong> (Submitted by {decisionExp.exp.submittedBy})
            </p>
            <textarea
              required={decisionExp.mode !== "approve"}
              value={decisionText}
              onChange={(e) => setDecisionText(e.target.value)}
              placeholder={decisionExp.mode === "approve" ? "Optional approval comment..." : "Mandatory reason / clarification note..."}
              rows={3}
              className="w-full rounded-xl border px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDecisionExp(null)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white">Confirm</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Separate Payment Settlement Modal */}
      {payExp && (
        <Modal open={Boolean(payExp)} title={`Settle Expense ${payExp.code}`} onClose={() => setPayExp(null)}>
          <form onSubmit={submitPayment} className="space-y-3">
            <input required type="number" step="0.01" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} placeholder="Payment Amount" className="w-full rounded-xl border px-3 py-2 text-sm" />
            <select value={payForm.paymentMethod} onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-sm">
              {(resp?.paymentMethods || ["Bank Transfer", "Cash", "Card", "Company Account", "Petty Cash", "Other"]).map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            {(payForm.paymentMethod === "Cash" || payForm.paymentMethod === "Petty Cash") && registers.length > 0 && (
              <select value={payForm.registerId} onChange={(e) => setPayForm({ ...payForm, registerId: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-sm">
                <option value="">-- Optional Cash Register (records shift cash-out) --</option>
                {registers.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.code})</option>)}
              </select>
            )}
            <input value={payForm.referenceNo} onChange={(e) => setPayForm({ ...payForm, referenceNo: e.target.value })} placeholder="Bank Transfer / Cheque / Voucher Reference" className="w-full rounded-xl border px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayExp(null)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Record Payment</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Set Monthly Budget Modal */}
      {budgetOpen && (
        <Modal open={budgetOpen} title={`Monthly Budget (${periodKey})`} onClose={() => setBudgetOpen(false)}>
          <form onSubmit={createBudget} className="space-y-3">
            <select value={budgetForm.category} onChange={(e) => setBudgetForm({ ...budgetForm, category: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-sm">
              {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
            <select value={budgetForm.department} onChange={(e) => setBudgetForm({ ...budgetForm, department: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-sm">
              <option value="">All Departments (Category-wide)</option>
              {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <input required type="number" step="0.01" min="0" value={budgetForm.budgetAmount} onChange={(e) => setBudgetForm({ ...budgetForm, budgetAmount: e.target.value })} placeholder={`Monthly Budget (${curr})`} className="w-full rounded-xl border px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setBudgetOpen(false)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white">Save Budget</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Create Expense Category Modal */}
      {catOpen && (
        <Modal open={catOpen} title="Add Expense Category" onClose={() => setCatOpen(false)}>
          <form onSubmit={createCategory} className="space-y-3">
            <input required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} placeholder="Category Name" className="w-full rounded-xl border px-3 py-2 text-sm" />
            <select value={catForm.department} onChange={(e) => setCatForm({ ...catForm, department: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-sm">
              {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <input value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} placeholder="Description" className="w-full rounded-xl border px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCatOpen(false)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white">Create</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
