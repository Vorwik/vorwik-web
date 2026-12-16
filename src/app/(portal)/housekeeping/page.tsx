"use client";

import React, { useMemo, useState } from "react";
import { type HousekeepingTask } from "@/data/mockData";
import { useAppContext } from "@/components/AppShell";
import { useServiceData } from "@/components/BackendProvider";
import { HousekeepingCompleteModal, type AmenityUsedPayload } from "@/components/HousekeepingCompleteModal";
import { LinenLaundryPanel } from "@/components/LinenLaundryPanel";
import { Modal } from "@/components/Modal";
import { Pagination } from "@/components/Pagination";
import { RoomPicker } from "@/components/RoomPicker";
import { apiFetch } from "@/lib/api";

type TabKey = "all" | "cleaning" | "inspections" | "maintenance";

export default function HousekeepingPage() {
  const { globalSearch } = useAppContext();
  const {
    data: tasks,
    setData: setTasks,
    isLive,
    reload,
  } = useServiceData<HousekeepingTask[]>("/housekeeping", []);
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
      await Promise.all([reload(), reloadAmenities()]);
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
      await reload();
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
      await reload();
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
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 font-label text-label-sm ${
                        task.status === "Inspected"
                          ? "bg-success-container text-on-success-container"
                          : task.status === "Maintenance"
                          ? "bg-light-error-container text-light-on-error-container"
                          : "bg-warning-container text-on-warning-container"
                      }`}
                    >
                      {task.status}
                    </span>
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
