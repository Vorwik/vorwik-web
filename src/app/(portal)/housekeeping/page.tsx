"use client";

import React, { useMemo, useState } from "react";
import { type HousekeepingTask } from "@/data/mockData";
import { useAppContext } from "@/components/AppShell";
import { useBackend, useServiceData } from "@/components/BackendProvider";
import { HousekeepingCompleteModal, type AmenityUsedPayload } from "@/components/HousekeepingCompleteModal";
import { LinenLaundryPanel } from "@/components/LinenLaundryPanel";
import { Modal } from "@/components/Modal";
import { Pagination } from "@/components/Pagination";
import { RoomPicker } from "@/components/RoomPicker";
import { RoomStatusBadge } from "@/components/RoomStatusBadge";
import { RoomStatusLegend } from "@/components/RoomStatusLegend";
import { type LiveAccommodation } from "@/lib/accommodationTypes";
import { apiFetch } from "@/lib/api";
import {
  broadcastRoomStatusChanged,
  normalizeRoomStatus,
  type RoomStatus,
} from "@/lib/roomStatus";

type TabKey = "all" | "cleaning" | "inspections" | "maintenance";

export default function HousekeepingPage() {
  const { globalSearch } = useAppContext();
  const { hasPermission, activeProperty } = useBackend();
  const canReleaseInspected =
    hasPermission("rooms:manage") ||
    hasPermission("operations:front_desk") ||
    hasPermission("operations:manage");
  const {
    data: tasks,
    setData: setTasks,
    isLive,
    reload,
  } = useServiceData<HousekeepingTask[]>("/housekeeping", []);
  const { data: liveRooms, reload: reloadLiveRooms } = useServiceData<LiveAccommodation[]>("/rooms", []);
  const [boardBusyRoom, setBoardBusyRoom] = useState<string | null>(null);
  const [boardFeedback, setBoardFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const { data: amenityLogs, reload: reloadAmenities } = useServiceData<
    Array<{ id: string; roomNumber: string; itemName: string; qtyUsed: number; loggedBy: string; createdAt: string }>
  >("/housekeeping/amenities", []);

  const [activeTab, setActiveTab] = useState<TabKey>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [completeTarget, setCompleteTarget] = useState<HousekeepingTask | null>(null);

  const [newRoom, setNewRoom] = useState("");
  const [newRoomType, setNewRoomType] = useState("Standard Room");
  const [newTaskType, setNewTaskType] = useState("Checkout Turnover");
  const [newPriority, setNewPriority] = useState<HousekeepingTask["priority"]>("High");
  const [newAssignee, setNewAssignee] = useState("");

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return tasks.filter((t) => {
      if (activeTab !== "all" && t.category !== activeTab) return false;
      if (!q) return true;
      const handleRoomStatusStep = async (unit: LiveAccommodation, targetStatus: RoomStatus) => {
    setBoardBusyRoom(unit.number);
    setBoardFeedback(null);
    try {
      const endpoint =
        targetStatus === "Available"
          ? `/rooms/${encodeURIComponent(unit.number)}/release`
          : `/rooms/${encodeURIComponent(unit.number)}/status`;
      await apiFetch(endpoint, {
        method: targetStatus === "Available" ? "POST" : "PATCH",
        body: JSON.stringify({
          status: targetStatus,
          reason: `Updated from Housekeeping dashboard → ${targetStatus}`,
        }),
      });
      await Promise.all([reload(), reloadLiveRooms()]);
      broadcastRoomStatusChanged({
        roomNumber: unit.number,
        status: targetStatus,
        propertyId: activeProperty?.uuid,
      });
      setBoardFeedback({
        type: "ok",
        text: `${unit.unitName || unit.number} moved to ${targetStatus}.`,
      });
    } catch (err) {
      setBoardFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Could not update room status.",
      });
    } finally {
      setBoardBusyRoom(null);
    }
  };

  return (
        t.room.toLowerCase().includes(q) ||
        t.taskType.toLowerCase().includes(q) ||
        (t.assignedStaff ?? "unassigned").toLowerCase().includes(q)
      );
    });
  }, [tasks, activeTab, globalSearch]);

  const dirtyCount = tasks.filter((t) => t.status === "Dirty").length;
  const inProgressCount = tasks.filter((t) => t.status === "Cleaning").length;
  const awaitingCount = tasks.filter((t) => t.status === "Awaiting Inspection").length;
  const inspectedCount = tasks.filter((t) => t.status === "Inspected").length;
  const maintCount = tasks.filter((t) => t.status === "Maintenance").length;

  const handleMarkComplete = async (
    id: string,
    payload?: { photoBase64: string | null; amenitiesUsed: AmenityUsedPayload[] }
  ) => {
    if (isLive) {
      await apiFetch(`/housekeeping/${id}/complete`, {
        method: "POST",
        body: JSON.stringify(payload || {}),
      });
      await Promise.all([reload(), reloadAmenities(), reloadLiveRooms()]);
      broadcastRoomStatusChanged({ status: "Inspected", propertyId: activeProperty?.uuid });
    } else {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, status: "Inspected", category: "inspections" } : t
        )
      );
    }
  };

  const handleQuickAssign = async (id: string) => {
    if (isLive) {
      await apiFetch(`/housekeeping/${id}/assign`, {
        method: "POST",
        body: JSON.stringify({ staffName: "Sofia L." }),
      });
      await Promise.all([reload(), reloadLiveRooms()]);
      broadcastRoomStatusChanged({ status: "Cleaning", propertyId: activeProperty?.uuid });
    } else {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, assignedStaff: "Sofia L.", status: "Cleaning" } : t
        )
      );
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLive) {
      await apiFetch("/housekeeping", {
        method: "POST",
        body: JSON.stringify({
          room: newRoom,
          roomType: newRoomType,
          taskType: newTaskType,
          priority: newPriority,
          assignedStaff: newAssignee || null,
        }),
      });
      await Promise.all([reload(), reloadLiveRooms()]);
      broadcastRoomStatusChanged({ roomNumber: newRoom, propertyId: activeProperty?.uuid });
    } else {
      const created: HousekeepingTask = {
        id: `HK-${110 + tasks.length}`,
        room: newRoom,
        roomType: newRoomType,
        taskType: newTaskType,
        subtitle: "Scheduled today",
        priority: newPriority,
        assignedStaff: newAssignee || null,
        status: newTaskType.toLowerCase().includes("maint") ? "Maintenance" : "Dirty",
        category: newTaskType.toLowerCase().includes("maint") ? "maintenance" : "cleaning",
      };
      setTasks([created, ...tasks]);
    }
    setAssignModalOpen(false);
  };

  const handleRoomStatusStep = async (unit: LiveAccommodation, targetStatus: RoomStatus) => {
    setBoardBusyRoom(unit.number);
    setBoardFeedback(null);
    try {
      const endpoint =
        targetStatus === "Available"
          ? `/rooms/${encodeURIComponent(unit.number)}/release`
          : `/rooms/${encodeURIComponent(unit.number)}/status`;
      await apiFetch(endpoint, {
        method: targetStatus === "Available" ? "POST" : "PATCH",
        body: JSON.stringify({
          status: targetStatus,
          reason: `Updated from Housekeeping dashboard → ${targetStatus}`,
        }),
      });
      await Promise.all([reload(), reloadLiveRooms()]);
      broadcastRoomStatusChanged({
        roomNumber: unit.number,
        status: targetStatus,
        propertyId: activeProperty?.uuid,
      });
      setBoardFeedback({
        type: "ok",
        text: `${unit.unitName || unit.number} moved to ${targetStatus}.`,
      });
    } catch (err) {
      setBoardFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Could not update room status.",
      });
    } finally {
      setBoardBusyRoom(null);
    }
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Housekeeping &amp; Maintenance
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            Daily turnover queue, room inspections, and staff assignments
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAssignModalOpen(true)}
          className="inline-flex items-center gap-gutter-sm rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add_task
          </span>
          <span>Assign Task</span>
        </button>
      </div>

      {/* Queue Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-gutter-md">
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md">
          <span className="font-label text-label-sm text-light-on-surface-variant">Dirty Queue</span>
          <p className="font-headline text-headline-lg text-warning tabular-nums">{dirtyCount}</p>
        </div>
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md">
          <span className="font-label text-label-sm text-light-on-surface-variant">In Progress</span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {inProgressCount}
          </p>
        </div>
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Awaiting Inspection
          </span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {awaitingCount}
          </p>
        </div>
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md">
          <span className="font-label text-label-sm text-light-on-surface-variant">Inspected</span>
          <p className="font-headline text-headline-lg text-success tabular-nums">
            {inspectedCount}
          </p>
        </div>
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md">
          <span className="font-label text-label-sm text-light-on-surface-variant">Maintenance</span>
          <p className="font-headline text-headline-lg text-light-error tabular-nums">
            {maintCount}
          </p>
        </div>
      </div>

      {/* Live Room Housekeeping Workflow Board */}
      <div className="rounded-md bg-light-surface-container-lowest dark:bg-slate-900 border border-light-outline-variant p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-title-sm text-light-on-surface">
              Live Room &amp; Dorm Bed Housekeeping Workflow
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Dirty → Cleaning → Inspected updates room status live; authorized front desk / management release Inspected → Available.
            </p>
          </div>
          <RoomStatusLegend compact />
        </div>
        {boardFeedback && (
          <div
            className={`rounded px-3 py-2 text-xs font-medium ${
              boardFeedback.type === "ok"
                ? "bg-[#DCFCE7] text-[#166534] border border-[#86EFAC]"
                : "bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5]"
            }`}
          >
            {boardFeedback.text}
          </div>
        )}
        {liveRooms.filter((r) => {
          const st = normalizeRoomStatus(r.operationalStatus || r.housekeeping);
          return st === "Dirty" || st === "Cleaning" || st === "Inspected" || st === "Maintenance" || st === "Blocked";
        }).length === 0 ? (
          <div className="text-xs text-light-on-surface-variant py-2">
            No rooms or beds currently in Dirty, Cleaning, Inspected, Maintenance, or Blocked state.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {liveRooms
              .filter((r) => {
                const st = normalizeRoomStatus(r.operationalStatus || r.housekeeping);
                return st === "Dirty" || st === "Cleaning" || st === "Inspected" || st === "Maintenance" || st === "Blocked";
              })
              .map((r) => {
                const st = normalizeRoomStatus(r.operationalStatus || r.housekeeping);
                const busy = boardBusyRoom === r.number;
                return (
                  <div
                    key={r.uuid || r.number}
                    className="rounded-lg border border-light-outline-variant bg-light-surface-container-low dark:bg-slate-800/70 p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-light-on-surface truncate">
                          {r.unitName || r.number}
                        </span>
                        <RoomStatusBadge status={st} size="xs" />
                      </div>
                      <div className="text-[11px] text-light-on-surface-variant truncate">{r.type}</div>
                    </div>
                    <div className="shrink-0">
                      {st === "Dirty" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRoomStatusStep(r, "Cleaning")}
                          className="rounded bg-[#FFEDD5] text-[#9A3412] border border-[#FDBA74] px-2.5 py-1 text-[11px] font-label hover:opacity-90 disabled:opacity-50"
                        >
                          Start Cleaning
                        </button>
                      )}
                      {st === "Cleaning" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRoomStatusStep(r, "Inspected")}
                          className="rounded bg-[#CCFBF1] text-[#115E59] border border-[#5EEAD4] px-2.5 py-1 text-[11px] font-label hover:opacity-90 disabled:opacity-50"
                        >
                          Mark Inspected
                        </button>
                      )}
                      {st === "Inspected" && canReleaseInspected && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRoomStatusStep(r, "Available")}
                          className="rounded bg-[#DCFCE7] text-[#166534] border border-[#86EFAC] px-2.5 py-1 text-[11px] font-label hover:opacity-90 disabled:opacity-50"
                        >
                          Release → Available
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {/* Tabs & Queue Table */}
      <div className="flex flex-col gap-gutter-md">
        <div
          role="tablist"
          aria-label="Housekeeping queues"
          className="inline-flex flex-wrap items-center gap-1 rounded bg-light-surface-container-low border border-light-outline-variant p-1 self-start"
        >
          {(
            [
              { key: "all", label: `All Tasks (${24 + tasks.length})` },
              { key: "cleaning", label: "Cleaning Queue" },
              { key: "inspections", label: "Inspections" },
              { key: "maintenance", label: "Maintenance" },
            ] as { key: TabKey; label: string }[]
          ).map((tab) => (
            <button
              key={tab.key}
              role="tab"
              type="button"
              aria-selected={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`rounded-sm px-gutter-md py-1.5 font-label text-label-md transition-colors duration-state-change ${
                activeTab === tab.key
                  ? "bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant"
                  : "text-light-on-surface-variant hover:text-light-on-surface"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="w-full overflow-x-auto rounded-md bg-light-surface-container-lowest border border-light-outline-variant">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Room
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Task Type
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Priority
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Assigned Staff
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                  Status
                </th>
                <th scope="col" className="px-gutter-md py-3 text-right font-label text-label-sm uppercase text-light-on-surface-variant">
                  Update
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {filtered.slice((page - 1) * pageSize, page * pageSize).map((task) => (
                <tr key={task.id} className="hover:bg-light-surface-container-low/60">
                  <td className="px-gutter-md py-3 font-mono text-mono-sm text-light-on-surface tabular-nums">
                    {task.room}
                    <br />
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {task.roomType}
                    </span>
                  </td>
                  <td className="px-gutter-md py-3 font-body text-body-md text-light-on-surface">
                    {task.taskType}
                    <br />
                    <span className="text-body-sm text-light-on-surface-variant">
                      {task.subtitle}
                    </span>
                  </td>
                  <td className="px-gutter-md py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 font-label text-label-sm ${
                        task.priority === "Normal"
                          ? "bg-light-secondary-container text-light-on-secondary-container"
                          : "bg-light-error-container text-light-on-error-container"
                      }`}
                    >
                      {task.priority}
                    </span>
                  </td>
                  <td
                    className={`px-gutter-md py-3 font-body text-body-sm ${
                      task.assignedStaff ? "text-light-on-surface" : "text-light-on-surface-variant"
                    }`}
                  >
                    {task.assignedStaff ?? "Unassigned"}
                  </td>
                  <td className="px-gutter-md py-3">
                    <RoomStatusBadge status={task.status} size="sm" />
                  </td>
                  <td className="px-gutter-md py-3 text-right">
                    {task.status === "Inspected" ? (
                      <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-success">
                        <span>Completed</span>
                        {(task as HousekeepingTask & { completionPhotoUrl?: string }).completionPhotoUrl && (
                          <a
                            href={(task as HousekeepingTask & { completionPhotoUrl?: string }).completionPhotoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded bg-emerald-100 text-emerald-900 px-1.5 py-0.5 text-[10px]"
                          >
                            Photo ✓
                          </a>
                        )}
                      </span>
                    ) : task.status === "Dirty" ? (
                      <button
                        type="button"
                        onClick={() => handleQuickAssign(task.id)}
                        className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-3 py-1 font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low"
                      >
                        Assign
                      </button>
                    ) : task.status === "Maintenance" ? (
                      <button
                        type="button"
                        onClick={() => setCompleteTarget(task)}
                        className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-3 py-1 font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low"
                      >
                        Resolve
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setCompleteTarget(task)}
                        className="rounded bg-light-primary text-light-on-primary px-3 py-1 font-label text-label-sm hover:opacity-90"
                      >
                        Mark Complete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination
            totalItems={filtered.length}
            currentPage={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="tasks"
          />
        </div>
      </div>

      <Modal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title="Assign Housekeeping Task"
        subtitle="Dispatch work order via operations-service"
      >
        <form onSubmit={handleAddTask} className="flex flex-col gap-gutter-md">
          <div className="grid grid-cols-2 gap-gutter-sm">
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Room</span>
              <RoomPicker
                required
                value={newRoom}
                onChange={(num, rm) => {
                  setNewRoom(num);
                  if (rm?.type) setNewRoomType(rm.type);
                }}
                placeholder="Search room #..."
              />
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Room Type
              </span>
              <input
                value={newRoomType}
                onChange={(e) => setNewRoomType(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Task Type</span>
            <input
              required
              value={newTaskType}
              onChange={(e) => setNewTaskType(e.target.value)}
              className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Priority
              </span>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as HousekeepingTask["priority"])}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-on-surface"
              >
                <option value="High">High</option>
                <option value="Normal">Normal</option>
                <option value="Urgent">Urgent</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Assigned Staff
              </span>
              <select
                value={newAssignee}
                onChange={(e) => setNewAssignee(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-on-surface"
              >
                <option value="Elena R.">Elena R.</option>
                <option value="Marco T.">Marco T.</option>
                <option value="Sofia L.">Sofia L.</option>
                <option value="">Unassigned</option>
              </select>
            </label>
          </div>
          <div className="flex justify-end gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => setAssignModalOpen(false)}
              className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90"
            >
              Dispatch Task
            </button>
          </div>
        </form>
      </Modal>
      {amenityLogs.length > 0 && (
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 space-y-2">
          <h3 className="font-headline text-title-sm text-light-on-surface">
            Recent Room Amenity &amp; Minibar Restock Audit ({amenityLogs.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {amenityLogs.slice(0, 12).map((a) => (
              <span
                key={a.id}
                className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-2.5 py-1 text-xs"
              >
                <strong>RM {a.roomNumber}</strong>: {a.qtyUsed}× {a.itemName}
              </span>
            ))}
          </div>
        </div>
      )}
      <LinenLaundryPanel />
      <HousekeepingCompleteModal
        open={Boolean(completeTarget)}
        taskLabel={completeTarget ? `${completeTarget.id} · Room ${completeTarget.room}` : ""}
        onClose={() => setCompleteTarget(null)}
        onConfirm={async (payload) => {
          if (completeTarget) await handleMarkComplete(completeTarget.id, payload);
        }}
      />
    </>
  );
}
