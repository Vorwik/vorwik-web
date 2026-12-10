"use client";

import React, { useMemo, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend, useServiceData } from "@/components/BackendProvider";
import { Modal } from "@/components/Modal";
import { StaffRosterPanel } from "@/components/StaffRosterPanel";
import { apiFetch } from "@/lib/api";

type StaffRole = "Owner" | "Administrator" | "Manager" | "Receptionist" | "Housekeeping" | "Accountant";

interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  properties: string;
  lastActive: string;
  status: string;
  isActive?: boolean;
}

interface AuditLogEntry {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityRef: string;
  metadata: Record<string, unknown>;
  reason: string;
  ipAddress: string;
  createdAt: string;
}

const ALL_ROLES: StaffRole[] = [
  "Owner",
  "Administrator",
  "Manager",
  "Receptionist",
  "Housekeeping",
  "Accountant",
];

function roleBadge(role: StaffRole) {
  switch (role) {
    case "Owner":
    case "Administrator":
      return "bg-light-primary-container text-light-on-primary-container";
    case "Manager":
    case "Accountant":
      return "bg-light-secondary-container text-light-on-secondary-container";
    default:
      return "bg-light-surface-container-high text-light-on-surface";
  }
}

export default function StaffPage() {
  const { globalSearch, selectedProperty } = useAppContext();
  const { hasPermission, properties } = useBackend();
  const canManage = hasPermission("staff:manage");
  const canAudit = hasPermission("audit:read");

  const { data: staff, loading, reload } = useServiceData<StaffMember[]>("/staff", []);
  const { data: auditLogs, reload: reloadAudit } = useServiceData<AuditLogEntry[]>(
    canAudit ? "/audit-logs?limit=80" : "/staff",
    []
  );

  const [tab, setTab] = useState<"staff" | "roster" | "audit">("staff");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);
  const [generatedInvite, setGeneratedInvite] = useState<{ name: string; email: string; url: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<StaffRole>("Receptionist");
  const [invitePropScope, setInvitePropScope] = useState<string>("all");

  const [editRole, setEditRole] = useState<StaffRole>("Manager");
  const [editProps, setEditProps] = useState("");

  const filteredStaff = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return staff;
    return staff.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q)
    );
  }, [staff, globalSearch]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const targetProp = properties.find((p) => p.uuid === invitePropScope);
      const res = await apiFetch<{ name: string; email: string; inviteUrl: string }>("/staff/invite", {
        method: "POST",
        body: JSON.stringify({
          name: inviteName.trim(),
          email: inviteEmail.trim(),
          role: inviteRole,
          properties: targetProp ? targetProp.name : `All Properties (${properties.length || 1})`,
          property_ids: targetProp ? [targetProp.uuid] : ["*"],
        }),
      });
      setGeneratedInvite({ name: res.name, email: res.email, url: res.inviteUrl });
      setInviteName("");
      setInviteEmail("");
      setInviteOpen(false);
      await Promise.all([reload(), canAudit ? reloadAudit() : Promise.resolve()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to invite staff");
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    setErrorMsg(null);
    try {
      await apiFetch(`/staff/${editingMember.id}/role`, {
        method: "PATCH",
        body: JSON.stringify({
          role: editRole,
          properties: editProps || selectedProperty.name,
        }),
      });
      setEditingMember(null);
      await Promise.all([reload(), canAudit ? reloadAudit() : Promise.resolve()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update role");
    }
  };

  const handleDeactivate = async (member: StaffMember) => {
    setErrorMsg(null);
    try {
      await apiFetch(`/staff/${member.id}/deactivate`, { method: "POST" });
      await Promise.all([reload(), canAudit ? reloadAudit() : Promise.resolve()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not deactivate staff member");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-sm text-light-on-surface">
            Staff, Roles & Immutable Audit Trail
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Control role-based access (RBAC), one-time staff invite links, and review security & financial audit logs.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md self-start"
          >
            + Invite Staff Member
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 border-b border-light-outline-variant pb-2">
        <button
          type="button"
          onClick={() => setTab("staff")}
          className={`px-4 py-2 rounded font-label text-label-md ${
            tab === "staff"
              ? "bg-light-primary-container text-light-on-primary-container"
              : "text-light-on-surface-variant hover:bg-light-surface-container-low"
          }`}
        >
          Team Members ({staff.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("roster")}
          className={`px-4 py-2 rounded font-label text-label-md ${
            tab === "roster"
              ? "bg-light-primary-container text-light-on-primary-container"
              : "text-light-on-surface-variant hover:bg-light-surface-container-low"
          }`}
        >
          Weekly Shift Roster
        </button>
        {canAudit && (
          <button
            type="button"
            onClick={() => setTab("audit")}
            className={`px-4 py-2 rounded font-label text-label-md ${
              tab === "audit"
                ? "bg-light-primary-container text-light-on-primary-container"
                : "text-light-on-surface-variant hover:bg-light-surface-container-low"
            }`}
          >
            Immutable Audit Log ({Array.isArray(auditLogs) ? auditLogs.length : 0})
          </button>
        )}
      </div>

      {generatedInvite && (
        <div className="rounded-lg border border-success/40 bg-success-container/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-label text-label-md text-light-on-surface">
              One-Time Activation Link Ready for {generatedInvite.name} ({generatedInvite.email})
            </div>
            <div className="font-mono text-mono-sm text-light-on-surface-variant truncate mt-0.5">
              {generatedInvite.url}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(generatedInvite.url)}
              className="rounded bg-light-primary text-light-on-primary px-3.5 py-1.5 font-label text-label-sm"
            >
              Copy Invite Link
            </button>
            <button
              type="button"
              onClick={() => setGeneratedInvite(null)}
              className="rounded border border-light-outline-variant px-2.5 py-1.5 text-label-sm"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded border border-light-error/40 bg-light-error-container/60 px-4 py-2.5 text-body-sm text-light-on-error-container">
          {errorMsg}
        </div>
      )}

      {tab === "roster" ? (
        <StaffRosterPanel />
      ) : tab === "staff" ? (
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-light-on-surface-variant">Loading team directory...</div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low text-label-sm font-label text-light-on-surface-variant">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Scope</th>
                  <th className="py-3 px-4">Status</th>
                  {canManage && <th className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant text-body-sm">
                {filteredStaff.map((m) => (
                  <tr key={m.id} className="hover:bg-light-surface-container-low/50">
                    <td className="py-3 px-4 font-mono text-mono-sm">{m.id}</td>
                    <td className="py-3 px-4">
                      <div className="font-label text-label-md text-light-on-surface">{m.name}</div>
                      <div className="text-light-on-surface-variant">{m.email}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`rounded px-2.5 py-1 font-label text-label-sm ${roleBadge(m.role)}`}>
                        {m.role}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-light-on-surface-variant">{m.properties}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-label text-label-sm ${
                          m.status === "Active"
                            ? "text-success"
                            : m.status === "Deactivated"
                            ? "text-light-error"
                            : "text-warning"
                        }`}
                      >
                        {m.status}
                      </span>
                    </td>
                    {canManage && (
                      <td className="py-3 px-4 text-right space-x-3">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMember(m);
                            setEditRole(m.role);
                            setEditProps(m.properties);
                          }}
                          className="font-label text-label-sm text-light-primary hover:underline"
                        >
                          Edit Role
                        </button>
                        {m.status !== "Deactivated" && m.role !== "Owner" && (
                          <button
                            type="button"
                            onClick={() => handleDeactivate(m)}
                            className="font-label text-label-sm text-light-error hover:underline"
                          >
                            Deactivate
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low text-label-sm font-label text-light-on-surface-variant">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Entity</th>
                <th className="py-3 px-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant text-body-sm">
              {Array.isArray(auditLogs) && auditLogs.length > 0 ? (
                auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-light-surface-container-low/50">
                    <td className="py-3 px-4 font-mono text-mono-sm whitespace-nowrap">
                      {log.createdAt ? new Date(log.createdAt).toLocaleString() : "-"}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-label text-label-sm">{log.actorEmail || "System"}</div>
                      <div className="text-light-on-surface-variant">{log.actorRole}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-mono-sm text-light-primary">{log.action}</td>
                    <td className="py-3 px-4 font-mono text-mono-sm">{log.entityRef}</td>
                    <td className="py-3 px-4 font-mono text-mono-sm text-light-on-surface-variant max-w-md truncate">
                      {log.reason ? `${log.reason} · ` : ""}
                      {JSON.stringify(log.metadata)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-light-on-surface-variant">
                    No audit events recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Invite Modal */}
      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite Staff Member">
        <form onSubmit={handleInvite} className="space-y-4">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Full Name</span>
            <input
              required
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="e.g. Nimal Silva"
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Work Email</span>
            <input
              required
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="nimal@yourhotel.com"
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Role (RBAC Scope)</span>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as StaffRole)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            >
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Property Access Scope</span>
            <select
              value={invitePropScope}
              onChange={(e) => setInvitePropScope(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            >
              <option value="all">All Organization Properties</option>
              {properties.map((p) => (
                <option key={p.uuid} value={p.uuid}>
                  {p.name} Only
                </option>
              ))}
            </select>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setInviteOpen(false)} className="rounded border border-light-outline-variant px-4 py-2 text-label-md">
              Cancel
            </button>
            <button type="submit" className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md">
              Generate One-Time Invite Link
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Role Modal */}
      <Modal open={!!editingMember} onClose={() => setEditingMember(null)} title={`Edit Role · ${editingMember?.name ?? ""}`}>
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Assigned Role</span>
            <select
              value={editRole}
              onChange={(e) => setEditRole(e.target.value as StaffRole)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            >
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Property Scope Label</span>
            <input
              value={editProps}
              onChange={(e) => setEditProps(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditingMember(null)} className="rounded border border-light-outline-variant px-4 py-2 text-label-md">
              Cancel
            </button>
            <button type="submit" className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md">
              Save Changes
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
