"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAppContext } from "@/components/AppShell";
import { useServiceData } from "@/components/BackendProvider";
import { GuestPicker } from "@/components/GuestPicker";
import { RoomPicker, type PickerRoom } from "@/components/RoomPicker";
import { type Guest } from "@/data/mockData";
import { apiFetch } from "@/lib/api";

interface LogbookEntry {
  id: string;
  shiftDate: string | null;
  shiftName: string;
  category: string;
  roomNumber: string;
  message: string;
  pinned: boolean;
  createdBy: string;
  acknowledgedBy: string;
  acknowledgedAt: string | null;
  createdAt: string | null;
}

interface TraceItem {
  id: string;
  reservationCode: string;
  roomNumber: string;
  guestName: string;
  department: string;
  title: string;
  notes: string;
  dueAt: string | null;
  status: "open" | "snoozed" | "done";
  createdBy: string;
}

interface LostFoundItem {
  id: string;
  itemCode: string;
  itemName: string;
  category?: string;
  isValuable?: boolean;
  storageLocation?: string;
  description: string;
  locationFound: string;
  roomNumber: string;
  guestName: string;
  foundBy: string;
  status: "stored" | "contacted" | "claimed" | "shipped" | "donated" | "disposed" | string;
  claimedBy: string;
  createdAt: string | null;
}

interface LoanItem {
  id: string;
  itemName: string;
  quantity: number;
  roomNumber: string;
  reservationCode: string;
  guestName: string;
  depositAmount: number;
  status: "lent" | "returned" | "lost";
  lentBy: string;
  returnedBy: string;
}

type ToolTab = "logbook" | "traces" | "lost_found" | "loans";

export function FrontDeskDeskTools() {
  const { selectedProperty } = useAppContext();
  const { data: propertyRooms } = useServiceData<PickerRoom[]>("/rooms", []);
  const { data: propertyGuests } = useServiceData<Guest[]>("/guests", []);
  const [tab, setTab] = useState<ToolTab>("logbook");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const [logbook, setLogbook] = useState<LogbookEntry[]>([]);
  const [traces, setTraces] = useState<TraceItem[]>([]);
  const [lostFound, setLostFound] = useState<LostFoundItem[]>([]);
  const [loans, setLoans] = useState<LoanItem[]>([]);

  // Form inputs
  const [lbShift, setLbShift] = useState("Morning");
  const [lbCat, setLbCat] = useState("Handover");
  const [lbRoom, setLbRoom] = useState("");
  const [lbMsg, setLbMsg] = useState("");
  const [lbPinned, setLbPinned] = useState(false);

  const [trTitle, setTrTitle] = useState("");
  const [trRoom, setTrRoom] = useState("");
  const [trDept, setTrDept] = useState("Front Desk");
  const [trGuest, setTrGuest] = useState("");

  const [lfName, setLfName] = useState("");
  const [lfRoom, setLfRoom] = useState("");
  const [lfLoc, setLfLoc] = useState("");

  const [lnName, setLnName] = useState("");
  const [lnRoom, setLnRoom] = useState("");
  const [lnGuest, setLnGuest] = useState("");
  const [lnDeposit, setLnDeposit] = useState("0");

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 3200);
  };

  const loadAll = useCallback(async () => {
    const pq = selectedProperty.uuid ? `?property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
    try {
      const [lb, tr, lf, ln] = await Promise.all([
        apiFetch<LogbookEntry[]>(`/front-desk/logbook${pq}`),
        apiFetch<TraceItem[]>(`/front-desk/traces${pq}`),
        apiFetch<LostFoundItem[]>(`/front-desk/lost-found${pq}`),
        apiFetch<LoanItem[]>(`/front-desk/loan-items${pq}`),
      ]);
      setLogbook(lb);
      setTraces(tr);
      setLostFound(lf);
      setLoans(ln);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load front desk tools.");
    }
  }, [selectedProperty.uuid]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function addLogbook(e: React.FormEvent) {
    e.preventDefault();
    if (!lbMsg.trim()) return;
    await apiFetch("/front-desk/logbook", {
      method: "POST",
      body: JSON.stringify({
        propertyId: selectedProperty.uuid || undefined,
        shiftName: lbShift,
        category: lbCat,
        roomNumber: lbRoom,
        message: lbMsg,
        pinned: lbPinned,
      }),
    });
    setLbMsg("");
    setLbRoom("");
    setLbPinned(false);
    notify("Shift handover note logged.");
    loadAll();
  }

  async function ackLogbook(id: string) {
    await apiFetch(`/front-desk/logbook/${id}/ack`, { method: "PATCH" });
    notify("Handover note acknowledged.");
    loadAll();
  }

  async function addTrace(e: React.FormEvent) {
    e.preventDefault();
    if (!trTitle.trim()) return;
    await apiFetch("/front-desk/traces", {
      method: "POST",
      body: JSON.stringify({
        propertyId: selectedProperty.uuid || undefined,
        title: trTitle,
        roomNumber: trRoom,
        department: trDept,
        guestName: trGuest,
      }),
    });
    setTrTitle("");
    setTrRoom("");
    setTrGuest("");
    notify("Guest trace reminder created.");
    loadAll();
  }

  async function updateTrace(id: string, body: Record<string, unknown>) {
    await apiFetch(`/front-desk/traces/${id}`, { method: "PATCH", body: JSON.stringify(body) });
    notify("Trace updated.");
    loadAll();
  }

  async function addLostFound(e: React.FormEvent) {
    e.preventDefault();
    if (!lfName.trim()) return;
    await apiFetch("/front-desk/lost-found", {
      method: "POST",
      body: JSON.stringify({
        propertyId: selectedProperty.uuid || undefined,
        itemName: lfName,
        roomNumber: lfRoom,
        locationFound: lfLoc || (lfRoom ? `Room ${lfRoom}` : "Lobby"),
      }),
    });
    setLfName("");
    setLfRoom("");
    setLfLoc("");
    notify("Lost & found item logged.");
    loadAll();
  }

  async function markClaimed(id: string) {
    await apiFetch(`/front-desk/lost-found/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "claimed", claimedBy: "Guest / Verified at Front Desk" }),
    });
    notify("Item marked claimed.");
    loadAll();
  }

  async function addLoanItem(e: React.FormEvent) {
    e.preventDefault();
    if (!lnName.trim() || !lnRoom.trim()) return;
    await apiFetch("/front-desk/loan-items", {
      method: "POST",
      body: JSON.stringify({
        propertyId: selectedProperty.uuid || undefined,
        itemName: lnName,
        roomNumber: lnRoom,
        guestName: lnGuest,
        depositAmount: Number(lnDeposit) || 0,
      }),
    });
    setLnName("");
    setLnRoom("");
    setLnGuest("");
    setLnDeposit("0");
    notify("Loan item logged — Front Desk will be reminded at checkout.");
    loadAll();
  }

  async function updateLoan(id: string, statusVal: "returned" | "lost") {
    await apiFetch(`/front-desk/loan-items/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: statusVal }),
    });
    notify(`Loan item marked ${statusVal}.`);
    loadAll();
  }

  const openTracesCount = traces.filter((t) => t.status !== "done").length;
  const activeLoansCount = loans.filter((l) => l.status === "lent").length;
  const storedLfCount = lostFound.filter((l) => l.status === "stored").length;

  return (
    <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Front Desk Shift Operations Hub</h2>
          <p className="text-xs text-slate-500">
            Shift handover logbook, guest traces, lost &amp; found registry, and guest loan items tracker.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["logbook", `Shift Logbook (${logbook.length})`],
              ["traces", `Guest Traces (${openTracesCount})`],
              ["lost_found", `Lost & Found (${storedLfCount})`],
              ["loans", `Loan Items (${activeLoansCount} out)`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === k ? "bg-[#0D3B2E] text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {toast && (
        <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-2 text-xs font-medium text-[#065F46]">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* TAB 1: SHIFT LOGBOOK */}
      {tab === "logbook" && (
        <div className="space-y-4">
          <form onSubmit={addLogbook} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <select value={lbShift} onChange={(e) => setLbShift(e.target.value)} className="md:col-span-2 rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white">
              <option>Morning</option>
              <option>Evening</option>
              <option>Night</option>
            </select>
            <select value={lbCat} onChange={(e) => setLbCat(e.target.value)} className="md:col-span-2 rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white">
              <option>Handover</option>
              <option>VIP</option>
              <option>Incident</option>
              <option>Maintenance</option>
            </select>
            <div className="md:col-span-2">
              <RoomPicker
                compact
                value={lbRoom}
                onChange={(num) => setLbRoom(num)}
                rooms={propertyRooms}
                placeholder="Room (opt)"
              />
            </div>
            <input
              type="text"
              required
              value={lbMsg}
              onChange={(e) => setLbMsg(e.target.value)}
              placeholder="Handover note for next shift..."
              className="md:col-span-4 rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
            />
            <button type="submit" className="md:col-span-2 rounded-lg bg-[#0D3B2E] text-white py-2 text-xs font-semibold">
              + Post Note
            </button>
          </form>

          <div className="space-y-2">
            {logbook.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">No shift handover notes yet.</p>
            ) : (
              logbook.map((e) => (
                <div key={e.id} className="rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="rounded-full bg-[#ECFDF5] text-[#065F46] px-2 py-0.5 text-[11px] font-semibold">{e.shiftName}</span>
                      <span className="rounded-full bg-slate-100 text-slate-700 px-2 py-0.5 text-[11px] font-semibold">{e.category}</span>
                      {e.roomNumber && <span className="rounded-full bg-amber-50 text-amber-800 px-2 py-0.5 text-[11px] font-semibold">Room {e.roomNumber}</span>}
                    </div>
                    <div className="text-sm text-slate-900">{e.message}</div>
                    <div className="text-[11px] text-slate-500">
                      By {e.createdBy}
                      {e.acknowledgedBy ? ` · Ack by ${e.acknowledgedBy}` : ""}
                    </div>
                  </div>
                  {!e.acknowledgedBy && (
                    <button
                      type="button"
                      onClick={() => ackLogbook(e.id)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Acknowledge
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: GUEST TRACES */}
      {tab === "traces" && (
        <div className="space-y-4">
          <form onSubmit={addTrace} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <input type="text" required value={trTitle} onChange={(e) => setTrTitle(e.target.value)} placeholder="Reminder (e.g. Birthday cake at 6pm)" className="md:col-span-4 rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white" />
            <div className="md:col-span-2">
              <RoomPicker
                compact
                value={trRoom}
                onChange={(num) => setTrRoom(num)}
                rooms={propertyRooms}
                placeholder="Room"
              />
            </div>
            <div className="md:col-span-2">
              <GuestPicker
                compact
                value={trGuest}
                onChange={(name) => setTrGuest(name)}
                guests={propertyGuests}
                placeholder="Guest name"
              />
            </div>
            <select value={trDept} onChange={(e) => setTrDept(e.target.value)} className="md:col-span-2 rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white">
              <option>Front Desk</option>
              <option>Housekeeping</option>
              <option>Kitchen / F&amp;B</option>
              <option>Maintenance</option>
            </select>
            <button type="submit" className="md:col-span-2 rounded-lg bg-[#0D3B2E] text-white py-2 text-xs font-semibold">
              + Add Trace
            </button>
          </form>

          <div className="space-y-2">
            {traces.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">No guest traces scheduled.</p>
            ) : (
              traces.map((t) => (
                <div key={t.id} className="rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900">{t.title}</span>
                      <span className="rounded-full bg-slate-100 text-slate-700 px-2 py-0.5 text-[11px] font-semibold">{t.department}</span>
                      {t.roomNumber && <span className="rounded-full bg-emerald-50 text-emerald-800 px-2 py-0.5 text-[11px] font-semibold">Room {t.roomNumber}</span>}
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${t.status === "done" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                        {t.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {t.guestName ? `Guest: ${t.guestName} · ` : ""}Created by {t.createdBy}
                    </div>
                  </div>
                  {t.status !== "done" && (
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => updateTrace(t.id, { snoozeMinutes: 60 })} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600">
                        Snooze 1h
                      </button>
                      <button type="button" onClick={() => updateTrace(t.id, { status: "done" })} className="rounded-lg bg-[#0D3B2E] text-white px-2.5 py-1 text-xs font-semibold">
                        Done
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: LOST & FOUND */}
      {tab === "lost_found" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50/70 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-950">
            <span>
              Quick desk log — manage photos, vault security, guest notifications, courier shipping &amp; handover receipts in the full register.
            </span>
            <Link
              href="/lost-and-found"
              className="font-semibold text-[#0D3B2E] hover:underline whitespace-nowrap"
            >
              Open Full Lost &amp; Found Register &rarr;
            </Link>
          </div>
          <form onSubmit={addLostFound} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <input type="text" required value={lfName} onChange={(e) => setLfName(e.target.value)} placeholder="Item (e.g. Black iPhone Charger)" className="md:col-span-4 rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white" />
            <div className="md:col-span-2">
              <RoomPicker
                compact
                value={lfRoom}
                onChange={(num) => setLfRoom(num)}
                rooms={propertyRooms}
                placeholder="Room #"
              />
            </div>
            <input type="text" value={lfLoc} onChange={(e) => setLfLoc(e.target.value)} placeholder="Location found" className="md:col-span-4 rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white" />
            <button type="submit" className="md:col-span-2 rounded-lg bg-[#0D3B2E] text-white py-2 text-xs font-semibold">
              + Log Item
            </button>
          </form>

          <div className="space-y-2">
            {lostFound.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">No lost &amp; found items logged.</p>
            ) : (
              lostFound.map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">{item.itemCode}</span>
                      <span className="font-semibold text-sm text-slate-900">{item.itemName}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          item.status === "claimed" || item.status === "shipped"
                            ? "bg-emerald-100 text-emerald-800"
                            : item.status === "contacted"
                            ? "bg-blue-100 text-blue-800"
                            : item.status === "disposed" || item.status === "donated"
                            ? "bg-slate-200 text-slate-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Found at: {item.locationFound} {item.roomNumber ? `(Room ${item.roomNumber})` : ""} · By {item.foundBy}
                      {item.storageLocation ? ` · Bin: ${item.storageLocation}` : ""}
                    </div>
                  </div>
                  {(item.status === "stored" || item.status === "contacted") && (
                    <button type="button" onClick={() => markClaimed(item.id)} className="rounded-lg bg-[#0D3B2E] text-white px-3 py-1.5 text-xs font-semibold">
                      Mark Claimed
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: LOAN ITEMS */}
      {tab === "loans" && (
        <div className="space-y-4">
          <form onSubmit={addLoanItem} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <input type="text" required value={lnName} onChange={(e) => setLnName(e.target.value)} placeholder="Item (Umbrella, Baby Cot, Adapter)" className="md:col-span-4 rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white" />
            <div className="md:col-span-2">
              <RoomPicker
                compact
                required
                value={lnRoom}
                onChange={(num) => setLnRoom(num)}
                rooms={propertyRooms}
                placeholder="Room # *"
              />
            </div>
            <div className="md:col-span-2">
              <GuestPicker
                compact
                value={lnGuest}
                onChange={(name) => setLnGuest(name)}
                guests={propertyGuests}
                placeholder="Guest name"
              />
            </div>
            <input type="number" step="0.01" min={0} value={lnDeposit} onChange={(e) => setLnDeposit(e.target.value)} placeholder="Deposit" className="md:col-span-2 rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white" />
            <button type="submit" className="md:col-span-2 rounded-lg bg-[#0D3B2E] text-white py-2 text-xs font-semibold">
              + Lend Item
            </button>
          </form>

          <div className="space-y-2">
            {loans.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">No guest loan items tracked.</p>
            ) : (
              loans.map((ln) => (
                <div key={ln.id} className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 ${ln.status === "lent" ? "border-amber-200 bg-amber-50/40" : "border-slate-200"}`}>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900">{ln.itemName} (×{ln.quantity})</span>
                      <span className="rounded-full bg-emerald-50 text-emerald-800 px-2 py-0.5 text-[11px] font-semibold">Room {ln.roomNumber}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${ln.status === "returned" ? "bg-emerald-100 text-emerald-800" : ln.status === "lost" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>
                        {ln.status === "lent" ? "Collect at Checkout" : ln.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {ln.guestName ? `Guest: ${ln.guestName} · ` : ""}Deposit: {ln.depositAmount.toFixed(2)} · Lent by {ln.lentBy}
                    </div>
                  </div>
                  {ln.status === "lent" && (
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => updateLoan(ln.id, "returned")} className="rounded-lg bg-[#0D3B2E] text-white px-3 py-1.5 text-xs font-semibold">
                        Returned
                      </button>
                      <button type="button" onClick={() => updateLoan(ln.id, "lost")} className="rounded-lg border border-red-200 text-red-700 px-2.5 py-1.5 text-xs font-semibold">
                        Lost
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
}
