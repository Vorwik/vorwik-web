"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useBackend, useServiceData } from "@/components/BackendProvider";
import { Modal } from "@/components/Modal";
import { StaffRosterPanel } from "@/components/StaffRosterPanel";
import {
  AuditDiffCell,
  RolesPermissionsPanel,
  SecurityAnd2faPanel,
  type RoleRecord,
} from "@/components/StaffSecurityPanels";
import { apiFetch } from "@/lib/api";

type StaffRole = string;

interface PrivilegeItem {
  key: string;
  label: string;
  description: string;
}

interface StaffPolicies {
  hotelAccessCode: string;
  allowEmailInvites: boolean;
  allowKioskPin: boolean;
  canTogglePolicies: boolean;
  canGrantAdminPrivileges: boolean;
  privilegeCatalog: PrivilegeItem[];
}

interface StaffMember {
  id: string;
  staffCode?: string;
  name: string;
  email: string;
  isKiosk?: boolean;
  authMode?: "email" | "kiosk_pin";
  role: StaffRole;
  privilegeKeys?: string[];
  properties: string;
  lastActive: string;
  status: string;
  isActive?: boolean;
  totpEnabled?: boolean;
  isLocked?: boolean;
  failedAttempts?: number;
}

interface AuditLogEntry {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityRef: string;
  metadata: Record<string, unknown>;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  reason: string;
  ipAddress: string;
  createdAt: string;
}

const ALL_ROLES: StaffRole[] = [
  "Owner",
  "Administrator",
  "General Manager",
  "Executive Staff",
  "Manager",
  "Finance Manager",
  "Department Manager",
  "F&B Manager",
  "Procurement / Inventory Manager",
  "Receptionist",
  "Waiter",
  "Kitchen / Chef",
  "Bartender",
  "Cashier",
  "Inventory Manager",
  "Housekeeping",
  "Maintenance",
  "Regular Staff",
  "Accountant",
];

const PRIVILEGE_SHORT_LABELS: Record<string, string> = {
  manage_staff: "+ Invite Staff",
  manage_property_rates: "+ Rates & Rooms",
  finance_refund_audit: "+ Refunds & Audit",
  frontdesk_override: "+ Room Override",
};

function roleBadge(role: StaffRole) {
  switch (role) {
    case "Owner":
    case "Administrator":
    case "Executive Staff":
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
  const { status: authStatus, user, hasPermission, properties, patchCurrentUser } = useBackend();
  const canManage = hasPermission("staff:manage");
  const canAudit = hasPermission("audit:read");
  const isOwnerOrAdmin = user?.role === "Owner" || user?.role === "Administrator" || user?.role === "Superadmin";
  const [customRoleNames, setCustomRoleNames] = useState<string[]>([]);

  const { data: staff, loading, reload } = useServiceData<StaffMember[]>("/staff", []);
  const [auditSearch, setAuditSearch] = useState("");
  const [auditPrefix, setAuditPrefix] = useState("");
  const auditEndpoint = useMemo(() => {
    if (!canAudit) return "/staff";
    const params = new URLSearchParams({ limit: "200" });
    if (auditPrefix) params.set("action_prefix", auditPrefix);
    if (auditSearch.trim()) params.set("search", auditSearch.trim());
    return `/audit-logs?${params.toString()}`;
  }, [canAudit, auditPrefix, auditSearch]);
  const { data: auditLogs, reload: reloadAudit } = useServiceData<AuditLogEntry[]>(auditEndpoint, []);

  const [policies, setPolicies] = useState<StaffPolicies | null>(null);
  const [policyEmailOn, setPolicyEmailOn] = useState(true);
  const [policyKioskOn, setPolicyKioskOn] = useState(true);
  const [policyHotelCode, setPolicyHotelCode] = useState("");
  const [policySaving, setPolicySaving] = useState(false);
  const [policyNotice, setPolicyNotice] = useState<string | null>(null);

  const loadPolicies = useCallback(async () => {
    if (authStatus !== "live") return;
    try {
      const p = await apiFetch<StaffPolicies>("/staff/policies");
      setPolicies(p);
      setPolicyEmailOn(p.allowEmailInvites);
      setPolicyKioskOn(p.allowKioskPin);
      setPolicyHotelCode(p.hotelAccessCode);
    } catch {
      // ignore if unauthorized
    }
  }, [authStatus]);

  useEffect(() => {
    loadPolicies();
  }, [loadPolicies]);

  const [tab, setTab] = useState<"staff" | "roles" | "roster" | "security" | "audit">("staff");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);
  const [generatedInvite, setGeneratedInvite] = useState<{
    name: string;
    email: string;
    url: string;
    alreadyRegistered?: boolean;
  } | null>(null);
  const [generatedKiosk, setGeneratedKiosk] = useState<{
    name: string;
    role: string;
    hotelAccessCode: string;
    staffCode: string;
    pin: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [inviteMode, setInviteMode] = useState<"email" | "kiosk_pin">("email");
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [invitePin, setInvitePin] = useState("");
  const [inviteRole, setInviteRole] = useState<StaffRole>("Receptionist");
  const [invitePropScope, setInvitePropScope] = useState<string>("all");
  const [invitePrivs, setInvitePrivs] = useState<string[]>([]);

  const [editRole, setEditRole] = useState<StaffRole>("Manager");
  const [editProps, setEditProps] = useState("");
  const [editPrivs, setEditPrivs] = useState<string[]>([]);

  const handleRolesChanged = useCallback((rolesList: RoleRecord[]) => {
    setCustomRoleNames(rolesList.filter((r) => !r.isBuiltIn && r.isActive).map((r) => r.displayName));
  }, []);

  const assignableRoles = useMemo(() => {
    const base = user?.role === "Owner" ? ALL_ROLES : ALL_ROLES.filter((r) => r !== "Owner" && r !== "Administrator");
    return Array.from(new Set([...base, ...customRoleNames]));
  }, [user?.role, customRoleNames]);

  const filteredStaff = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return staff;
    return staff.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q)
    );
  }, [staff, globalSearch]);

  const togglePriv = (list: string[], setList: React.Dispatch<React.SetStateAction<string[]>>, key: string) => {
    setList((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleSavePolicies = async () => {
    setErrorMsg(null);
    setPolicyNotice(null);
    setPolicySaving(true);
    try {
      const updated = await apiFetch<StaffPolicies>("/staff/policies", {
        method: "PUT",
        body: JSON.stringify({
          allowEmailInvites: policyEmailOn,
          allowKioskPin: policyKioskOn,
          hotelAccessCode: policyHotelCode.trim() || undefined,
        }),
      });
      setPolicies((prev) => (prev ? { ...prev, ...updated } : updated));
      setPolicyHotelCode(updated.hotelAccessCode);
      setPolicyNotice("Staff access policy saved.");
      if (!updated.allowEmailInvites && inviteMode === "email") setInviteMode("kiosk_pin");
      if (!updated.allowKioskPin && inviteMode === "kiosk_pin") setInviteMode("email");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save staff policy");
    } finally {
      setPolicySaving(false);
    }
  };

  const handleOpenInvite = () => {
    if (policies) {
      if (!policies.allowEmailInvites && policies.allowKioskPin) {
        setInviteMode("kiosk_pin");
      } else {
        setInviteMode("email");
      }
    }
    setInvitePrivs([]);
    setInvitePin("");
    setInviteOpen(true);
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setGeneratedInvite(null);
    setGeneratedKiosk(null);
    try {
      const targetProp = properties.find((p) => p.uuid === invitePropScope);
      const res = await apiFetch<{
        id: string;
        staffCode?: string;
        name: string;
        email: string;
        role: string;
        authMode?: string;
        inviteUrl?: string;
        alreadyRegistered?: boolean;
        kioskPin?: string;
        hotelAccessCode?: string;
      }>("/staff/invite", {
        method: "POST",
        body: JSON.stringify({
          name: inviteName.trim(),
          email: inviteMode === "email" ? inviteEmail.trim() : "",
          role: inviteRole,
          authMode: inviteMode,
          kioskPin: inviteMode === "kiosk_pin" ? invitePin.trim() : "",
          privilegeKeys: policies?.canGrantAdminPrivileges ? invitePrivs : [],
          properties: targetProp ? targetProp.name : `All Properties (${properties.length || 1})`,
          property_ids: targetProp ? [targetProp.uuid] : ["*"],
        }),
      });
      if (res.authMode === "kiosk_pin" && res.kioskPin) {
        setGeneratedKiosk({
          name: res.name,
          role: res.role,
          hotelAccessCode: res.hotelAccessCode || policies?.hotelAccessCode || "",
          staffCode: res.staffCode || res.id,
          pin: res.kioskPin,
        });
      } else if (res.inviteUrl) {
        setGeneratedInvite({
          name: res.name,
          email: res.email,
          url: res.inviteUrl,
          alreadyRegistered: res.alreadyRegistered,
        });
      }
      setInviteName("");
      setInviteEmail("");
      setInvitePin("");
      setInvitePrivs([]);
      setInviteOpen(false);
      await Promise.all([reload(), canAudit ? reloadAudit() : Promise.resolve()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to onboard staff member");
    }
  };

  const handleResetPin = async (member: StaffMember) => {
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ id: string; kioskPin: string }>(`/staff/${member.id}/reset-kiosk-pin`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setGeneratedKiosk({
        name: member.name,
        role: member.role,
        hotelAccessCode: policies?.hotelAccessCode || "",
        staffCode: member.id,
        pin: res.kioskPin,
      });
      await Promise.all([reload(), canAudit ? reloadAudit() : Promise.resolve()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to reset Kiosk PIN");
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
          privilegeKeys: policies?.canGrantAdminPrivileges ? editPrivs : undefined,
        }),
      });
      setEditingMember(null);
      await Promise.all([reload(), canAudit ? reloadAudit() : Promise.resolve()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update role");
    }
  };

  const handleUnlock = async (member: StaffMember) => {
    setErrorMsg(null);
    try {
      await apiFetch(`/staff/${member.id}/unlock`, { method: "POST" });
      await Promise.all([reload(), canAudit ? reloadAudit() : Promise.resolve()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not unlock staff account");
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
            Hybrid SaaS identity: invite existing or new VORWIK email accounts (multi-hotel) or issue instant Kiosk PINs without emails.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={handleOpenInvite}
            className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md self-start"
          >
            + Add Team Member
          </button>
        )}
      </div>

      {/* Owner Access Model Toggles */}
      {policies && (
        <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="font-label text-label-md text-light-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">
                admin_panel_settings
              </span>
              Hotel Staff Access Models
              {policies.hotelAccessCode && (
                <span className="rounded bg-light-surface-container px-2 py-0.5 font-mono text-xs text-light-primary">
                  Hotel Code: {policies.hotelAccessCode}
                </span>
              )}
            </div>
            <p className="text-xs text-light-on-surface-variant">
              Model 1 links managers &amp; executives across hotels via email. Model 2 creates email-free shift PIN logins for housekeeping, kitchen &amp; reception.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 rounded-lg border border-light-outline-variant px-3 py-1.5 text-xs font-label cursor-pointer bg-light-surface-container-low">
              <input
                type="checkbox"
                disabled={!policies.canTogglePolicies}
                checked={policyEmailOn}
                onChange={(e) => setPolicyEmailOn(e.target.checked)}
                className="accent-light-primary"
              />
              Model 1: Email Invites
            </label>
            <label className="inline-flex items-center gap-2 rounded-lg border border-light-outline-variant px-3 py-1.5 text-xs font-label cursor-pointer bg-light-surface-container-low">
              <input
                type="checkbox"
                disabled={!policies.canTogglePolicies}
                checked={policyKioskOn}
                onChange={(e) => setPolicyKioskOn(e.target.checked)}
                className="accent-light-primary"
              />
              Model 2: Staff Kiosk PIN (No Email)
            </label>
            {policies.canTogglePolicies && (
              <>
                <input
                  type="text"
                  value={policyHotelCode}
                  onChange={(e) => setPolicyHotelCode(e.target.value.toUpperCase())}
                  placeholder="HOTEL-CODE"
                  aria-label="Hotel Access Code"
                  className="w-32 rounded border border-light-outline-variant px-2.5 py-1.5 font-mono text-xs uppercase"
                />
                <button
                  type="button"
                  disabled={policySaving}
                  onClick={handleSavePolicies}
                  className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 font-label text-xs disabled:opacity-60"
                >
                  {policySaving ? "Saving..." : "Save Policy"}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {policyNotice && (
        <div className="rounded border border-emerald-300 bg-emerald-50 px-4 py-2 text-body-sm text-emerald-950">
          {policyNotice}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-b border-light-outline-variant pb-2">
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
          onClick={() => setTab("roles")}
          className={`px-4 py-2 rounded font-label text-label-md ${
            tab === "roles"
              ? "bg-light-primary-container text-light-on-primary-container"
              : "text-light-on-surface-variant hover:bg-light-surface-container-low"
          }`}
        >
          Roles &amp; Permissions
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
        <button
          type="button"
          onClick={() => setTab("security")}
          className={`px-4 py-2 rounded font-label text-label-md ${
            tab === "security"
              ? "bg-light-primary-container text-light-on-primary-container"
              : "text-light-on-surface-variant hover:bg-light-surface-container-low"
          }`}
        >
          Security &amp; 2FA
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
            <div className="font-label text-label-md text-light-on-surface flex items-center gap-2">
              Invite Link Ready for {generatedInvite.name} ({generatedInvite.email})
              {generatedInvite.alreadyRegistered && (
                <span className="rounded bg-emerald-100 text-emerald-900 px-2 py-0.5 text-[11px]">
                  Existing Account · Multi-Hotel Link
                </span>
              )}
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

      {generatedKiosk && (
        <div className="rounded-lg border border-light-primary/40 bg-emerald-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="font-label text-label-md text-light-on-surface">
              Staff Kiosk Credentials Ready · {generatedKiosk.name} ({generatedKiosk.role})
            </div>
            <div className="font-mono text-sm text-light-on-surface mt-1">
              Hotel Code: <strong>{generatedKiosk.hotelAccessCode}</strong> · Staff ID:{" "}
              <strong>{generatedKiosk.staffCode}</strong> · Shift PIN: <strong>{generatedKiosk.pin}</strong>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                navigator.clipboard?.writeText(
                  `VORWIK Kiosk Login\nHotel Code: ${generatedKiosk.hotelAccessCode}\nStaff ID: ${generatedKiosk.staffCode}\nShift PIN: ${generatedKiosk.pin}`
                )
              }
              className="rounded bg-light-primary text-light-on-primary px-3.5 py-1.5 font-label text-label-sm"
            >
              Copy Credentials
            </button>
            <button
              type="button"
              onClick={() => setGeneratedKiosk(null)}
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
      ) : tab === "roles" ? (
        <RolesPermissionsPanel canManageRoles={isOwnerOrAdmin} onRolesChanged={handleRolesChanged} />
      ) : tab === "security" ? (
        <SecurityAnd2faPanel
          canEditPolicy={isOwnerOrAdmin}
          totpEnabled={Boolean(user?.totpEnabled)}
          isKioskUser={Boolean(user?.is_kiosk)}
          onPolicySaved={(idleLogoutMinutes) => patchCurrentUser({ idleLogoutMinutes })}
          onTotpChanged={(totpEnabled) => patchCurrentUser({ totpEnabled })}
        />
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
                  <th className="py-3 px-4">Role &amp; Privileges</th>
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
                      {m.isKiosk ? (
                        <span className="inline-block mt-0.5 rounded bg-light-surface-container px-2 py-0.5 font-mono text-[11px] text-light-primary">
                          Kiosk PIN · No Email
                        </span>
                      ) : (
                        <div className="text-light-on-surface-variant">{m.email}</div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`rounded px-2.5 py-1 font-label text-label-sm ${roleBadge(m.role)}`}>
                          {m.role}
                        </span>
                        {(m.privilegeKeys ?? []).map((pk) => (
                          <span
                            key={pk}
                            className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] text-emerald-900"
                          >
                            {PRIVILEGE_SHORT_LABELS[pk] || pk}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-light-on-surface-variant">{m.properties}</td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap items-center gap-1.5">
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
                        {m.isLocked && (
                          <span className="rounded bg-rose-100 text-rose-800 px-1.5 py-0.5 font-mono text-[10px]">
                            LOCKED
                          </span>
                        )}
                        {m.totpEnabled && (
                          <span className="rounded bg-emerald-100 text-emerald-800 px-1.5 py-0.5 font-mono text-[10px]">
                            2FA
                          </span>
                        )}
                      </div>
                    </td>
                    {canManage && (
                      <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                        {m.isLocked && (
                          <button
                            type="button"
                            onClick={() => handleUnlock(m)}
                            className="font-label text-label-sm text-amber-800 hover:underline"
                          >
                            Unlock
                          </button>
                        )}
                        {m.isKiosk && m.status !== "Deactivated" && (
                          <button
                            type="button"
                            onClick={() => handleResetPin(m)}
                            className="font-label text-label-sm text-emerald-800 hover:underline"
                          >
                            Reset PIN
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMember(m);
                            setEditRole(m.role);
                            setEditProps(m.properties);
                            setEditPrivs(m.privilegeKeys ?? []);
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
        <div className="space-y-3">
          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <input
                type="search"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Search any action, actor, room/entity, or reason..."
                className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 text-xs min-w-[240px] flex-1 max-w-md"
              />
              <select
                aria-label="Filter audit logs by category"
                value={auditPrefix}
                onChange={(e) => setAuditPrefix(e.target.value)}
                className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 text-xs font-label"
              >
                <option value="">All System Events</option>
                <option value="auth.">Logins, Lockouts &amp; 2FA</option>
                <option value="role.">Roles &amp; Permissions</option>
                <option value="security.">Security Policy</option>
                <option value="billing.">Billing, Payments &amp; Discounts</option>
                <option value="fnb.">F&amp;B Menu &amp; Prices</option>
                <option value="expense">Expenses &amp; Cancellations</option>
                <option value="payroll">Payroll</option>
                <option value="maintenance.">Maintenance</option>
                <option value="room">Rooms, Status &amp; Blocks</option>
                <option value="housekeeping.">Housekeeping</option>
                <option value="frontdesk.">Front Desk &amp; Guests</option>
                <option value="reservation">Reservations</option>
                <option value="folio">Folios &amp; Voids</option>
                <option value="staff">Staff &amp; Unlock</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => void reloadAudit()}
              className="rounded border border-light-outline-variant px-3 py-1.5 text-xs font-label hover:bg-light-surface-container-low"
            >
              Refresh Audit Log
            </button>
          </div>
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
                    <td className="py-3 px-4">
                      <AuditDiffCell
                        oldValues={log.oldValues}
                        newValues={log.newValues}
                        reason={log.reason}
                        metadata={log.metadata}
                      />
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
        </div>
      )}

      {/* Invite / Add Team Member Modal */}
      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Add Team Member">
        <form onSubmit={handleInvite} className="space-y-4">
          {/* Model 1 vs Model 2 Mode Switcher */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={policies ? !policies.allowEmailInvites : false}
              onClick={() => setInviteMode("email")}
              className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors disabled:opacity-45 ${
                inviteMode === "email"
                  ? "border-light-primary bg-light-primary-container/25 font-semibold text-light-on-surface"
                  : "border-light-outline-variant text-light-on-surface-variant"
              }`}
            >
              <div>Model 1 · Email Invite</div>
              <div className="text-[11px] font-normal mt-0.5">Works for new or existing VORWIK accounts</div>
            </button>
            <button
              type="button"
              disabled={policies ? !policies.allowKioskPin : false}
              onClick={() => setInviteMode("kiosk_pin")}
              className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors disabled:opacity-45 ${
                inviteMode === "kiosk_pin"
                  ? "border-light-primary bg-light-primary-container/25 font-semibold text-light-on-surface"
                  : "border-light-outline-variant text-light-on-surface-variant"
              }`}
            >
              <div>Model 2 · Kiosk PIN</div>
              <div className="text-[11px] font-normal mt-0.5">No email needed (Staff ID + 4–6 digit PIN)</div>
            </button>
          </div>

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

          {inviteMode === "email" ? (
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Work or Personal Email</span>
              <input
                required
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="nimal@yourhotel.com (existing VORWIK accounts allowed)"
                className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
              />
            </label>
          ) : (
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">
                Shift Kiosk PIN (optional — leave blank to auto-generate)
              </span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={invitePin}
                onChange={(e) => setInvitePin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="4 to 6 digits (e.g. 4829)"
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-body-sm"
              />
            </label>
          )}

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Role (RBAC Scope)</span>
            <select
              value={inviteRole}
              onChange={(e) => {
                const nextRole = e.target.value as StaffRole;
                setInviteRole(nextRole);
                if (nextRole === "Executive Staff" && policies?.canGrantAdminPrivileges && invitePrivs.length === 0) {
                  setInvitePrivs(["manage_staff"]);
                }
              }}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            >
              {assignableRoles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>

          {policies?.canGrantAdminPrivileges && policies.privilegeCatalog?.length > 0 && (
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 space-y-2">
              <div className="font-label text-xs text-light-on-surface">
                Owner-Delegated Executive / Admin Privileges
              </div>
              <div className="space-y-1.5">
                {policies.privilegeCatalog.map((p) => (
                  <label key={p.key} className="flex items-start gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={invitePrivs.includes(p.key)}
                      onChange={() => togglePriv(invitePrivs, setInvitePrivs, p.key)}
                      className="mt-0.5 accent-light-primary"
                    />
                    <span>
                      <span className="font-semibold text-light-on-surface">{p.label}</span>
                      <span className="block text-[11px] text-light-on-surface-variant">{p.description}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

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
              {inviteMode === "kiosk_pin" ? "Create Kiosk Staff & Generate PIN" : "Generate Invite Link"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Role & Privileges Modal */}
      <Modal open={!!editingMember} onClose={() => setEditingMember(null)} title={`Edit Role · ${editingMember?.name ?? ""}`}>
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Assigned Role</span>
            <select
              value={editRole}
              onChange={(e) => setEditRole(e.target.value as StaffRole)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            >
              {assignableRoles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          {policies?.canGrantAdminPrivileges && policies.privilegeCatalog?.length > 0 && (
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 space-y-2">
              <div className="font-label text-xs text-light-on-surface">
                Owner-Delegated Executive / Admin Privileges
              </div>
              <div className="space-y-1.5">
                {policies.privilegeCatalog.map((p) => (
                  <label key={p.key} className="flex items-start gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editPrivs.includes(p.key)}
                      onChange={() => togglePriv(editPrivs, setEditPrivs, p.key)}
                      className="mt-0.5 accent-light-primary"
                    />
                    <span>
                      <span className="font-semibold text-light-on-surface">{p.label}</span>
                      <span className="block text-[11px] text-light-on-surface-variant">{p.description}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}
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
