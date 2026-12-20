"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { apiFetch } from "@/lib/api";

export interface PasswordChecks {
  length: boolean;
  upper: boolean;
  lower: boolean;
  digit: boolean;
  symbol: boolean;
  allPassed: boolean;
}

export function evaluatePasswordStrength(password: string, minLength = 8): PasswordChecks {
  const length = password.length >= minLength;
  const upper = /[A-Z]/.test(password);
  const lower = /[a-z]/.test(password);
  const digit = /\d/.test(password);
  const symbol = /[^A-Za-z0-9]/.test(password);
  return { length, upper, lower, digit, symbol, allPassed: length && upper && lower && digit && symbol };
}

export function PasswordStrengthMeter({ password, minLength = 8 }: { password: string; minLength?: number }) {
  const checks = evaluatePasswordStrength(password, minLength);
  if (!password) return null;
  const items = [
    { ok: checks.length, label: `${minLength}+ chars` },
    { ok: checks.upper, label: "Uppercase" },
    { ok: checks.lower, label: "Lowercase" },
    { ok: checks.digit, label: "Number" },
    { ok: checks.symbol, label: "Symbol" },
  ];
  return (
    <div className="flex flex-wrap gap-1.5 pt-0.5">
      {items.map((it) => (
        <span
          key={it.label}
          className={`rounded px-2 py-0.5 font-mono text-[10px] border ${
            it.ok
              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
              : "border-light-outline-variant bg-light-surface-container text-light-on-surface-variant"
          }`}
        >
          {it.ok ? "✓" : "○"} {it.label}
        </span>
      ))}
    </div>
  );
}

export interface PermissionCatalogItem {
  key: string;
  label: string;
  group: string;
}

export interface RoleRecord {
  id: string;
  roleKey: string;
  displayName: string;
  description: string;
  permissions: string[];
  isBuiltIn: boolean;
  isCustomized: boolean;
  isActive: boolean;
}

export interface OrgSecurityPolicy {
  organizationId: string;
  minPasswordLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireDigit: boolean;
  requireSymbol: boolean;
  maxFailedLoginAttempts: number;
  lockoutMinutes: number;
  idleLogoutMinutes: number;
  requireAdmin2fa: boolean;
  allowKioskPin: boolean;
  updatedBy?: string;
  updatedAt?: string | null;
}

export function RolesPermissionsPanel({
  canManageRoles,
  onRolesChanged,
}: {
  canManageRoles: boolean;
  onRolesChanged?: (roles: RoleRecord[]) => void;
}) {
  const [catalog, setCatalog] = useState<PermissionCatalogItem[]>([]);
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [editPerms, setEditPerms] = useState<string[]>([]);
  const [editDesc, setEditDesc] = useState("");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newBaseRole, setNewBaseRole] = useState("Receptionist");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, rolesRes] = await Promise.all([
        apiFetch<{ permissions: PermissionCatalogItem[] }>("/security/permissions-catalog"),
        apiFetch<RoleRecord[]>("/roles"),
      ]);
      setCatalog(catRes.permissions || []);
      setRoles(rolesRes || []);
      onRolesChanged?.(rolesRes || []);
      setSelectedId((prev) => {
        if (prev && rolesRes.some((r) => r.id === prev)) return prev;
        return rolesRes[0]?.id ?? "";
      });
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Failed to load roles" });
    } finally {
      setLoading(false);
    }
  }, [onRolesChanged]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const selectedRole = useMemo(() => roles.find((r) => r.id === selectedId) ?? null, [roles, selectedId]);

  useEffect(() => {
    if (selectedRole) {
      setEditPerms(selectedRole.permissions || []);
      setEditDesc(selectedRole.description || "");
    }
  }, [selectedRole]);

  const groupedCatalog = useMemo(() => {
    const map = new Map<string, PermissionCatalogItem[]>();
    for (const p of catalog) {
      const g = p.group || "General";
      if (!map.has(g)) map.set(g, []);
      map.get(g)!.push(p);
    }
    return Array.from(map.entries());
  }, [catalog]);

  const togglePerm = (key: string) => {
    setEditPerms((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleSaveRole = async () => {
    if (!selectedRole) return;
    setSaving(true);
    setMsg(null);
    try {
      await apiFetch(`/roles/${encodeURIComponent(selectedRole.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          description: editDesc,
          permissions: editPerms,
        }),
      });
      setMsg({ type: "ok", text: `Saved permissions for ${selectedRole.displayName} (audited old → new).` });
      await loadAll();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Could not save role permissions" });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    setMsg(null);
    try {
      const basePerms = roles.find((r) => r.displayName === newBaseRole)?.permissions.filter((p) => p !== "*") ?? [];
      const created = await apiFetch<RoleRecord>("/roles", {
        method: "POST",
        body: JSON.stringify({
          displayName: newName.trim(),
          description: newDesc.trim() || `Custom resort role cloned from ${newBaseRole}`,
          baseRole: newBaseRole,
          permissions: basePerms,
        }),
      });
      setNewName("");
      setNewDesc("");
      setCreating(false);
      setSelectedId(created.id);
      setMsg({ type: "ok", text: `Created custom role "${created.displayName}".` });
      await loadAll();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Could not create role" });
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivateRole = async (role: RoleRecord) => {
    if (role.isBuiltIn) return;
    setSaving(true);
    setMsg(null);
    try {
      await apiFetch(`/roles/${encodeURIComponent(role.id)}`, { method: "DELETE" });
      setMsg({ type: "ok", text: `Deactivated custom role "${role.displayName}".` });
      await loadAll();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Could not deactivate role" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-light-on-surface-variant">Loading roles &amp; permissions...</div>;
  }

  const isOwnerRole = selectedRole?.displayName === "Owner";

  return (
    <div className="space-y-4">
      {msg && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-body-sm ${
            msg.type === "ok"
              ? "border-emerald-300 bg-emerald-50 text-emerald-950"
              : "border-light-error/40 bg-light-error-container/60 text-light-on-error-container"
          }`}
        >
          {msg.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-3 space-y-2">
          <div className="flex items-center justify-between px-1 pb-1 border-b border-light-outline-variant">
            <span className="font-label text-label-md text-light-on-surface">Hotel Roles ({roles.length})</span>
            {canManageRoles && (
              <button
                type="button"
                onClick={() => setCreating((v) => !v)}
                className="rounded bg-light-primary text-light-on-primary px-2.5 py-1 text-xs font-label"
              >
                {creating ? "Close" : "+ New Role"}
              </button>
            )}
          </div>

          {creating && canManageRoles && (
            <form onSubmit={handleCreateRole} className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 space-y-2">
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Role name (e.g. Night Auditor)"
                className="w-full rounded border border-light-outline-variant bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Short description"
                className="w-full rounded border border-light-outline-variant bg-white px-2.5 py-1.5 text-xs"
              />
              <label className="flex flex-col gap-1 text-[11px] text-light-on-surface-variant">
                Copy initial permissions from
                <select
                  value={newBaseRole}
                  onChange={(e) => setNewBaseRole(e.target.value)}
                  className="rounded border border-light-outline-variant bg-white px-2 py-1 text-xs text-light-on-surface"
                >
                  {roles
                    .filter((r) => r.displayName !== "Owner" && r.isActive)
                    .map((r) => (
                      <option key={r.id} value={r.displayName}>
                        {r.displayName}
                      </option>
                    ))}
                </select>
              </label>
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded bg-light-primary text-light-on-primary py-1.5 text-xs font-label disabled:opacity-60"
              >
                Create Custom Role
              </button>
            </form>
          )}

          <div className="space-y-1 max-h-[520px] overflow-y-auto pr-1">
            {roles.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedId(r.id)}
                className={`w-full text-left rounded-lg px-3 py-2 border transition-colors ${
                  selectedId === r.id
                    ? "border-light-primary bg-light-primary-container/25"
                    : "border-transparent hover:bg-light-surface-container-low"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-xs text-light-on-surface truncate">{r.displayName}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    {!r.isActive && (
                      <span className="rounded bg-rose-100 text-rose-800 px-1.5 py-0.5 text-[10px]">Inactive</span>
                    )}
                    {r.isCustomized && (
                      <span className="rounded bg-amber-100 text-amber-900 px-1.5 py-0.5 text-[10px]">
                        {r.isBuiltIn ? "Edited" : "Custom"}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-[11px] text-light-on-surface-variant mt-0.5">
                  {r.displayName === "Owner" ? "Full access (*)" : `${r.permissions.length} permissions`}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-4 space-y-4">
          {selectedRole ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-light-outline-variant pb-3">
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-headline text-title-md text-light-on-surface">{selectedRole.displayName}</h2>
                    <span className="rounded bg-light-surface-container px-2 py-0.5 font-mono text-[11px] text-light-on-surface-variant">
                      {selectedRole.isBuiltIn ? "Built-in Role" : "Custom Resort Role"}
                    </span>
                  </div>
                  <input
                    disabled={!canManageRoles || isOwnerRole}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-low px-2.5 py-1.5 text-xs disabled:opacity-70"
                  />
                </div>
                {canManageRoles && !isOwnerRole && (
                  <div className="flex items-center gap-2 shrink-0">
                    {!selectedRole.isBuiltIn && selectedRole.isActive && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleDeactivateRole(selectedRole)}
                        className="rounded border border-light-error/40 text-light-error px-3 py-1.5 text-xs font-label"
                      >
                        Deactivate
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveRole}
                      className="rounded bg-light-primary text-light-on-primary px-4 py-1.5 text-xs font-label disabled:opacity-60"
                    >
                      {saving ? "Saving..." : "Save Permissions"}
                    </button>
                  </div>
                )}
              </div>

              {isOwnerRole ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-body-sm text-emerald-950">
                  The <strong>Owner</strong> role always retains full unrestricted access (<code>*</code>) and cannot be locked out.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[460px] overflow-y-auto pr-1">
                  {groupedCatalog.map(([group, items]) => (
                    <div key={group} className="rounded-lg border border-light-outline-variant p-3 space-y-2">
                      <div className="font-label text-xs text-light-primary uppercase tracking-wider">{group}</div>
                      <div className="space-y-1.5">
                        {items.map((p) => {
                          const checked = editPerms.includes("*") || editPerms.includes(p.key);
                          return (
                            <label key={p.key} className="flex items-start gap-2 text-xs cursor-pointer">
                              <input
                                type="checkbox"
                                disabled={!canManageRoles || editPerms.includes("*")}
                                checked={checked}
                                onChange={() => togglePerm(p.key)}
                                className="mt-0.5 accent-light-primary"
                              />
                              <span>
                                <span className="font-medium text-light-on-surface">{p.label}</span>
                                <span className="block font-mono text-[10px] text-light-on-surface-variant">{p.key}</span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="p-6 text-center text-light-on-surface-variant">Select a role to view or customize permissions.</div>
          )}
        </div>
      </div>
    </div>
  );
}

export function SecurityAnd2faPanel({
  canEditPolicy,
  totpEnabled,
  isKioskUser,
  onPolicySaved,
  onTotpChanged,
}: {
  canEditPolicy: boolean;
  totpEnabled: boolean;
  isKioskUser: boolean;
  onPolicySaved?: (idleMinutes: number) => void;
  onTotpChanged?: (enabled: boolean) => void;
}) {
  const [policy, setPolicy] = useState<OrgSecurityPolicy | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [policyMsg, setPolicyMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // TOTP 2FA state
  const [setupSecret, setSetupSecret] = useState("");
  const [setupQrDataUrl, setSetupQrDataUrl] = useState("");
  const [enableCode, setEnableCode] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [disablePw, setDisablePw] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [mfaSaving, setMfaSaving] = useState(false);
  const [mfaMsg, setMfaMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    apiFetch<OrgSecurityPolicy>("/security/policy")
      .then((p) => setPolicy(p))
      .catch(() => {
        // leave null if unauthorized
      });
  }, []);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!policy) return;
    setSavingPolicy(true);
    setPolicyMsg(null);
    try {
      const updated = await apiFetch<OrgSecurityPolicy>("/security/policy", {
        method: "PUT",
        body: JSON.stringify({
          minPasswordLength: policy.minPasswordLength,
          requireUppercase: policy.requireUppercase,
          requireLowercase: policy.requireLowercase,
          requireDigit: policy.requireDigit,
          requireSymbol: policy.requireSymbol,
          maxFailedLoginAttempts: policy.maxFailedLoginAttempts,
          lockoutMinutes: policy.lockoutMinutes,
          idleLogoutMinutes: policy.idleLogoutMinutes,
          requireAdmin2fa: policy.requireAdmin2fa,
          allowKioskPin: policy.allowKioskPin,
        }),
      });
      setPolicy(updated);
      onPolicySaved?.(updated.idleLogoutMinutes);
      setPolicyMsg({ type: "ok", text: "Organization security policy updated and logged to audit trail." });
    } catch (err) {
      setPolicyMsg({ type: "err", text: err instanceof Error ? err.message : "Could not update policy" });
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwSaving(true);
    setPwMsg(null);
    try {
      await apiFetch("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setPwMsg({ type: "ok", text: "Password changed. Other refresh sessions were revoked." });
    } catch (err) {
      setPwMsg({ type: "err", text: err instanceof Error ? err.message : "Password change failed" });
    } finally {
      setPwSaving(false);
    }
  };

  const handleStart2faSetup = async () => {
    setMfaSaving(true);
    setMfaMsg(null);
    setBackupCodes([]);
    try {
      const res = await apiFetch<{ secret: string; otpauthUri: string }>("/auth/2fa/setup", { method: "POST" });
      setSetupSecret(res.secret);
      const dataUrl = await QRCode.toDataURL(res.otpauthUri, { width: 196, margin: 1 });
      setSetupQrDataUrl(dataUrl);
    } catch (err) {
      setMfaMsg({ type: "err", text: err instanceof Error ? err.message : "Could not start 2FA setup" });
    } finally {
      setMfaSaving(false);
    }
  };

  const handleEnable2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setMfaSaving(true);
    setMfaMsg(null);
    try {
      const res = await apiFetch<{ totpEnabled: boolean; backupCodes: string[] }>("/auth/2fa/enable", {
        method: "POST",
        body: JSON.stringify({ code: enableCode.trim() }),
      });
      setBackupCodes(res.backupCodes || []);
      setSetupSecret("");
      setSetupQrDataUrl("");
      setEnableCode("");
      onTotpChanged?.(true);
      setMfaMsg({ type: "ok", text: "Two-factor authentication enabled! Save your one-time recovery codes below." });
    } catch (err) {
      setMfaMsg({ type: "err", text: err instanceof Error ? err.message : "Invalid authenticator code" });
    } finally {
      setMfaSaving(false);
    }
  };

  const handleDisable2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setMfaSaving(true);
    setMfaMsg(null);
    try {
      await apiFetch("/auth/2fa/disable", {
        method: "POST",
        body: JSON.stringify({ password: disablePw, code: disableCode.trim() }),
      });
      setDisablePw("");
      setDisableCode("");
      onTotpChanged?.(false);
      setMfaMsg({ type: "ok", text: "Two-factor authentication disabled." });
    } catch (err) {
      setMfaMsg({ type: "err", text: err instanceof Error ? err.message : "Could not disable 2FA" });
    } finally {
      setMfaSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Organization Security Policy */}
      {policy && (
        <form
          onSubmit={handleSavePolicy}
          className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4 lg:col-span-2"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
            <div>
              <h2 className="font-headline text-title-md text-light-on-surface">Organization Security Policy</h2>
              <p className="text-xs text-light-on-surface-variant">
                Password rules, brute-force account lockout, idle session auto-logout, and admin 2FA policy.
              </p>
            </div>
            {canEditPolicy && (
              <button
                type="submit"
                disabled={savingPolicy}
                className="rounded bg-light-primary text-light-on-primary px-4 py-2 text-xs font-label disabled:opacity-60 self-start"
              >
                {savingPolicy ? "Saving..." : "Save Security Policy"}
              </button>
            )}
          </div>

          {policyMsg && (
            <div
              className={`rounded border px-3 py-2 text-xs ${
                policyMsg.type === "ok"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                  : "border-light-error/40 bg-light-error-container/60 text-light-on-error-container"
              }`}
            >
              {policyMsg.text}
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-label text-light-on-surface">Min Password Length</span>
              <input
                type="number"
                min={8}
                max={32}
                disabled={!canEditPolicy}
                value={policy.minPasswordLength}
                onChange={(e) => setPolicy({ ...policy, minPasswordLength: Number(e.target.value) })}
                className="rounded border border-light-outline-variant px-2.5 py-1.5 font-mono"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-label text-light-on-surface">Max Failed Logins</span>
              <input
                type="number"
                min={3}
                max={15}
                disabled={!canEditPolicy}
                value={policy.maxFailedLoginAttempts}
                onChange={(e) => setPolicy({ ...policy, maxFailedLoginAttempts: Number(e.target.value) })}
                className="rounded border border-light-outline-variant px-2.5 py-1.5 font-mono"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-label text-light-on-surface">Lockout Minutes</span>
              <input
                type="number"
                min={5}
                max={120}
                disabled={!canEditPolicy}
                value={policy.lockoutMinutes}
                onChange={(e) => setPolicy({ ...policy, lockoutMinutes: Number(e.target.value) })}
                className="rounded border border-light-outline-variant px-2.5 py-1.5 font-mono"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-label text-light-on-surface">Auto Logout (Idle Min)</span>
              <input
                type="number"
                min={5}
                max={240}
                disabled={!canEditPolicy}
                value={policy.idleLogoutMinutes}
                onChange={(e) => setPolicy({ ...policy, idleLogoutMinutes: Number(e.target.value) })}
                className="rounded border border-light-outline-variant px-2.5 py-1.5 font-mono"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-3 text-xs">
            {(
              [
                ["requireUppercase", "Require Uppercase"],
                ["requireLowercase", "Require Lowercase"],
                ["requireDigit", "Require Number"],
                ["requireSymbol", "Require Symbol"],
                ["requireAdmin2fa", "Recommend / Require Admin 2FA"],
                ["allowKioskPin", "Allow Kiosk PIN on Tablets"],
              ] as const
            ).map(([k, lbl]) => (
              <label
                key={k}
                className="inline-flex items-center gap-2 rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-1.5 cursor-pointer"
              >
                <input
                  type="checkbox"
                  disabled={!canEditPolicy}
                  checked={Boolean(policy[k])}
                  onChange={(e) => setPolicy({ ...policy, [k]: e.target.checked })}
                  className="accent-light-primary"
                />
                {lbl}
              </label>
            ))}
          </div>
        </form>
      )}

      {/* Self-service Change Password */}
      <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
        <div>
          <h3 className="font-headline text-title-sm text-light-on-surface">Change My Password</h3>
          <p className="text-xs text-light-on-surface-variant">
            Updating your password revokes other active refresh sessions immediately.
          </p>
        </div>
        {isKioskUser ? (
          <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            You are signed in with a shared-tablet Kiosk PIN. Ask your manager to reset your PIN on the Team Members tab.
          </div>
        ) : (
          <form onSubmit={handleChangePassword} className="space-y-3">
            {pwMsg && (
              <div
                className={`rounded border px-3 py-2 text-xs ${
                  pwMsg.type === "ok"
                    ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                    : "border-light-error/40 bg-light-error-container/60 text-light-on-error-container"
                }`}
              >
                {pwMsg.text}
              </div>
            )}
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-label">Current Password</span>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-label">New Strong Password</span>
              <input
                type="password"
                required
                minLength={policy?.minPasswordLength ?? 8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2"
              />
              <PasswordStrengthMeter password={newPassword} minLength={policy?.minPasswordLength ?? 8} />
            </label>
            <button
              type="submit"
              disabled={pwSaving}
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 text-xs font-label disabled:opacity-60"
            >
              {pwSaving ? "Updating..." : "Update Password"}
            </button>
          </form>
        )}
      </div>

      {/* TOTP Two-Factor Authentication */}
      <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-headline text-title-sm text-light-on-surface">Two-Factor Authentication (TOTP)</h3>
            <p className="text-xs text-light-on-surface-variant">
              Protect Admin, Manager &amp; Owner sign-ins with Google Authenticator or Authy.
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-label ${
              totpEnabled ? "bg-emerald-100 text-emerald-900" : "bg-light-surface-container text-light-on-surface-variant"
            }`}
          >
            {totpEnabled ? "ENABLED" : "OFF"}
          </span>
        </div>

        {mfaMsg && (
          <div
            className={`rounded border px-3 py-2 text-xs ${
              mfaMsg.type === "ok"
                ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                : "border-light-error/40 bg-light-error-container/60 text-light-on-error-container"
            }`}
          >
            {mfaMsg.text}
          </div>
        )}

        {backupCodes.length > 0 && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-2">
            <div className="text-xs font-label text-amber-950">One-Time Recovery Codes (Store Safely)</div>
            <div className="grid grid-cols-2 gap-1.5 font-mono text-xs text-amber-950">
              {backupCodes.map((c) => (
                <div key={c} className="rounded bg-white border border-amber-200 px-2 py-1 text-center">
                  {c}
                </div>
              ))}
            </div>
          </div>
        )}

        {isKioskUser ? (
          <div className="text-xs text-light-on-surface-variant">Kiosk PIN accounts do not use TOTP 2FA.</div>
        ) : !totpEnabled ? (
          setupSecret ? (
            <form onSubmit={handleEnable2fa} className="space-y-3">
              <div className="flex flex-col sm:flex-row items-center gap-4">
                {setupQrDataUrl && (
                  <img
                    src={setupQrDataUrl}
                    alt="Scan TOTP 2FA QR Code"
                    className="w-40 h-40 rounded-lg border border-light-outline-variant bg-white p-1"
                  />
                )}
                <div className="text-xs space-y-1.5">
                  <div className="font-label">Scan QR code with your authenticator app</div>
                  <div className="text-light-on-surface-variant">Or enter manual secret key:</div>
                  <code className="block rounded bg-light-surface-container px-2 py-1 font-mono text-[11px] break-all">
                    {setupSecret}
                  </code>
                </div>
              </div>
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-label">6-Digit Verification Code</span>
                <input
                  required
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  value={enableCode}
                  onChange={(e) => setEnableCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="rounded border border-light-outline-variant px-3 py-2 font-mono text-center text-lg tracking-[0.35em]"
                />
              </label>
              <button
                type="submit"
                disabled={mfaSaving || enableCode.length !== 6}
                className="rounded bg-light-primary text-light-on-primary px-4 py-2 text-xs font-label disabled:opacity-60"
              >
                {mfaSaving ? "Verifying..." : "Confirm & Enable 2FA"}
              </button>
            </form>
          ) : (
            <button
              type="button"
              disabled={mfaSaving}
              onClick={handleStart2faSetup}
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 text-xs font-label disabled:opacity-60"
            >
              {mfaSaving ? "Generating QR..." : "Set Up Two-Factor Authentication"}
            </button>
          )
        ) : (
          <form onSubmit={handleDisable2fa} className="space-y-3 border-t border-light-outline-variant pt-3">
            <div className="text-xs font-label text-light-error">Disable 2FA (requires password + live code)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="password"
                required
                placeholder="Current password"
                value={disablePw}
                onChange={(e) => setDisablePw(e.target.value)}
                className="rounded border border-light-outline-variant px-3 py-2 text-xs"
              />
              <input
                required
                inputMode="numeric"
                maxLength={6}
                placeholder="6-digit code"
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="rounded border border-light-outline-variant px-3 py-2 font-mono text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={mfaSaving}
              className="rounded border border-light-error/40 text-light-error px-4 py-2 text-xs font-label disabled:opacity-60"
            >
              {mfaSaving ? "Disabling..." : "Disable Two-Factor Authentication"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function AuditDiffCell({
  oldValues,
  newValues,
  reason,
  metadata,
}: {
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  reason?: string;
  metadata?: Record<string, unknown>;
}) {
  const cleanOld = oldValues && Object.keys(oldValues).length > 0 ? oldValues : null;
  const cleanNew = newValues && Object.keys(newValues).length > 0 ? newValues : null;
  const keys = Array.from(new Set([...(cleanOld ? Object.keys(cleanOld) : []), ...(cleanNew ? Object.keys(cleanNew) : [])]));

  return (
    <div className="space-y-1 max-w-lg">
      {reason && <div className="text-xs font-medium text-light-on-surface">{reason}</div>}
      {keys.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {keys.map((k) => {
            const ov = cleanOld?.[k];
            const nv = cleanNew?.[k];
            const fmt = (v: unknown) =>
              v === undefined || v === null ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v);
            return (
              <span
                key={k}
                className="inline-flex items-center gap-1 rounded border border-light-outline-variant bg-light-surface-container-low px-1.5 py-0.5 font-mono text-[10px]"
              >
                <span className="text-light-on-surface-variant">{k}:</span>
                <span className="line-through text-rose-700">{fmt(ov)}</span>
                <span className="text-light-on-surface-variant">→</span>
                <span className="font-semibold text-emerald-800">{fmt(nv)}</span>
              </span>
            );
          })}
        </div>
      ) : (
        <div className="font-mono text-[10px] text-light-on-surface-variant truncate">{JSON.stringify(metadata ?? {})}</div>
      )}
    </div>
  );
}
