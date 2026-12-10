"use client";

import React, { useState } from "react";
import { Modal } from "@/components/Modal";
import { apiFetch } from "@/lib/api";

export function FolioCorrectionsPanel({ onChanged }: { onChanged?: () => void }) {
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenCode, setReopenCode] = useState("");
  const [reopenReason, setReopenReason] = useState("");

  const [xferOpen, setXferOpen] = useState(false);
  const [srcCode, setSrcCode] = useState("");
  const [itemId, setItemId] = useState("");
  const [dstCode, setDstCode] = useState("");
  const [xferReason, setXferReason] = useState("");

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 3500);
  };

  async function submitReopen(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await apiFetch(`/folios/${encodeURIComponent(reopenCode.trim())}/reopen`, {
        method: "POST",
        body: JSON.stringify({ reason: reopenReason }),
      });
      setReopenOpen(false);
      setReopenCode("");
      setReopenReason("");
      notify(`Folio ${reopenCode.trim()} reopened (logged to Audit Trail).`);
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reopen folio (Manager/Owner role required).");
    }
  }

  async function submitTransfer(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await apiFetch(`/folios/${encodeURIComponent(srcCode.trim())}/transfer-charge`, {
        method: "POST",
        body: JSON.stringify({
          itemId: itemId.trim(),
          targetFolioCode: dstCode.trim(),
          reason: xferReason,
        }),
      });
      setXferOpen(false);
      setSrcCode("");
      setItemId("");
      setDstCode("");
      setXferReason("");
      notify("Charge transferred & both folio balances recalculated (audited).");
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not transfer charge.");
    }
  }

  return (
    <section className="mt-6 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Audited Post-Checkout Folio Corrections</h2>
          <p className="text-xs text-slate-500">
            Manager/Owner/Accountant controls: reopen closed folios or transfer charges to a Group Master Folio with immutable audit logs.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setReopenOpen(true)} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900">
            Reopen Closed Folio
          </button>
          <button type="button" onClick={() => setXferOpen(true)} className="rounded-lg bg-[#0D3B2E] text-white px-3 py-1.5 text-xs font-semibold">
            Transfer Charge Between Folios
          </button>
        </div>
      </div>

      {toast && <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-2 text-xs text-[#065F46]">{toast}</div>}
      {error && <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs text-[#B91C1C]">{error}</div>}

      <Modal open={reopenOpen} onClose={() => setReopenOpen(false)} title="Reopen Closed Folio (Audited)">
        <form onSubmit={submitReopen} className="space-y-3">
          <input type="text" required value={reopenCode} onChange={(e) => setReopenCode(e.target.value)} placeholder="Folio Code (e.g. FOL-1042)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
          <input type="text" required minLength={4} value={reopenReason} onChange={(e) => setReopenReason(e.target.value)} placeholder="Mandatory audit reason (e.g. Late minibar adjustment)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-sm font-semibold">Reopen Folio</button>
        </form>
      </Modal>

      <Modal open={xferOpen} onClose={() => setXferOpen(false)} title="Transfer Charge to Another Folio (Audited)">
        <form onSubmit={submitTransfer} className="space-y-3">
          <input type="text" required value={srcCode} onChange={(e) => setSrcCode(e.target.value)} placeholder="Source Folio Code (e.g. FOL-1042)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
          <input type="text" required value={itemId} onChange={(e) => setItemId(e.target.value)} placeholder="Charge Item UUID" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
          <input type="text" required value={dstCode} onChange={(e) => setDstCode(e.target.value)} placeholder="Target Folio Code (e.g. FOL-1040)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
          <input type="text" required minLength={4} value={xferReason} onChange={(e) => setXferReason(e.target.value)} placeholder="Mandatory reason (e.g. Group Master pays dinner)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0D3B2E] text-white text-sm font-semibold">Transfer Charge</button>
        </form>
      </Modal>
    </section>
  );
}
