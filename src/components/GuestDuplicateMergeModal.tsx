"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Modal } from "@/components/Modal";
import { apiFetch } from "@/lib/api";

interface DupGuest {
  id: string;
  name: string;
  email: string;
  phone: string;
  stays: number;
  lifetimeSpend: number;
}

interface DuplicatePair {
  reason: string;
  primary: DupGuest;
  duplicate: DupGuest;
}

export function GuestDuplicateMergeModal({
  open,
  onClose,
  currency,
  onMerged,
}: {
  open: boolean;
  onClose: () => void;
  currency: string;
  onMerged: (msg: string) => void;
}) {
  const [pairs, setPairs] = useState<DuplicatePair[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDuplicates = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ pairs: DuplicatePair[] }>("/guests/duplicates");
      setPairs(res.pairs || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not scan duplicates");
    } finally {
      setLoading(false);
    }
  }, [open]);

  useEffect(() => {
    void loadDuplicates();
  }, [loadDuplicates]);

  const handleMerge = async (pair: DuplicatePair, reverse = false) => {
    const primary = reverse ? pair.duplicate : pair.primary;
    const duplicate = reverse ? pair.primary : pair.duplicate;
    setBusyKey(`${primary.id}:${duplicate.id}`);
    setError(null);
    try {
      await apiFetch("/guests/merge", {
        method: "POST",
        body: JSON.stringify({
          primaryGuestCode: primary.id,
          duplicateGuestCode: duplicate.id,
        }),
      });
      await loadDuplicates();
      onMerged(`Merged ${duplicate.name} (${duplicate.id}) into ${primary.name} (${primary.id}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Merge failed");
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Duplicate Guest Profiles & Smart Merge"
      subtitle="Matches sharing phone numbers, non-placeholder emails, or exact full names"
    >
      <div className="space-y-3">
        {error && (
          <div className="rounded border border-light-error/40 bg-light-error-container/60 px-3 py-2 text-xs text-light-on-error-container">
            {error}
          </div>
        )}
        {loading ? (
          <p className="text-sm text-light-on-surface-variant py-4">Scanning guest directory...</p>
        ) : pairs.length === 0 ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            No duplicate guest profiles detected. Your CRM directory is clean.
          </div>
        ) : (
          <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
            {pairs.map((p) => {
              const key = `${p.primary.id}:${p.duplicate.id}`;
              return (
                <div key={key} className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 space-y-2.5">
                  <div className="text-[11px] font-label text-amber-900 bg-amber-100 inline-block px-2 py-0.5 rounded-full">
                    Match: {p.reason}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-2.5">
                      <div className="font-mono text-[10px] text-light-primary">{p.primary.id}</div>
                      <div className="font-semibold text-light-on-surface">{p.primary.name}</div>
                      <div className="text-light-on-surface-variant truncate">{p.primary.email}</div>
                      <div className="text-light-on-surface-variant">{p.primary.phone || "No phone"}</div>
                      <div className="mt-1 font-mono text-[11px]">
                        {p.primary.stays} stays · {currency} {p.primary.lifetimeSpend.toFixed(0)}
                      </div>
                    </div>
                    <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-2.5">
                      <div className="font-mono text-[10px] text-light-primary">{p.duplicate.id}</div>
                      <div className="font-semibold text-light-on-surface">{p.duplicate.name}</div>
                      <div className="text-light-on-surface-variant truncate">{p.duplicate.email}</div>
                      <div className="text-light-on-surface-variant">{p.duplicate.phone || "No phone"}</div>
                      <div className="mt-1 font-mono text-[11px]">
                        {p.duplicate.stays} stays · {currency} {p.duplicate.lifetimeSpend.toFixed(0)}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyKey === key}
                      onClick={() => void handleMerge(p, false)}
                      className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 text-xs font-label disabled:opacity-50"
                    >
                      Keep {p.primary.id} (Merge Both)
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === key}
                      onClick={() => void handleMerge(p, true)}
                      className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 text-xs font-label"
                    >
                      Keep {p.duplicate.id} Instead
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
