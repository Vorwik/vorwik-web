"use client";

import React, { useMemo, useState } from "react";
import { INITIAL_STAFF, type StaffMember, type StaffRole } from "@/data/mockData";
import { useAppContext } from "@/components/AppShell";
import { useServiceData } from "@/components/BackendProvider";
import { Modal } from "@/components/Modal";
import { apiFetch } from "@/lib/api";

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
  const { globalSearch } = useAppContext();
  const {
    data: staff,
    setData: setStaff,
    isLive,
    reload,
  } = useServiceData<StaffMember[]>("/staff", INITIAL_STAFF);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);

  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<StaffRole>("Receptionist");
  const [inviteProps, setInviteProps] = useState("The Alder House");

  const [editRole, setEditRole] = useState<StaffRole>("Manager");
  const [editProps, setEditProps] = useState("The Alder House");

  const filtered = useMemo(() => {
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
    if (!inviteName.trim() || !inviteEmail.trim()) return;
    if (isLive) {
      await apiFetch("/staff/invite", {
        method: "POST",
        body: JSON.stringify({
          name: inviteName.trim(),
          email: inviteEmail.trim(),
          role: inviteRole,
          properties: inviteProps,
        }),
      });
      await reload();
    } else {
      const created: StaffMember = {
        id: `ST-0${staff.length + 1}`,
        name: inviteName.trim(),
        email: inviteEmail.trim(),
        role: inviteRole,
        properties: inviteProps,
        lastActive: "Invited",
        status: "Invited",
      };
      setStaff([...staff, created]);
    }
    setInviteName("");
    setInviteEmail("");
    setInviteOpen(false);
  };

  const handleOpenEdit = (member: StaffMember) => {
    setEditingMember(member);
    setEditRole(member.role);
    setEditProps(member.properties);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    if (isLive) {
      await apiFetch(`/staff/${editingMember.id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role: editRole, properties: editProps }),
      });
      await reload();
    } else {
      setStaff((prev) =>
        prev.map((m) =>
          m.id === editingMember.id ? { ...m, role: editRole, properties: editProps } : m
        )
      );
    }
    setEditingMember(null);
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Staff &amp; Role Permissions
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage property access across Owner, Administrator, Manager, Receptionist,
            Housekeeping, and Accountant roles
          </p>
        </div>
        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          className="inline-flex items-center gap-gutter-sm rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            person_add
          </span>
          <span>Invite Staff Member</span>
        </button>
      </div>

      {/* Staff Directory Table */}
      <div className="w-full overflow-x-auto rounded-md bg-light-surface-container-lowest border border-light-outline-variant">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
              <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                Staff Member
              </th>
              <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                Role
              </th>
              <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                Properties
              </th>
              <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                Last Active
              </th>
              <th scope="col" className="px-gutter-md py-3 font-label text-label-sm uppercase text-light-on-surface-variant">
                Status
              </th>
              <th scope="col" className="px-gutter-md py-3 text-right font-label text-label-sm uppercase text-light-on-surface-variant">
                Access
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {filtered.map((member) => (
              <tr key={member.id} className="hover:bg-light-surface-container-low/60">
                <td className="px-gutter-md py-3 font-body text-body-md text-light-on-surface">
                  {member.name}
                  <br />
                  <span className="text-body-sm text-light-on-surface-variant">
                    {member.email}
                  </span>
                </td>
                <td className="px-gutter-md py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${roleBadge(
                      member.role
                    )}`}
                  >
                    {member.role}
                  </span>
                </td>
                <td className="px-gutter-md py-3 font-body text-body-sm text-light-on-surface-variant">
                  {member.properties}
                </td>
                <td className="px-gutter-md py-3 font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  {member.lastActive}
                </td>
                <td className="px-gutter-md py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${
                      member.status === "Active"
                        ? "bg-success-container text-on-success-container"
                        : "bg-warning-container text-on-warning-container"
                    }`}
                  >
                    {member.status}
                  </span>
                </td>
                <td className="px-gutter-md py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(member)}
                    className="font-label text-label-sm text-light-primary hover:underline"
                  >
                    Edit Role
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Invite Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite Staff Member"
        subtitle="Audited RBAC invitation via identity-service"
      >
        <form onSubmit={handleInvite} className="flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Full Name
              </span>
              <input
                required
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="e.g. Clara Meier"
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Work Email
              </span>
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="clara@alderhouse.ch"
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Role</span>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as StaffRole)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-on-surface"
              >
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Property Scope
              </span>
              <select
                value={inviteProps}
                onChange={(e) => setInviteProps(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-on-surface"
              >
                <option>The Alder House</option>
                <option>Maison Solis</option>
                <option>All Properties (3)</option>
              </select>
            </label>
          </div>
          <div className="flex justify-end gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90"
            >
              Send Invite
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Role Modal */}
      <Modal
        open={Boolean(editingMember)}
        onClose={() => setEditingMember(null)}
        title={`Edit Role — ${editingMember?.name ?? ""}`}
        subtitle={editingMember?.email}
      >
        <form onSubmit={handleSaveEdit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Role</span>
            <select
              value={editRole}
              onChange={(e) => setEditRole(e.target.value as StaffRole)}
              className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-on-surface"
            >
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Property Scope
            </span>
            <select
              value={editProps}
              onChange={(e) => setEditProps(e.target.value)}
              className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-sm text-light-on-surface"
            >
              <option>The Alder House</option>
              <option>Maison Solis</option>
              <option>All Properties (3)</option>
            </select>
          </label>
          <div className="flex justify-end gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => setEditingMember(null)}
              className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90"
            >
              Save Role
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
