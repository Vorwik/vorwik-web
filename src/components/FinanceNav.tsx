"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { API_BASE_URL, getAccessToken } from "@/lib/api";

const TABS = [
  { href: "/finance", label: "Overview", perm: "finance:read" },
  { href: "/finance/expenses", label: "Expenses & Budgets", perm: "finance:expenses:submit" },
  { href: "/finance/cash", label: "Cash & Shifts", perm: "finance:cash:manage" },
  { href: "/finance/procurement", label: "Suppliers, PO & GRN", perm: "finance:procurement:manage" },
  { href: "/finance/inventory", label: "Stock & Stores", perm: "finance:procurement:manage" },
  { href: "/finance/reports", label: "Reports & Exports", perm: "finance:reports:read" },
];

export function FinanceNav({ subtitle }: { subtitle?: string }) {
  const path = usePathname();
  const { selectedProperty } = useAppContext();
  const { hasPermission } = useBackend();

  return (
    <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
            Finance &amp; Accounts
          </span>
          <span className="text-xs font-medium text-slate-500">
            {selectedProperty.name} &bull; {selectedProperty.currencyCode || "USD"}
          </span>
        </div>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {TABS.filter((t) => hasPermission(t.perm)).map((t) => {
          const active = path === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-emerald-700 text-white shadow-sm"
                  : "bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function formatMoney(amount: number | string | null | undefined, currency = "USD"): string {
  const n = Number(amount ?? 0);
  if (!Number.isFinite(n)) return `${currency} 0.00`;
  return `${currency} ${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export async function downloadAuthorizedFile(apiPath: string, fallbackName: string, propertyUuid?: string): Promise<void> {
  const headers: Record<string, string> = {};
  const tok = getAccessToken();
  if (tok) headers["Authorization"] = `Bearer ${tok}`;
  if (propertyUuid) headers["X-Property-ID"] = propertyUuid;
  const url = apiPath.startsWith("http")
    ? apiPath
    : apiPath.startsWith("/api/v1")
      ? `${API_BASE_URL.replace(/\/api\/v1$/, "")}${apiPath}`
      : `${API_BASE_URL}${apiPath}`;
  const res = await fetch(url, { headers, credentials: "include" });
  if (!res.ok) {
    throw new Error(`Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objUrl;
  a.download = fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objUrl);
}
