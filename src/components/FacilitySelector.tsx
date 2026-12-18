"use client";

import React, { useState } from "react";
import { apiFetch } from "@/lib/api";
import { type FacilityItem } from "@/lib/accommodationTypes";

interface FacilitySelectorProps {
  allFacilities: FacilityItem[];
  mode: "type" | "unit";
  selectedIds: string[];
  inheritedIds?: string[];
  excludedIds?: string[];
  propertyId?: string;
  canManage: boolean;
  onChangeTypeIds?: (nextIds: string[]) => void;
  onChangeUnitOverrides?: (nextIncludeIds: string[], nextExcludeIds: string[]) => void;
  onFacilityCreated?: () => Promise<void> | void;
}

export function FacilitySelector({
  allFacilities,
  mode,
  selectedIds,
  inheritedIds = [],
  excludedIds = [],
  propertyId,
  canManage,
  onChangeTypeIds,
  onChangeUnitOverrides,
  onFacilityCreated,
}: FacilitySelectorProps) {
  const [customName, setCustomName] = useState("");
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const inheritedSet = new Set(inheritedIds);
  const excludedSet = new Set(excludedIds);
  const selectedSet = new Set(selectedIds);

  const handleToggleType = (fid: string) => {
    if (!onChangeTypeIds) return;
    const next = selectedSet.has(fid)
      ? selectedIds.filter((x) => x !== fid)
      : [...selectedIds, fid];
    onChangeTypeIds(next);
  };

  const handleToggleUnit = (fid: string) => {
    if (!onChangeUnitOverrides) return;
    const isInherited = inheritedSet.has(fid);
    const isExcluded = excludedSet.has(fid);
    const isExplicitInclude = selectedSet.has(fid) && !isInherited;

    let nextInclude = selectedIds.filter((x) => x !== fid && !inheritedSet.has(x));
    let nextExclude = excludedIds.filter((x) => x !== fid);

    if (isInherited) {
      if (isExcluded) {
        // Restore inherited facility
      } else {
        nextExclude = [...nextExclude, fid];
      }
    } else {
      if (!isExplicitInclude) {
        nextInclude = [...nextInclude, fid];
      }
    }
    onChangeUnitOverrides(nextInclude, nextExclude);
  };

  const handleAddCustom = async () => {
    const trimmed = customName.trim();
    if (trimmed.length < 2) return;
    setAdding(true);
    setErr(null);
    try {
      const created = await apiFetch<FacilityItem>("/facilities", {
        method: "POST",
        propertyId,
        body: JSON.stringify({
          propertyId,
          name: trimmed,
          category: "Custom",
          icon: "check",
        }),
      });
      setCustomName("");
      if (onFacilityCreated) await onFacilityCreated();
      if (mode === "type" && onChangeTypeIds && !selectedSet.has(created.id)) {
        onChangeTypeIds([...selectedIds, created.id]);
      } else if (mode === "unit" && onChangeUnitOverrides) {
        const cleanIncl = selectedIds.filter((x) => !inheritedSet.has(x));
        onChangeUnitOverrides([...cleanIncl, created.id], excludedIds);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to add custom facility");
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-2.5">
      {mode === "unit" && (
        <p className="text-[11px] text-light-on-surface-variant">
          Highlighted green tags are active. Click an inherited facility to exclude it for this specific unit, or click extra tags to add unit-specific facilities.
        </p>
      )}

      <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto p-1">
        {allFacilities.map((f) => {
          const isInherited = mode === "unit" && inheritedSet.has(f.id);
          const isExcluded = mode === "unit" && excludedSet.has(f.id);
          const isActive =
            mode === "type"
              ? selectedSet.has(f.id)
              : (isInherited && !isExcluded) || selectedSet.has(f.id);

          return (
            <button
              key={f.id}
              type="button"
              disabled={!canManage}
              onClick={() => (mode === "type" ? handleToggleType(f.id) : handleToggleUnit(f.id))}
              className={`rounded-full px-3 py-1 text-xs border transition-colors ${
                isExcluded
                  ? "border-light-error/40 bg-light-error-container/30 text-light-error line-through"
                  : isActive
                  ? "border-light-primary bg-light-primary-container text-light-on-primary-container font-semibold"
                  : "border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low"
              }`}
            >
              {isActive ? "✓ " : ""}
              {f.name}
              {isInherited && !isExcluded ? " (Type)" : ""}
              {isActive && !isInherited && mode === "unit" ? " (+Unit)" : ""}
            </button>
          );
        })}
      </div>

      {canManage && (
        <div className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleAddCustom();
              }
            }}
            placeholder="Add custom facility (e.g., Private Plunge Pool, Surf Rack)"
            className="flex-1 rounded border border-light-outline-variant px-2.5 py-1.5 text-xs"
          />
          <button
            type="button"
            disabled={adding || customName.trim().length < 2}
            onClick={handleAddCustom}
            className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-1.5 font-label text-xs hover:bg-light-surface-container-high disabled:opacity-50"
          >
            {adding ? "Adding..." : "+ Custom Facility"}
          </button>
        </div>
      )}
      {err && <p className="text-xs text-light-error">{err}</p>}
    </div>
  );
}
