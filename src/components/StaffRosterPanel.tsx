"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";

interface StaffDirItem {
  name: string;
  department: string;
}

interface RosterShift {
  id: string;
  staffName: string;
  department: string;
  shiftDate: string;
  shiftSlot: "Morning" | "Evening" | "Night" | "Off";
  notes: string;
}

interface RosterResponse {
  propertyId: string;
  startDate: string;
  endDate: string;
  dates: string[];
  staffDirectory: StaffDirItem[];
  shifts: RosterShift[];
}

const SLOTS: Array<"Morning" | "Evening" | "Night" | "Off"> = ["Morning", "Evening", "Night", "Off"];

function slotStyle(slot: string) {
  switch (slot) {
    case "Morning":
      return "bg-emerald-50 border-emerald-300 text-emerald-900";
    case "Evening":
      return "bg-amber-50 border-amber-300 text-amber-900";
    case "Night":
      return "bg-indigo-50 border-indigo-300 text-indigo-900";
    default:
      return "bg-slate-100 border-slate-300 text-slate-600";
  }
}

export function StaffRosterPanel() {
  const { selectedProperty } = useAppContext();
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = useState<RosterResponse | null>(null);
  const [customStaff, setCustomStaff] = useState("");
  const [customDept, setCustomDept] = useState("Front Desk");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadRoster = useCallback(async () => {
    setError(null);
    try {
      const pq = selectedProperty.uuid ? `&property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
      const data = await apiFetch<RosterResponse>(
        `/staff/roster?start=${encodeURIComponent(startDate)}&days=7${pq}`
      );
      setRoster(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load weekly shift roster");
    }
  }, [startDate, selectedProperty.uuid]);

  useEffect(() => {
    void loadRoster();
  }, [loadRoster]);

  const shiftMap = useMemo(() => {
    const m = new Map<string, RosterShift>();
    for (const s of roster?.shifts || []) {
      m.set(`${s.staffName.toLowerCase()}:${s.shiftDate}`, s);
    }
    return m;
  }, [roster]);

  const staffRows = useMemo(() => {
    const seen = new Map<string, StaffDirItem>();
    for (const d of roster?.staffDirectory || []) {
      seen.set(d.name.toLowerCase(), d);
    }
    for (const s of roster?.shifts || []) {
      if (!seen.has(s.staffName.toLowerCase())) {
        seen.set(s.staffName.toLowerCase(), { name: s.staffName, department: s.department });
      }
    }
    return Array.from(seen.values());
  }, [roster]);

  const handleSetShift = async (
    staffName: string,
    department: string,
    shiftDate: string,
    shiftSlot: "Morning" | "Evening" | "Night" | "Off"
  ) => {
    setError(null);
    try {
      await apiFetch("/staff/roster", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || null,
          entries: [{ staffName, department, shiftDate, shiftSlot }],
        }),
      });
      await loadRoster();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update shift");
    }
  };

  const handleAddStaffWeek = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customStaff.trim() || !roster) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/staff/roster", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || null,
          entries: roster.dates.map((d) => ({
            staffName: customStaff.trim(),
            department: customDept,
            shiftDate: d,
            shiftSlot: "Morning",
          })),
        }),
      });
      setCustomStaff("");
      await loadRoster();
      setNotice("Added staff member to weekly shift roster.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save shifts");
    } finally {
      setBusy(false);
    }
  };

  const handleShareWhatsApp = () => {
    if (!roster) return;
    const lines = [
      `*${selectedProperty.name} — Weekly Shift Roster (${roster.startDate} to ${roster.endDate})*`,
      "",
    ];
    for (const st of staffRows) {
      const rowShifts = roster.dates
        .map((d) => {
          const hit = shiftMap.get(`${st.name.toLowerCase()}:${d}`);
          return `${d.slice(5)}: ${hit ? hit.shiftSlot : "Morning"}`;
        })
        .join(" | ");
      lines.push(`• *${st.name}* (${st.department}): ${rowShifts}`);
    }
    const url = `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const dt = new Date(`${startDate}T00:00:00Z`);
              dt.setUTCDate(dt.getUTCDate() - 7);
              setStartDate(dt.toISOString().slice(0, 10));
            }}
            className="rounded border border-light-outline-variant px-2.5 py-1.5 text-label-sm"
          >
            ← Prev Week
          </button>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded border border-light-outline-variant px-2.5 py-1.5 font-mono text-mono-sm"
          />
          <button
            type="button"
            onClick={() => {
              const dt = new Date(`${startDate}T00:00:00Z`);
              dt.setUTCDate(dt.getUTCDate() + 7);
              setStartDate(dt.toISOString().slice(0, 10));
            }}
            className="rounded border border-light-outline-variant px-2.5 py-1.5 text-label-sm"
          >
            Next Week →
          </button>
        </div>
        <button
          type="button"
          onClick={handleShareWhatsApp}
          className="rounded bg-[#066839] text-white px-4 py-2 font-label text-label-sm hover:opacity-90"
        >
          Share Weekly Roster on WhatsApp
        </button>
      </div>

      {notice && (
        <div className="rounded border border-success/40 bg-success-container/40 px-4 py-2 text-body-sm text-on-success-container">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded border border-light-error/40 bg-light-error-container/60 px-4 py-2 text-body-sm text-light-on-error-container">
          {error}
        </div>
      )}

      <form
        onSubmit={handleAddStaffWeek}
        className="flex flex-wrap items-center gap-2 rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3"
      >
        <input
          required
          placeholder="Add staff member to schedule (e.g. Nimal Perera)"
          value={customStaff}
          onChange={(e) => setCustomStaff(e.target.value)}
          className="flex-1 min-w-[200px] rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 text-body-sm"
        />
        <select
          value={customDept}
          onChange={(e) => setCustomDept(e.target.value)}
          className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 text-body-sm"
        >
          <option value="Front Desk">Front Desk</option>
          <option value="Housekeeping">Housekeeping</option>
          <option value="Kitchen & F&B">Kitchen &amp; F&amp;B</option>
          <option value="Maintenance">Maintenance</option>
          <option value="Management">Management</option>
        </select>
        <button
          type="submit"
          disabled={busy}
          className="rounded bg-light-primary text-light-on-primary px-4 py-1.5 font-label text-label-sm"
        >
          + Add to Roster
        </button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
              <th className="px-3 py-2.5 font-label text-label-sm min-w-[180px] border-r border-light-outline-variant">
                Staff &amp; Dept
              </th>
              {(roster?.dates || []).map((d) => {
                const dt = new Date(`${d}T00:00:00Z`);
                return (
                  <th key={d} className="px-2 py-2 text-center font-mono text-[11px] min-w-[105px]">
                    <div>{dt.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}</div>
                    <div>{d.slice(5)}</div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {staffRows.map((st) => (
              <tr key={st.name}>
                <td className="px-3 py-2.5 border-r border-light-outline-variant">
                  <div className="font-label text-label-sm text-light-on-surface">{st.name}</div>
                  <div className="text-[11px] text-light-on-surface-variant">{st.department}</div>
                </td>
                {(roster?.dates || []).map((d) => {
                  const current = shiftMap.get(`${st.name.toLowerCase()}:${d}`)?.shiftSlot || "Morning";
                  return (
                    <td key={d} className="p-1.5">
                      <select
                        value={current}
                        onChange={(e) =>
                          void handleSetShift(
                            st.name,
                            st.department,
                            d,
                            e.target.value as "Morning" | "Evening" | "Night" | "Off"
                          )
                        }
                        className={`w-full rounded border px-2 py-1 text-xs font-label ${slotStyle(current)}`}
                      >
                        {SLOTS.map((sl) => (
                          <option key={sl} value={sl}>
                            {sl}
                          </option>
                        ))}
                      </select>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
