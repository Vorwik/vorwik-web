"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

interface CompanionGuest {
  id: string;
  fullName: string;
  idType: string;
  idNumber: string;
  nationality: string;
  relationship: string;
}

export function CompanionGuestsPanel({ reservationCode }: { reservationCode: string }) {
  const [companions, setCompanions] = useState<CompanionGuest[]>([]);
  const [openAdd, setOpenAdd] = useState(false);
  const [fullName, setFullName] = useState("");
  const [idType, setIdType] = useState("Passport");
  const [idNumber, setIdNumber] = useState("");
  const [nationality, setNationality] = useState("");
  const [relationship, setRelationship] = useState("Companion");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCompanions = useCallback(async () => {
    if (!reservationCode) return;
    try {
      const list = await apiFetch<CompanionGuest[]>(
        `/reservations/${encodeURIComponent(reservationCode)}/companions`
      );
      setCompanions(list || []);
    } catch {
      setCompanions([]);
    }
  }, [reservationCode]);

  useEffect(() => {
    void loadCompanions();
  }, [loadCompanions]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/reservations/${encodeURIComponent(reservationCode)}/companions`, {
        method: "POST",
        body: JSON.stringify({
          fullName: fullName.trim(),
          idType,
          idNumber: idNumber.trim(),
          nationality: nationality.trim(),
          relationship: relationship.trim() || "Companion",
        }),
      });
      setFullName("");
      setIdNumber("");
      setNationality("");
      setOpenAdd(false);
      await loadCompanions();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add companion");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/reservations/${encodeURIComponent(reservationCode)}/companions/${id}`, {
        method: "DELETE",
      });
      await loadCompanions();
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="font-label text-label-sm text-light-on-surface">
            Accompanying Guests ({companions.length})
          </div>
          <div className="text-[11px] text-light-on-surface-variant">
            Passport / NIC records for Police &amp; SLTDA Guest Register
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpenAdd((v) => !v)}
          className="rounded border border-light-primary text-light-primary px-2.5 py-1 text-[11px] font-label hover:bg-light-primary-container/20"
        >
          {openAdd ? "Close" : "+ Add Companion"}
        </button>
      </div>

      {error && <div className="text-xs text-light-error">{error}</div>}

      {companions.length > 0 && (
        <div className="divide-y divide-light-outline-variant bg-light-surface-container-lowest rounded border border-light-outline-variant">
          {companions.map((c) => (
            <div key={c.id} className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-semibold text-light-on-surface">
                  {c.fullName}{" "}
                  <span className="text-[11px] font-normal text-light-on-surface-variant">
                    ({c.relationship})
                  </span>
                </div>
                <div className="font-mono text-[11px] text-light-on-surface-variant">
                  {c.idType} {c.idNumber || "Pending ID"} {c.nationality ? `· ${c.nationality}` : ""}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(c.id)}
                className="text-[11px] text-light-error hover:underline"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      {openAdd && (
        <form onSubmit={handleAdd} className="space-y-2 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              required
              placeholder="Companion Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-xs"
            />
            <select
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-xs"
            >
              <option value="Spouse">Spouse / Partner</option>
              <option value="Child">Child</option>
              <option value="Companion">Travel Companion</option>
              <option value="Colleague">Colleague</option>
            </select>
            <select
              value={idType}
              onChange={(e) => setIdType(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-xs"
            >
              <option value="Passport">Passport</option>
              <option value="National ID">National ID</option>
              <option value="Driving License">Driving License</option>
            </select>
            <input
              placeholder="Passport / NIC Number"
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 font-mono text-xs"
            />
          </div>
          <div className="flex gap-2">
            <input
              placeholder="Nationality (e.g. Sri Lankan, German)"
              value={nationality}
              onChange={(e) => setNationality(e.target.value)}
              className="flex-1 rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 text-xs font-label disabled:opacity-50"
            >
              {busy ? "Saving..." : "Save Companion"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
