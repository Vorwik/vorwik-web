"use client";

import React, { useMemo, useState } from "react";
import { INITIAL_FRONT_DESK, type FrontDeskItem } from "@/data/mockData";
import { useAppContext } from "@/components/AppShell";
import { useServiceData } from "@/components/BackendProvider";
import { Modal } from "@/components/Modal";
import { apiFetch } from "@/lib/api";

type QueueTab = "arrivals" | "departures" | "in-house";

export default function FrontDeskPage() {
  const { globalSearch } = useAppContext();
  const {
    data: items,
    setData: setItems,
    isLive,
    reload,
  } = useServiceData<FrontDeskItem[]>("/front-desk", INITIAL_FRONT_DESK);

  const [activeTab, setActiveTab] = useState<QueueTab>("arrivals");
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInGuest, setWalkInGuest] = useState("");
  const [walkInRoom, setWalkInRoom] = useState("RM 304");

  const arrivalsCount = items.filter((i) => i.queue === "arrivals").length + 3;
  const departuresCount = items.filter((i) => i.queue === "departures").length + 2;
  const inHouseCount = 109 + items.filter((i) => i.queue === "in-house").length;
  const unassignedCount = items.filter((i) => i.queue === "arrivals" && !i.room).length + 1;

  const visibleItems = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return items.filter((item) => {
      if (item.queue !== activeTab) return false;
      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        item.guestName.toLowerCase().includes(q) ||
        (item.room ?? "unassigned").toLowerCase().includes(q)
      );
    });
  }, [items, activeTab, globalSearch]);

  const handleCheckIn = async (id: string) => {
    if (isLive) {
      await apiFetch(`/front-desk/${id}/check-in`, { method: "POST" });
      await reload();
    } else {
      setItems((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, queue: "in-house", readiness: "Occupied" } : item
        )
      );
    }
  };

  const handleCheckOut = async (id: string) => {
    if (isLive) {
      await apiFetch(`/front-desk/${id}/check-out`, { method: "POST" });
      await reload();
    } else {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const handleAssignRoom = async (id: string, room = "RM 308") => {
    if (isLive) {
      await apiFetch(`/front-desk/${id}/assign-room`, {
        method: "POST",
        body: JSON.stringify({ room }),
      });
      await reload();
    } else {
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, room, readiness: "Inspected" } : item))
      );
    }
  };

  const handleRecordPayment = async (id: string) => {
    if (isLive) {
      await apiFetch(`/front-desk/${id}/payment`, { method: "POST" });
      await reload();
    } else {
      setItems((prev) => prev.map((item) => (item.id === id ? { ...item, balance: 0 } : item)));
    }
  };

  const handleWalkInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkInGuest.trim()) return;
    if (isLive) {
      await apiFetch("/front-desk/walk-in", {
        method: "POST",
        body: JSON.stringify({ guestName: walkInGuest.trim(), room: walkInRoom }),
      });
      await reload();
    } else {
      const created: FrontDeskItem = {
        id: `VRV-${8855 + items.length}`,
        guestName: walkInGuest.trim(),
        meta: "Walk-In · 1 Night",
        room: walkInRoom,
        roomType: "Deluxe King",
        readiness: "Occupied",
        etaOrTime: "Dec 02",
        balance: 0,
        queue: "in-house",
      };
      setItems([created, ...items]);
    }
    setWalkInGuest("");
    setWalkInOpen(false);
    setActiveTab("in-house");
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Front Desk Operations
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            Tuesday, Dec 01, 2026 · Shift: Morning Desk
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => setWalkInOpen(true)}
            className="inline-flex items-center gap-gutter-sm rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              person_add
            </span>
            <span>Walk-In Check-In</span>
          </button>
        </div>
      </div>

      {/* Shift Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex items-center justify-between">
          <div>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Pending Check-Ins
            </span>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {arrivalsCount}
            </p>
          </div>
          <span className="rounded-full bg-warning-container text-on-warning-container px-2.5 py-0.5 font-label text-label-sm tabular-nums">
            18 total
          </span>
        </div>
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex items-center justify-between">
          <div>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Pending Check-Outs
            </span>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {departuresCount}
            </p>
          </div>
          <span className="rounded-full bg-light-secondary-container text-light-on-secondary-container px-2.5 py-0.5 font-label text-label-sm tabular-nums">
            14 total
          </span>
        </div>
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex items-center justify-between">
          <div>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              In-House Guests
            </span>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {inHouseCount}
            </p>
          </div>
          <span className="rounded-full bg-success-container text-on-success-container px-2.5 py-0.5 font-label text-label-sm tabular-nums">
            84.6% occ
          </span>
        </div>
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex items-center justify-between">
          <div>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Unassigned Arrivals
            </span>
            <p className="font-headline text-headline-lg text-light-error tabular-nums">
              {unassignedCount}
            </p>
          </div>
          <span className="rounded-full bg-light-error-container text-light-on-error-container px-2.5 py-0.5 font-label text-label-sm">
            Action req.
          </span>
        </div>
      </div>

      {/* Tabs & Table */}
      <div className="flex flex-col gap-gutter-md">
        <div
          role="tablist"
          aria-label="Front desk queues"
          className="inline-flex items-center gap-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant p-1 self-start"
        >
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === "arrivals"}
            onClick={() => setActiveTab("arrivals")}
            className={`rounded-sm px-gutter-md py-1.5 font-label text-label-md transition-colors duration-state-change ${
              activeTab === "arrivals"
                ? "bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant"
                : "text-light-on-surface-variant hover:text-light-on-surface"
            }`}
          >
            Today&apos;s Arrivals ({arrivalsCount})
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === "departures"}
            onClick={() => setActiveTab("departures")}
            className={`rounded-sm px-gutter-md py-1.5 font-label text-label-md transition-colors duration-state-change ${
              activeTab === "departures"
                ? "bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant"
                : "text-light-on-surface-variant hover:text-light-on-surface"
            }`}
          >
            Departures ({departuresCount})
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === "in-house"}
            onClick={() => setActiveTab("in-house")}
            className={`rounded-sm px-gutter-md py-1.5 font-label text-label-md transition-colors duration-state-change ${
              activeTab === "in-house"
                ? "bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant"
                : "text-light-on-surface-variant hover:text-light-on-surface"
            }`}
          >
            In-House ({inHouseCount})
          </button>
        </div>

        <div className="w-full overflow-x-auto rounded-md bg-light-surface-container-lowest border border-light-outline-variant">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Reservation
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Guest
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Room &amp; Readiness
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  {activeTab === "arrivals" ? "ETA" : activeTab === "departures" ? "Check-Out" : "Departing"}
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Balance
                </th>
                <th scope="col" className="px-gutter-md py-3 text-right font-label text-label-sm uppercase text-light-on-surface-variant">
                  Desk Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {visibleItems.map((item) => (
                <tr key={item.id} className="hover:bg-light-surface-container-low/60">
                  <td className="px-gutter-md py-3 font-mono text-mono-sm text-light-on-surface tabular-nums">
                    {item.id}
                  </td>
                  <td className="px-gutter-md py-3 font-body text-body-md text-light-on-surface">
                    {item.guestName}
                    <br />
                    <span className="text-body-sm text-light-on-surface-variant">{item.meta}</span>
                  </td>
                  <td className="px-gutter-md py-3">
                    {item.room ? (
                      <>
                        <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                          {item.room}
                        </span>
                        <span
                          className={`ml-1.5 inline-flex rounded-full px-2 py-0.5 font-label text-label-sm ${
                            item.readiness === "Inspected" || item.readiness === "Occupied"
                              ? "bg-success-container text-on-success-container"
                              : "bg-warning-container text-on-warning-container"
                          }`}
                        >
                          {item.readiness}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="font-body text-body-sm text-light-error">Unassigned</span>
                        <span className="ml-1.5 inline-flex rounded-full bg-light-secondary-container text-light-on-secondary-container px-2 py-0.5 font-label text-label-sm">
                          {item.roomType}
                        </span>
                      </>
                    )}
                  </td>
                  <td className="px-gutter-md py-3 font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {item.etaOrTime}
                  </td>
                  <td
                    className={`px-gutter-md py-3 font-mono text-mono-sm tabular-nums ${
                      item.balance === 0 ? "text-success" : "text-warning"
                    }`}
                  >
                    ${item.balance.toFixed(2)}
                  </td>
                  <td className="px-gutter-md py-3 text-right">
                    <div className="inline-flex items-center gap-gutter-xs">
                      {activeTab === "arrivals" && item.readiness === "Inspected" && (
                        <>
                          {item.balance > 0 && (
                            <button
                              type="button"
                              onClick={() => handleRecordPayment(item.id)}
                              className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-2.5 py-1 font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low"
                            >
                              Record Payment
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCheckIn(item.id)}
                            className="rounded bg-light-primary text-light-on-primary px-3 py-1 font-label text-label-sm hover:opacity-90"
                          >
                            Check In
                          </button>
                        </>
                      )}
                      {activeTab === "arrivals" && !item.room && (
                        <button
                          type="button"
                          onClick={() => handleAssignRoom(item.id, "RM 308")}
                          className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-2.5 py-1 font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low"
                        >
                          Assign Room
                        </button>
                      )}
                      {activeTab === "arrivals" && item.readiness === "Cleaning" && (
                        <button
                          type="button"
                          onClick={() => handleAssignRoom(item.id, "RM 118")}
                          className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-2.5 py-1 font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low"
                        >
                          Swap Room
                        </button>
                      )}
                      {activeTab === "departures" && (
                        <>
                          {item.balance > 0 && (
                            <button
                              type="button"
                              onClick={() => handleRecordPayment(item.id)}
                              className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-2.5 py-1 font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low"
                            >
                              Settle Balance
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCheckOut(item.id)}
                            className="rounded bg-light-primary text-light-on-primary px-3 py-1 font-label text-label-sm hover:opacity-90"
                          >
                            Check Out
                          </button>
                        </>
                      )}
                      {activeTab === "in-house" && (
                        <button
                          type="button"
                          onClick={() => handleCheckOut(item.id)}
                          className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-2.5 py-1 font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low"
                        >
                          Early Check-Out
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {visibleItems.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-gutter-md py-8 text-center font-body text-body-md text-light-on-surface-variant">
                    No guests in this queue.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        title="Walk-In Check-In"
        subtitle="Immediate room assignment via operations-service"
      >
        <form onSubmit={handleWalkInSubmit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Guest Full Name
            </span>
            <input
              required
              value={walkInGuest}
              onChange={(e) => setWalkInGuest(e.target.value)}
              placeholder="e.g. Martin Keller"
              className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Assign Ready Room
            </span>
            <select
              value={walkInRoom}
              onChange={(e) => setWalkInRoom(e.target.value)}
              className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-on-surface"
            >
              <option value="RM 304">RM 304 — Deluxe King (Fl 3)</option>
              <option value="RM 118">RM 118 — Standard Queen (Fl 1)</option>
              <option value="RM 406">RM 406 — Junior Suite (Fl 4)</option>
            </select>
          </label>
          <div className="flex justify-end gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => setWalkInOpen(false)}
              className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90"
            >
              Complete Check-In
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
