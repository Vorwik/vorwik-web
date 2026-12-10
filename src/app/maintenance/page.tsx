"use client";

import React, { useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useServiceData } from "@/components/BackendProvider";
import { Modal } from "@/components/Modal";
import { Pagination } from "@/components/Pagination";
import { RoomPicker } from "@/components/RoomPicker";
import { apiFetch } from "@/lib/api";

interface MaintenanceTicket {
  uuid: string;
  id: string;
  roomNumber: string;
  title: string;
  description: string;
  priority: "Low" | "Normal" | "High" | "Urgent";
  status: "Open" | "In Progress" | "Resolved";
  blocksRoom: boolean;
  oooStartDate: string | null;
  oooEndDate: string | null;
  reportedBy: string;
  assignedTo: string | null;
  resolvedAt: string | null;
  createdAt: string | null;
}

interface RoomRef {
  id: string;
  number: string;
  type: string;
  occupancy: string;
}

function priorityStyle(p: string) {
  if (p === "Urgent") return "bg-light-error-container text-light-on-error-container";
  if (p === "High") return "bg-warning-container text-on-warning-container";
  return "bg-light-secondary-container text-light-on-secondary-container";
}

export default function MaintenancePage() {
  const { globalSearch } = useAppContext();
  const { data: tickets, loading, reload } = useServiceData<MaintenanceTicket[]>("/maintenance", []);
  const { data: rooms } = useServiceData<RoomRef[]>("/rooms", []);

  const [createOpen, setCreateOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [roomNumber, setRoomNumber] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<"Low" | "Normal" | "High" | "Urgent">("High");
  const [blocksRoom, setBlocksRoom] = useState(true);
  const [oooStart, setOooStart] = useState(new Date().toISOString().slice(0, 10));
  const [oooEnd, setOooEnd] = useState(
    new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  );
  const [assignedTo, setAssignedTo] = useState("");

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const visible = tickets.filter((t) => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      t.id.toLowerCase().includes(q) ||
      t.roomNumber.toLowerCase().includes(q) ||
      t.title.toLowerCase().includes(q)
    );
  });

  const openCount = tickets.filter((t) => t.status !== "Resolved").length;
  const oooCount = tickets.filter((t) => t.status !== "Resolved" && t.blocksRoom).length;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRoom = roomNumber || rooms[0]?.number;
    if (!targetRoom) {
      setError("No rooms configured yet.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ id: string; blocksRoom: boolean }>("/maintenance", {
        method: "POST",
        body: JSON.stringify({
          roomNumber: targetRoom,
          title: title.trim(),
          description: description.trim(),
          priority,
          blocksRoom,
          oooStartDate: blocksRoom ? oooStart : null,
          oooEndDate: blocksRoom ? oooEnd : null,
          assignedTo: assignedTo.trim() || null,
        }),
      });
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      await reload();
      setNotice(
        `Created ${res.id} for ${targetRoom}` +
          (res.blocksRoom ? ` — OOO block (${oooStart} → ${oooEnd}) placed on Tape Chart.` : ".")
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create work order");
    } finally {
      setBusy(false);
    }
  };

  const handleResolve = async (ticket: MaintenanceTicket) => {
    setError(null);
    try {
      const res = await apiFetch<{ housekeepingTask: string }>(
        `/maintenance/${ticket.id}/resolve`,
        {
          method: "POST",
          body: JSON.stringify({ resolutionNotes: "Repaired and ready for housekeeping inspection" }),
        }
      );
      await reload();
      setNotice(
        `Resolved ${ticket.id} (${ticket.roomNumber}). OOO block released & Housekeeping task ${res.housekeepingTask} auto-created.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resolve ticket");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Maintenance &amp; Out-of-Order (OOO) Blocks
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Log engineering work orders, place date-locked OOO blocks on the Tape Chart, and auto-trigger housekeeping inspection upon repair.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setRoomNumber(rooms[0]?.number ?? "");
            setCreateOpen(true);
          }}
          className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md self-start"
        >
          + Report Maintenance Issue
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
          <div className="font-label text-label-sm text-light-on-surface-variant">Open Tickets</div>
          <div className="font-display text-display-lg text-light-on-surface mt-1">{openCount}</div>
        </div>
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
          <div className="font-label text-label-sm text-light-on-surface-variant">Active OOO Room Blocks</div>
          <div className="font-display text-display-lg text-light-error mt-1">{oooCount}</div>
        </div>
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4">
          <div className="font-label text-label-sm text-light-on-surface-variant">Resolved Tickets</div>
          <div className="font-display text-display-lg text-success mt-1">
            {tickets.filter((t) => t.status === "Resolved").length}
          </div>
        </div>
      </div>

      {notice && (
        <div className="rounded-md border border-success/40 bg-success-container/40 px-4 py-2.5 text-body-sm text-on-success-container">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-light-error/40 bg-light-error-container/60 px-4 py-2.5 text-body-sm text-light-on-error-container">
          {error}
        </div>
      )}

      <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-light-on-surface-variant">Loading maintenance tickets...</div>
        ) : visible.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="font-headline text-title-md">No maintenance work orders</p>
            <p className="text-body-sm text-light-on-surface-variant">
              All physical rooms are operating normally with zero engineering blocks.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low text-label-sm font-label text-light-on-surface-variant">
                <th className="py-3 px-4">Ticket</th>
                <th className="py-3 px-4">Room</th>
                <th className="py-3 px-4">Issue</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">OOO Date Block</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant text-body-sm">
              {visible.slice((page - 1) * pageSize, page * pageSize).map((t) => (
                <tr key={t.id} className="hover:bg-light-surface-container-low/50">
                  <td className="py-3 px-4 font-mono text-mono-sm">{t.id}</td>
                  <td className="py-3 px-4 font-mono text-mono-sm font-semibold">{t.roomNumber}</td>
                  <td className="py-3 px-4">
                    <div className="font-label text-label-md text-light-on-surface">{t.title}</div>
                    {t.description && (
                      <div className="text-light-on-surface-variant text-[12px]">{t.description}</div>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span className={`rounded px-2 py-0.5 font-label text-label-sm ${priorityStyle(t.priority)}`}>
                      {t.priority}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-mono-sm">
                    {t.blocksRoom && t.oooStartDate && t.oooEndDate ? (
                      <span className="text-light-error">
                        OOO: {t.oooStartDate} → {t.oooEndDate}
                      </span>
                    ) : (
                      <span className="text-light-on-surface-variant">None</span>
                    )}
                  </td>
                  <td className="py-3 px-4 font-label">
                    <span className={t.status === "Resolved" ? "text-success" : "text-warning"}>
                      {t.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    {t.status !== "Resolved" ? (
                      <button
                        type="button"
                        onClick={() => handleResolve(t)}
                        className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 font-label text-label-sm"
                      >
                        Resolve &amp; Inspect
                      </button>
                    ) : (
                      <span className="text-light-on-surface-variant text-label-sm">Completed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pagination
          totalItems={visible.length}
          currentPage={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemLabel="tickets"
        />
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Report Maintenance Issue"
        subtitle="Optionally block dates Out-of-Order (OOO) on the Tape Chart & Booking Engine"
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Room</span>
              <RoomPicker
                required
                value={roomNumber}
                onChange={(num) => setRoomNumber(num)}
                rooms={rooms}
                placeholder="Search room # or type..."
              />
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as "Low" | "Normal" | "High" | "Urgent")}
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              >
                <option value="Low">Low</option>
                <option value="Normal">Normal</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Issue Title</span>
            <input
              required
              placeholder="e.g. AC compressor leaking water"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Details &amp; Assigned Technician</span>
            <input
              placeholder="Optional technician notes..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>

          <label className="flex items-center gap-2 rounded bg-light-surface-container-low p-3 border border-light-outline-variant cursor-pointer">
            <input
              type="checkbox"
              checked={blocksRoom}
              onChange={(e) => setBlocksRoom(e.target.checked)}
              className="rounded text-light-primary"
            />
            <span className="font-label text-label-sm">
              Place Out-of-Order (OOO) date block — prevents new bookings during repair
            </span>
          </label>

          {blocksRoom && (
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">OOO Start Date</span>
                <input
                  type="date"
                  required
                  value={oooStart}
                  onChange={(e) => setOooStart(e.target.value)}
                  className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">OOO End Date</span>
                <input
                  type="date"
                  required
                  value={oooEnd}
                  onChange={(e) => setOooEnd(e.target.value)}
                  className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                />
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded border border-light-outline-variant px-4 py-2 text-label-md">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md disabled:opacity-60">
              {busy ? "Creating..." : "Create Work Order"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
