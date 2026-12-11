"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { API_BASE_URL, apiFetch } from "@/lib/api";

interface AutomationRule {
  id: string;
  name: string;
  triggerEvent: string;
  actionType: string;
  requiresApproval: boolean;
  isActive: boolean;
}

interface AutomationRun {
  id: string;
  ruleName: string;
  triggerEvent: string;
  entityRef: string;
  summary: string;
  status: string;
  executedBy: string;
  createdAt: string;
}

interface MigrationPreview {
  kind: string;
  headers: string[];
  suggestedMapping: Record<string, string>;
  totalRows: number;
  validCount: number;
  errorCount: number;
  errors: Array<{ line: number; error: string }>;
  preview: Array<Record<string, unknown>>;
}

export function MigrationAutomationPanel() {
  const { selectedProperty } = useAppContext();
  const propQuery = selectedProperty.uuid ? `property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";

  const [tab, setTab] = useState<"automations" | "migration" | "mcp">("automations");
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [runs, setRuns] = useState<AutomationRun[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Rule creation form
  const [rName, setRName] = useState("");
  const [rTrig, setRTrig] = useState("pre_arrival_24h");
  const [rAct, setRAct] = useState("queue_whatsapp");

  // CSV Migration Importer
  const [migKind, setMigKind] = useState<"guests" | "reservations">("guests");
  const [migPreset, setMigPreset] = useState("ezee");
  const [csvText, setCsvText] = useState(
    "Guest Name,Email,Mobile,City\nAnura Kumara,anura@example.com,+94771234567,Colombo"
  );
  const [preview, setPreview] = useState<MigrationPreview | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});

  // MCP Test
  const [mcpOutput, setMcpOutput] = useState<string>("");

  const loadAutomations = useCallback(async () => {
    try {
      const pq = propQuery ? `?${propQuery}` : "";
      const [rl, rn] = await Promise.all([
        apiFetch<AutomationRule[]>(`/automations/rules${pq}`),
        apiFetch<AutomationRun[]>(`/automations/runs${pq}`),
      ]);
      setRules(rl || []);
      setRuns(rn || []);
    } catch {
      /* ignore */
    }
  }, [propQuery]);

  useEffect(() => {
    void loadAutomations();
  }, [loadAutomations]);

  const handleEvaluate = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const pq = propQuery ? `?${propQuery}` : "";
      const res = await apiFetch<{ queued: number }>(`/automations/evaluate${pq}`, { method: "POST" });
      await loadAutomations();
      setNotice(`Evaluated live property triggers: ${res.queued} new item(s) queued for approval.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not evaluate automation rules");
    } finally {
      setBusy(false);
    }
  };

  const handleDecision = async (runId: string, decision: "approve" | "dismiss") => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/automations/runs/${runId}/decision`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      await loadAutomations();
      setNotice(decision === "approve" ? "Approved & logged action." : "Dismissed run.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision failed");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/automations/rules", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || null,
          name: rName.trim(),
          triggerEvent: rTrig,
          actionType: rAct,
          requiresApproval: true,
        }),
      });
      setRName("");
      await loadAutomations();
      setNotice("Saved automation rule.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save rule");
    } finally {
      setBusy(false);
    }
  };

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result || ""));
      setPreview(null);
    };
    reader.readAsText(f);
  };

  const handlePreviewCsv = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<MigrationPreview>("/migrations/preview", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || null,
          kind: migKind,
          preset: migPreset,
          csvText,
        }),
      });
      setPreview(res);
      setMapping(res.suggestedMapping || {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not parse CSV");
    } finally {
      setBusy(false);
    }
  };

  const handleCommitCsv = async () => {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ imported: number; skipped: number }>("/migrations/commit", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || null,
          kind: migKind,
          csvText,
          mapping,
        }),
      });
      setPreview(null);
      setNotice(`Imported ${res.imported} ${migKind} record(s) cleanly (${res.skipped} conflict/invalid skipped).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "CSV commit failed");
    } finally {
      setBusy(false);
    }
  };

  const handleTestMcp = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch("/mcp", {
        method: "POST",
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: "get_occupancy_summary", arguments: {} },
        }),
      });
      setMcpOutput(JSON.stringify(res, null, 2));
    } catch (err) {
      setError(err instanceof Error ? err.message : "MCP gateway call failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-title-md text-light-on-surface">
            Automation Rules, CSV Migration Importer &amp; Governed MCP Gateway
          </h2>
          <p className="text-body-sm text-light-on-surface-variant">
            Import legacy data from eZee/Cloudbeds, approve automated alerts, or connect Claude/ChatGPT to VORWIK MCP.
          </p>
        </div>

        <div className="inline-flex flex-wrap gap-1 rounded-lg bg-light-surface-container-low p-1 border border-light-outline-variant">
          {(
            [
              ["automations", `Automations (${runs.filter((r) => r.status === "pending_approval").length} pending)`],
              ["migration", "CSV Migration Importer"],
              ["mcp", "AI MCP Server"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-md font-label text-label-sm ${
                tab === id
                  ? "bg-light-primary text-light-on-primary"
                  : "text-light-on-surface-variant hover:text-light-on-surface"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-body-sm text-emerald-900">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded border border-light-error/40 bg-light-error-container/60 px-3 py-2 text-body-sm text-light-on-error-container">
          {error}
        </div>
      )}

      {tab === "automations" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-label text-label-md">Active Automation Rules</h3>
              <button
                type="button"
                disabled={busy}
                onClick={handleEvaluate}
                className="rounded bg-light-primary text-light-on-primary px-3 py-1 text-xs font-label"
              >
                Scan Triggers Now
              </button>
            </div>
            <div className="divide-y divide-light-outline-variant rounded-lg border border-light-outline-variant">
              {rules.map((rl) => (
                <div key={rl.id} className="p-3 text-xs flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-light-on-surface">{rl.name}</div>
                    <div className="font-mono text-[11px] text-light-on-surface-variant">
                      {rl.triggerEvent} → {rl.actionType}
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-100 text-emerald-900 px-2 py-0.5 text-[10px] font-label">
                    Approval Gate
                  </span>
                </div>
              ))}
            </div>
            <form onSubmit={handleCreateRule} className="rounded-lg bg-light-surface-container-low p-3 border border-light-outline-variant space-y-2">
              <div className="text-xs font-label">Add Custom Rule</div>
              <input
                required
                placeholder="Rule name"
                value={rName}
                onChange={(e) => setRName(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-white px-2.5 py-1.5 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <select value={rTrig} onChange={(e) => setRTrig(e.target.value)} className="rounded border border-light-outline-variant bg-white px-2 py-1.5 text-xs">
                  <option value="pre_arrival_24h">24h Pre-Arrival</option>
                  <option value="high_balance_alert">High Balance (&gt;$300)</option>
                  <option value="low_stock_alert">Kitchen Low Stock</option>
                  <option value="checkout_turnover">Checkout Turnover</option>
                </select>
                <select value={rAct} onChange={(e) => setRAct(e.target.value)} className="rounded border border-light-outline-variant bg-white px-2 py-1.5 text-xs">
                  <option value="queue_whatsapp">Queue WhatsApp</option>
                  <option value="notify_manager">Alert Duty Manager</option>
                  <option value="create_restock_alert">Restock Alert</option>
                  <option value="create_hk_task">Create HK Task</option>
                </select>
              </div>
              <button type="submit" disabled={busy} className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 text-xs font-label">
                + Save Rule
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <h3 className="font-label text-label-md">Manager Approval Queue ({runs.length})</h3>
            {runs.length === 0 ? (
              <p className="text-body-sm text-light-on-surface-variant py-4">
                Click &ldquo;Scan Triggers Now&rdquo; to detect upcoming arrivals, high balances, or low stock.
              </p>
            ) : (
              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {runs.map((run) => (
                  <div key={run.id} className="rounded-lg border border-light-outline-variant p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-semibold text-light-on-surface">{run.summary}</div>
                      <div className="text-[11px] text-light-on-surface-variant">
                        Rule: {run.ruleName} · Status: <strong>{run.status}</strong>
                      </div>
                    </div>
                    {run.status === "pending_approval" && (
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleDecision(run.id, "approve")}
                          className="rounded bg-emerald-700 text-white px-2.5 py-1 text-[11px] font-label"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDecision(run.id, "dismiss")}
                          className="rounded border border-light-outline-variant px-2.5 py-1 text-[11px]"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "migration" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Import Data Type</span>
              <select
                value={migKind}
                onChange={(e) => {
                  const k = e.target.value as "guests" | "reservations";
                  setMigKind(k);
                  setPreview(null);
                  setCsvText(
                    k === "guests"
                      ? "Guest Name,Email,Mobile,City\nAnura Kumara,anura@example.com,+94771234567,Colombo"
                      : "Guest Name,Email,Mobile,Room No,Arrival,Departure,Tariff,Source\nSilva Family,silva@example.com,+94771234567,RM 105,2026-12-20,2026-12-22,140,Booking.com"
                  );
                }}
                className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
              >
                <option value="guests">Guest CRM Profiles</option>
                <option value="reservations">Confirmed Reservations</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">PMS Source Preset</span>
              <select
                value={migPreset}
                onChange={(e) => setMigPreset(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm"
              >
                <option value="ezee">eZee Absolute / FrontDesk</option>
                <option value="cloudbeds">Cloudbeds CSV Export</option>
                <option value="booking">Booking.com Extranet CSV</option>
                <option value="custom">Generic CSV Auto-Map</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Upload .CSV File (or paste below)</span>
              <input type="file" accept=".csv,text/csv" onChange={handleCsvFile} className="text-xs py-1.5" />
            </label>
          </div>

          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setPreview(null);
            }}
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-low p-3 font-mono text-xs"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handlePreviewCsv}
              className="rounded border border-light-primary text-light-primary px-4 py-2 font-label text-label-sm"
            >
              1. Validate &amp; Preview Columns
            </button>
            {preview && preview.validCount > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={handleCommitCsv}
                className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm"
              >
                2. Import {preview.validCount} Valid Record(s)
              </button>
            )}
          </div>

          {preview && (
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 space-y-2 text-xs">
              <div>
                Parsed <strong>{preview.totalRows}</strong> row(s):{" "}
                <span className="text-emerald-800 font-semibold">{preview.validCount} valid</span>,{" "}
                <span className="text-red-700 font-semibold">{preview.errorCount} skipped</span>.
              </div>
              <pre className="max-h-36 overflow-auto rounded bg-white p-2 border border-light-outline-variant font-mono text-[11px]">
                {JSON.stringify(preview.preview.slice(0, 4), null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}

      {tab === "mcp" && (
        <div className="space-y-3 text-body-sm">
          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 space-y-2">
            <div className="font-label text-label-md">Governed AI MCP Server Endpoint (JSON-RPC 2.0)</div>
            <div className="font-mono text-xs bg-white border border-light-outline-variant rounded px-3 py-2">
              POST {API_BASE_URL}/mcp
            </div>
            <p className="text-xs text-light-on-surface-variant">
              Authenticate with any VORWIK Bearer JWT. Exposed tools (<code>get_occupancy_summary</code>,{" "}
              <code>get_housekeeping_queue</code>, <code>get_arrivals_departures</code>,{" "}
              <code>create_maintenance_ticket</code>) enforce your organization&apos;s PostgreSQL RLS and 7-role RBAC permissions.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={handleTestMcp}
              className="rounded bg-light-primary text-light-on-primary px-3.5 py-1.5 font-label text-label-sm"
            >
              Test Live MCP Tool (`get_occupancy_summary`)
            </button>
          </div>
          {mcpOutput && (
            <pre className="rounded-lg bg-slate-950 text-emerald-300 p-3 font-mono text-xs overflow-x-auto">
              {mcpOutput}
            </pre>
          )}
        </div>
      )}
    </section>
  );
}
