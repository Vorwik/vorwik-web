"use client";

import React, { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { useAppContext } from "@/components/AppShell";
import { useBackend } from "@/components/BackendProvider";
import { DiningBuffetPanel } from "@/components/DiningBuffetPanel";
import { GuestPicker } from "@/components/GuestPicker";
import { Modal } from "@/components/Modal";
import { Pagination } from "@/components/Pagination";
import { RoomPicker } from "@/components/RoomPicker";
import { apiFetch } from "@/lib/api";

interface AspectItem {
  id: string;
  aspect: string;
  sentiment: "positive" | "negative" | "neutral";
  score: number;
  confidence: number;
  evidenceSnippet: string;
  department: string;
  isHumanCorrected: boolean;
}

interface RecoveryTaskItem {
  id: string;
  code: string;
  propertyId?: string;
  propertyName?: string;
  feedbackId?: string;
  guestName?: string;
  rating?: number;
  comment?: string;
  department: string;
  aspect: string;
  complaintSlug: string;
  title: string;
  recommendedAction: string;
  roomNumber: string;
  priority: "low" | "medium" | "high" | "urgent";
  recurrenceCount: number;
  status: "open" | "in_progress" | "resolved" | "dismissed";
  assignedStaff: string;
  linkedHkCode: string;
  linkedMtCode: string;
  resolutionNotes: string;
  resolvedBy: string;
  resolvedAt: string | null;
  resolutionMinutes: number | null;
  createdAt: string | null;
}

interface ResponseDraftItem {
  id: string;
  language: string;
  tone: string;
  draftText: string;
  approvedText: string;
  status: "draft" | "approved";
  aiProvider: string;
  approvedBy: string;
  approvedAt: string | null;
  publishedChannel: string;
  createdAt: string | null;
}

interface ReviewItem {
  id: string;
  propertyId: string;
  propertyName: string;
  propertySlug: string;
  source: string;
  guestName: string;
  guestEmail: string;
  roomNumber: string;
  reservationCode: string;
  rating: number;
  comment: string;
  detectedLanguage: string;
  overallSentiment: "positive" | "negative" | "neutral" | "mixed";
  sentimentScore: number;
  confidence: number;
  needsHumanReview: boolean;
  topics: string[];
  positiveHighlights: string[];
  complaintSlugs: string[];
  aiProvider: string;
  aiModel: string;
  humanCorrected: boolean;
  correctedBy: string;
  correctionNote: string;
  anonymizedAt: string | null;
  createdAt: string | null;
  aspects: AspectItem[];
  recoveryTasks: RecoveryTaskItem[];
  responseDrafts: ResponseDraftItem[];
}

interface DashboardData {
  windowDays: number;
  summary: {
    totalReviews: number;
    avgRating: number;
    positiveRate: number;
    negativeRate: number;
    mixedRate: number;
    uncertainCount: number;
    openTasks: number;
    resolvedTasks: number;
    resolutionRate: number;
    avgResolutionMinutes: number;
    totalDrafts: number;
    approvedDrafts: number;
    responseApprovalRate: number;
  };
  sentimentTrends: Array<{
    day: string;
    total: number;
    positive: number;
    negative: number;
    mixed: number;
    avgRating: number;
  }>;
  aspectPerformance: Array<{
    aspect: string;
    mentions: number;
    positive: number;
    negative: number;
    neutral: number;
    avgScore: number;
  }>;
  departmentPerformance: Array<{
    department: string;
    total: number;
    open: number;
    resolved: number;
    avgResolutionMinutes: number;
  }>;
  recurringComplaints: Array<{
    slug: string;
    label: string;
    department: string;
    occurrences: number;
    topPriority: string;
  }>;
  positiveHighlights: Array<{ highlight: string; occurrences: number }>;
  propertyComparison: Array<{
    propertyId: string;
    propertyName: string;
    slug: string;
    totalReviews: number;
    avgRating: number;
    positiveRate: number;
    openTasks: number;
  }>;
  aiInsights: Array<{ severity: string; title: string; detail: string }>;
}

interface SourceConnectionItem {
  id: string;
  propertyName: string;
  provider: string;
  displayName: string;
  externalLocationId: string;
  authMode: string;
  status: string;
}

interface PrivacyPolicy {
  piiRetentionDays: number;
  autoAnonymizeGuest: boolean;
  requireHumanReply: boolean;
  allowAnonymousQr: boolean;
  privacyNotice: string;
}

type TabKey = "overview" | "reviews" | "recovery" | "dining" | "collect";

const SENTIMENT_BADGE: Record<string, string> = {
  positive: "bg-emerald-50 text-emerald-800 border-emerald-200",
  negative: "bg-red-50 text-red-800 border-red-200",
  mixed: "bg-amber-50 text-amber-800 border-amber-200",
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
};

const PRIORITY_BADGE: Record<string, string> = {
  urgent: "bg-red-600 text-white",
  high: "bg-amber-500 text-white",
  medium: "bg-sky-600 text-white",
  low: "bg-slate-500 text-white",
};

export default function ReputationIntelligencePage() {
  const { selectedProperty, openSalesModal } = useAppContext();
  const { hasFeature, hasPermission } = useBackend();
  const allowed = hasFeature("reputation_intelligence");
  const canManage = hasPermission("property:manage");

  const [tab, setTab] = useState<TabKey>("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [tasks, setTasks] = useState<RecoveryTaskItem[]>([]);
  const [sources, setSources] = useState<SourceConnectionItem[]>([]);
  const [privacy, setPrivacy] = useState<PrivacyPolicy | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  // Filters
  const [sentimentFilter, setSentimentFilter] = useState("");
  const [aspectFilter, setAspectFilter] = useState("");
  const [ratingFilter, setRatingFilter] = useState("");
  const [onlyUncertain, setOnlyUncertain] = useState(false);
  const [deptFilter, setDeptFilter] = useState("");
  const [taskStatusFilter, setTaskStatusFilter] = useState("");
  const [revPage, setRevPage] = useState(1);
  const [revPageSize, setRevPageSize] = useState(10);
  const [taskPage, setTaskPage] = useState(1);
  const [taskPageSize, setTaskPageSize] = useState(10);

  // Modals
  const [manualOpen, setManualOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importMode, setImportMode] = useState<"guided" | "paste">("guided");
  const [importRows, setImportRows] = useState<
    Array<{ id: string; guestName: string; rating: number; source: string; comment: string }>
  >([{ id: "row-1", guestName: "", rating: 5, source: "google_takeout_import", comment: "" }]);
  const [importText, setImportText] = useState("");
  const [importing, setImporting] = useState(false);
  const [mGuestName, setMGuestName] = useState("");
  const [mRoom, setMRoom] = useState("");
  const [mRating, setMRating] = useState(5);
  const [mComment, setMComment] = useState("");
  const [mSource, setMSource] = useState("manual_entry");

  const [correctReview, setCorrectReview] = useState<ReviewItem | null>(null);
  const [cSentiment, setCSentiment] = useState("neutral");
  const [cNote, setCNote] = useState("");

  const [replyReview, setReplyReview] = useState<ReviewItem | null>(null);
  const [replyDraftId, setReplyDraftId] = useState<string>("");
  const [replyText, setReplyText] = useState<string>("");

  const [resolveTask, setResolveTask] = useState<RecoveryTaskItem | null>(null);
  const [tStaff, setTStaff] = useState("");
  const [tStatus, setTStatus] = useState<"open" | "in_progress" | "resolved" | "dismissed">("resolved");
  const [tNotes, setTNotes] = useState("");

  // Source form
  const [srcProvider, setSrcProvider] = useState("google_business_api");
  const [srcName, setSrcName] = useState("");
  const [srcLocId, setSrcLocId] = useState("");

  const feedbackUrl =
    typeof window !== "undefined" && selectedProperty.slug
      ? `${window.location.origin}/feedback/${selectedProperty.slug}`
      : selectedProperty.slug
        ? `https://www.vorwik.com/feedback/${selectedProperty.slug}`
        : "";

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const loadAll = useCallback(async () => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const propQuery = selectedProperty.uuid ? `property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
      const revParams = new URLSearchParams();
      if (selectedProperty.uuid) revParams.set("property_id", selectedProperty.uuid);
      if (sentimentFilter) revParams.set("sentiment", sentimentFilter);
      if (aspectFilter) revParams.set("aspect", aspectFilter);
      if (ratingFilter) revParams.set("rating", ratingFilter);
      if (onlyUncertain) revParams.set("needs_review", "true");

      const taskParams = new URLSearchParams();
      if (selectedProperty.uuid) taskParams.set("property_id", selectedProperty.uuid);
      if (deptFilter) taskParams.set("department", deptFilter);
      if (taskStatusFilter) taskParams.set("status", taskStatusFilter);

      const [dashData, revData, taskData, srcData, privData] = await Promise.all([
        apiFetch<DashboardData>(`/reputation/dashboard?days=30${propQuery ? `&${propQuery}` : ""}`),
        apiFetch<ReviewItem[]>(`/reputation/reviews?${revParams.toString()}`),
        apiFetch<RecoveryTaskItem[]>(`/reputation/recovery-tasks?${taskParams.toString()}`),
        apiFetch<SourceConnectionItem[]>(`/reputation/sources`).catch(() => []),
        apiFetch<PrivacyPolicy>(`/reputation/privacy`).catch(() => null),
      ]);
      setDashboard(dashData);
      setReviews(revData);
      setTasks(taskData);
      setSources(srcData);
      if (privData) setPrivacy(privData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Reputation Intelligence data.");
    } finally {
      setLoading(false);
    }
  }, [allowed, selectedProperty.uuid, sentimentFilter, aspectFilter, ratingFilter, onlyUncertain, deptFilter, taskStatusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!feedbackUrl) return;
    QRCode.toDataURL(feedbackUrl, { width: 220, margin: 1, color: { dark: "#0d3b2e", light: "#ffffff" } })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [feedbackUrl]);

  if (!allowed) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold">
          Pro Plan Feature
        </div>
        <h1 className="text-2xl font-bold text-slate-900">VORWIK Reputation Intelligence</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Collect QR guest feedback in English, Sinhala, and Tamil, analyze 9 hotel aspects automatically,
          dispatch Housekeeping &amp; Maintenance recovery tasks, and approve AI-drafted guest responses.
        </p>
        <button
          type="button"
          onClick={() => openSalesModal("AI Reputation Intelligence & Review-to-Recovery Engine")}
          className="px-5 py-2.5 rounded-xl bg-[#0d3b2e] text-white text-sm font-semibold hover:bg-[#145240]"
        >
          Upgrade to Unlock Reputation AI
        </button>
      </div>
    );
  }

  async function submitManualReview(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/reputation/reviews", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || undefined,
          source: mSource,
          guestName: mGuestName || "Direct Guest",
          roomNumber: mRoom,
          rating: mRating,
          comment: mComment,
          spawnOpsTickets: true,
        }),
      });
      setManualOpen(false);
      setMGuestName("");
      setMRoom("");
      setMComment("");
      notify("Review analyzed & recovery workflow updated.");
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save review.");
    }
  }

  async function submitBatchImport(e: React.FormEvent) {
    e.preventDefault();
    const parsed: Array<{ externalId: string; guestName: string; rating: number; comment: string }> = [];
    let batchSource = "google_takeout_import";

    if (importMode === "guided") {
      importRows.forEach((row, idx) => {
        const cmt = row.comment.trim();
        if (!cmt) return;
        const gName = row.guestName.trim() || "Google Reviewer";
        const rat = Math.min(5, Math.max(1, Number(row.rating) || 5));
        if (idx === 0 && row.source) batchSource = row.source;
        parsed.push({
          externalId: `imp-${gName.toLowerCase().slice(0, 20)}-${rat}-${cmt.length}-${idx}`,
          guestName: gName,
          rating: rat,
          comment: cmt,
        });
      });
      if (parsed.length === 0) {
        setError("Please enter at least one review comment.");
        return;
      }
    } else {
      const lines = importText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      lines.forEach((ln, idx) => {
        const parts = ln.includes("|") ? ln.split("|") : ln.split(",");
        if (parts.length >= 3) {
          const rat = Math.min(5, Math.max(1, Number(parts[1].trim()) || 5));
          const cmt = parts.slice(2).join(",").trim();
          parsed.push({
            externalId: `imp-${parts[0].trim().toLowerCase().slice(0, 20)}-${rat}-${cmt.length}-${idx}`,
            guestName: parts[0].trim() || "Google Reviewer",
            rating: rat,
            comment: cmt,
          });
        } else if (parts.length === 2) {
          const rat = Math.min(5, Math.max(1, Number(parts[0].trim()) || 5));
          parsed.push({
            externalId: `imp-g-${rat}-${parts[1].trim().length}-${idx}`,
            guestName: "Google Reviewer",
            rating: rat,
            comment: parts[1].trim(),
          });
        }
      });
      if (parsed.length === 0) {
        setError("Format each line as: Guest Name, Rating (1-5), Review Comment");
        return;
      }
    }
    setImporting(true);
    try {
      const res = await apiFetch<{ importedCount: number; skippedDuplicates: number; recoveryTasksCreated: number }>(
        "/reputation/reviews/import-batch",
        {
          method: "POST",
          body: JSON.stringify({
            propertyId: selectedProperty.uuid || undefined,
            source: batchSource,
            reviews: parsed,
          }),
        }
      );
      setImportOpen(false);
      setImportText("");
      setImportRows([{ id: `row-${Date.now()}`, guestName: "", rating: 5, source: "google_takeout_import", comment: "" }]);
      notify(
        `Imported ${res.importedCount} review(s), skipped ${res.skippedDuplicates} duplicate(s), created ${res.recoveryTasksCreated} recovery task(s).`
      );
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Batch import failed.");
    } finally {
      setImporting(false);
    }
  }

  async function submitCorrection(e: React.FormEvent) {
    e.preventDefault();
    if (!correctReview) return;
    try {
      await apiFetch(`/reputation/reviews/${correctReview.id}/correct`, {
        method: "PATCH",
        body: JSON.stringify({
          overallSentiment: cSentiment,
          needsHumanReview: false,
          correctionNote: cNote,
        }),
      });
      setCorrectReview(null);
      notify("Human classification correction saved & audited.");
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save correction.");
    }
  }

  async function submitApproveResponse(e: React.FormEvent) {
    e.preventDefault();
    if (!replyReview) return;
    try {
      let draftId = replyDraftId;
      if (!draftId) {
        const created = await apiFetch<{ id: string }>(`/reputation/reviews/${replyReview.id}/draft-response`, {
          method: "POST",
          body: JSON.stringify({ language: replyReview.detectedLanguage, customText: replyText }),
        });
        draftId = created.id;
      }
      await apiFetch(`/reputation/responses/${draftId}/approve`, {
        method: "POST",
        body: JSON.stringify({ approvedText: replyText, publishedChannel: "manual_copy" }),
      });
      setReplyReview(null);
      notify("Response approved & audited. Copy to send to guest.");
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval failed (Manager/Owner role required).");
    }
  }

  async function submitTaskUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!resolveTask) return;
    try {
      await apiFetch(`/reputation/recovery-tasks/${resolveTask.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: tStatus,
          assignedStaff: tStaff,
          resolutionNotes: tNotes,
        }),
      });
      setResolveTask(null);
      notify("Recovery task updated.");
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update task.");
    }
  }

  async function addSourceConnection(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/reputation/sources", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || undefined,
          provider: srcProvider,
          displayName: srcName,
          externalLocationId: srcLocId,
          authMode: "authorized_api",
        }),
      });
      setSrcName("");
      setSrcLocId("");
      notify("Authorized external review adapter registered.");
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add source.");
    }
  }

  async function savePrivacy(e: React.FormEvent) {
    e.preventDefault();
    if (!privacy) return;
    try {
      await apiFetch("/reputation/privacy", {
        method: "PUT",
        body: JSON.stringify(privacy),
      });
      notify("Privacy & retention policy updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update privacy policy.");
    }
  }

  async function runAnonymize() {
    try {
      const res = await apiFetch<{ anonymizedCount: number }>("/reputation/privacy/anonymize", {
        method: "POST",
        body: JSON.stringify({}),
      });
      notify(`Anonymized PII on ${res.anonymizedCount} expired review(s).`);
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Anonymization failed.");
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reputation Intelligence &amp; Recovery</h1>
          <p className="text-sm text-slate-500">
            Multilingual (EN / සිංහල / தமிழ்) aspect sentiment analysis, department recovery tasks &amp; human-approved responses.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Import Google Reviews
          </button>
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="px-4 py-2 rounded-xl bg-[#0d3b2e] hover:bg-[#145240] text-white text-sm font-semibold"
          >
            + Log Review
          </button>
          <button
            type="button"
            onClick={loadAll}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm font-medium text-emerald-900">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {(
          [
            ["overview", "Overview & Analytics"],
            ["reviews", `Reviews & Responses (${reviews.length})`],
            ["recovery", `Recovery Tasks (${tasks.filter((t) => t.status === "open" || t.status === "in_progress").length} open)`],
            ["dining", "Dining & Buffet AI"],
            ["collect", "Collect QR & Privacy"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
              tab === k
                ? "bg-[#0d3b2e] text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && !dashboard ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading Reputation Intelligence...</div>
      ) : null}

      {/* TAB 1: OVERVIEW & ANALYTICS */}
      {tab === "overview" && dashboard && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-semibold text-slate-500 uppercase">Avg Rating</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">
                {dashboard.summary.avgRating.toFixed(2)} <span className="text-amber-500 text-lg">★</span>
              </div>
              <div className="text-xs text-slate-500 mt-1">{dashboard.summary.totalReviews} reviews (30d)</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-semibold text-slate-500 uppercase">Positive Sentiment</div>
              <div className="text-2xl font-bold text-emerald-700 mt-1">{dashboard.summary.positiveRate}%</div>
              <div className="text-xs text-slate-500 mt-1">
                {dashboard.summary.mixedRate}% mixed · {dashboard.summary.negativeRate}% neg
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-semibold text-slate-500 uppercase">Open Recovery Tasks</div>
              <div className="text-2xl font-bold text-amber-700 mt-1">{dashboard.summary.openTasks}</div>
              <div className="text-xs text-slate-500 mt-1">
                {dashboard.summary.resolutionRate}% resolved ({dashboard.summary.resolvedTasks})
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-semibold text-slate-500 uppercase">Avg Resolution Time</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">
                {dashboard.summary.avgResolutionMinutes}m
              </div>
              <div className="text-xs text-slate-500 mt-1">From complaint to closure</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-semibold text-slate-500 uppercase">Response Approval</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">
                {dashboard.summary.responseApprovalRate}%
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {dashboard.summary.approvedDrafts}/{dashboard.summary.totalDrafts} human-approved
              </div>
            </div>
          </div>

          {/* AI Management Insights */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Actionable AI Management Insights</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {dashboard.aiInsights.map((ins, i) => (
                <div
                  key={i}
                  className={`rounded-xl border p-3.5 ${
                    ins.severity === "high"
                      ? "bg-red-50/70 border-red-200"
                      : ins.severity === "positive"
                        ? "bg-emerald-50/70 border-emerald-200"
                        : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <div className="text-sm font-bold text-slate-900">{ins.title}</div>
                  <p className="text-xs text-slate-600 mt-1">{ins.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Aspect Performance */}
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-base font-bold text-slate-900 mb-3">9-Aspect Sentiment Breakdown</h2>
              {dashboard.aspectPerformance.length === 0 ? (
                <p className="text-sm text-slate-500">No aspect mentions yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {dashboard.aspectPerformance.map((a) => {
                    const posPct = a.mentions ? Math.round((a.positive / a.mentions) * 100) : 0;
                    const negPct = a.mentions ? Math.round((a.negative / a.mentions) * 100) : 0;
                    return (
                      <div key={a.aspect} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold text-slate-700">
                          <span className="capitalize">{a.aspect.replace("_", " ")}</span>
                          <span>
                            {a.positive}+ / {a.negative}- ({a.mentions} mentions)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex">
                          <div className="bg-emerald-500 h-full" style={{ width: `${posPct}%` }} />
                          <div className="bg-red-500 h-full" style={{ width: `${negPct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Department Performance */}
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-base font-bold text-slate-900 mb-3">Department Recovery Performance</h2>
              {dashboard.departmentPerformance.length === 0 ? (
                <p className="text-sm text-slate-500">No recovery tasks logged in this window.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                      <th className="pb-2">Department</th>
                      <th className="pb-2">Open</th>
                      <th className="pb-2">Resolved</th>
                      <th className="pb-2">Avg SLA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dashboard.departmentPerformance.map((d) => (
                      <tr key={d.department}>
                        <td className="py-2 font-semibold capitalize text-slate-800">{d.department}</td>
                        <td className="py-2 text-amber-700 font-semibold">{d.open}</td>
                        <td className="py-2 text-emerald-700 font-semibold">{d.resolved}</td>
                        <td className="py-2 text-slate-600">{d.avgResolutionMinutes}m</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Recurring Complaints & Positive Highlights */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-base font-bold text-slate-900 mb-3">Recurring Complaints</h2>
              {dashboard.recurringComplaints.length === 0 ? (
                <p className="text-sm text-slate-500">No recurring complaints detected.</p>
              ) : (
                <div className="space-y-2">
                  {dashboard.recurringComplaints.map((c) => (
                    <div key={c.slug} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-800">{c.label}</div>
                        <div className="text-xs text-slate-500 capitalize">Dept: {c.department}</div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-red-100 text-red-800 text-xs font-bold">
                        {c.occurrences}x
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-base font-bold text-slate-900 mb-3">Top Positive Guest Experiences</h2>
              {dashboard.positiveHighlights.length === 0 ? (
                <p className="text-sm text-slate-500">No positive highlights extracted yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {dashboard.positiveHighlights.map((h) => (
                    <span
                      key={h.highlight}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900"
                    >
                      {h.highlight}
                      <span className="bg-emerald-700 text-white rounded-full px-1.5 py-0.5 text-[10px]">
                        {h.occurrences}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Multi-Property Comparison */}
          {dashboard.propertyComparison.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-base font-bold text-slate-900 mb-3">Property Reputation Comparison</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                      <th className="pb-2">Property</th>
                      <th className="pb-2">Reviews</th>
                      <th className="pb-2">Avg Rating</th>
                      <th className="pb-2">Positive %</th>
                      <th className="pb-2">Open Tasks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dashboard.propertyComparison.map((p) => (
                      <tr key={p.propertyId}>
                        <td className="py-2 font-semibold text-slate-900">{p.propertyName}</td>
                        <td className="py-2 text-slate-600">{p.totalReviews}</td>
                        <td className="py-2 font-semibold text-slate-800">{p.avgRating.toFixed(2)} ★</td>
                        <td className="py-2 text-emerald-700 font-semibold">{p.positiveRate}%</td>
                        <td className="py-2 text-amber-700 font-semibold">{p.openTasks}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REVIEWS & RESPONSES */}
      {tab === "reviews" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
            <select
              value={sentimentFilter}
              onChange={(e) => setSentimentFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="">All Sentiments</option>
              <option value="positive">Positive</option>
              <option value="mixed">Mixed</option>
              <option value="negative">Negative</option>
              <option value="neutral">Neutral</option>
            </select>
            <select
              value={aspectFilter}
              onChange={(e) => setAspectFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="">All Aspects</option>
              {["cleanliness", "staff", "food", "wifi", "room_comfort", "facilities", "location", "pricing", "service"].map(
                (a) => (
                  <option key={a} value={a}>
                    {a.replace("_", " ")}
                  </option>
                )
              )}
            </select>
            <select
              value={ratingFilter}
              onChange={(e) => setRatingFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="">All Ratings</option>
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={String(r)}>
                  {r} Stars
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer ml-auto">
              <input
                type="checkbox"
                checked={onlyUncertain}
                onChange={(e) => setOnlyUncertain(e.target.checked)}
              />
              <span>Needs Human Review Only</span>
            </label>
          </div>

          {reviews.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              No reviews match the current filters.
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.slice((revPage - 1) * revPageSize, revPage * revPageSize).map((rev) => {
                const latestDraft = rev.responseDrafts[0];
                return (
                  <div key={rev.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900">{rev.guestName}</span>
                          <span className="text-amber-500 font-bold text-sm">
                            {"★".repeat(rev.rating)}
                            <span className="text-slate-300">{"★".repeat(5 - rev.rating)}</span>
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-semibold border capitalize ${
                              SENTIMENT_BADGE[rev.overallSentiment] || SENTIMENT_BADGE.neutral
                            }`}
                          >
                            {rev.overallSentiment} ({Math.round(rev.confidence * 100)}%)
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-mono uppercase">
                            {rev.detectedLanguage}
                          </span>
                          {rev.needsHumanReview && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-semibold">
                              Needs Human Review
                            </span>
                          )}
                          {rev.humanCorrected && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-xs font-semibold">
                              Human Verified
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-1">
                          {rev.propertyName} · Source: {rev.source}
                          {rev.roomNumber ? ` · Room ${rev.roomNumber}` : ""}
                          {rev.reservationCode ? ` · Ref ${rev.reservationCode}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setCorrectReview(rev);
                            setCSentiment(rev.overallSentiment);
                            setCNote(rev.correctionNote || "");
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Verify / Correct AI
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyReview(rev);
                            setReplyDraftId(latestDraft?.id || "");
                            setReplyText(latestDraft?.approvedText || latestDraft?.draftText || "");
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#0d3b2e] text-white text-xs font-semibold hover:bg-[#145240]"
                        >
                          {latestDraft?.status === "approved" ? "View Approved Reply" : "Review & Approve Reply"}
                        </button>
                      </div>
                    </div>

                    <p className="text-sm text-slate-800 whitespace-pre-wrap">
                      {rev.comment || <em className="text-slate-400">Rating only — no written comment.</em>}
                    </p>

                    {rev.aspects.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {rev.aspects.map((a) => (
                          <span
                            key={a.id}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium border capitalize ${
                              SENTIMENT_BADGE[a.sentiment] || SENTIMENT_BADGE.neutral
                            }`}
                          >
                            {a.aspect.replace("_", " ")}: {a.sentiment}
                          </span>
                        ))}
                      </div>
                    )}

                    {latestDraft && (
                      <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-700">
                            {latestDraft.status === "approved"
                              ? `Approved Response (by ${latestDraft.approvedBy})`
                              : "AI Draft Response — Human Approval Required (Not Sent)"}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              latestDraft.status === "approved"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {latestDraft.status}
                          </span>
                        </div>
                        <p className="text-slate-600 line-clamp-2 whitespace-pre-line">
                          {latestDraft.approvedText || latestDraft.draftText}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
              {reviews.length > revPageSize && (
                <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                  <Pagination
                    totalItems={reviews.length}
                    currentPage={revPage}
                    pageSize={revPageSize}
                    onPageChange={setRevPage}
                    onPageSizeChange={setRevPageSize}
                    pageSizeOptions={[10, 20, 40]}
                    itemLabel="reviews"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: RECOVERY TASKS */}
      {tab === "recovery" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3">
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="">All Departments</option>
              {["housekeeping", "maintenance", "reception", "fnb", "management"].map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <select
              value={taskStatusFilter}
              onChange={(e) => setTaskStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="">All Statuses</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="dismissed">Dismissed</option>
            </select>
          </div>

          {tasks.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              No recovery tasks found.
            </div>
          ) : (
            <div className="space-y-3">
              {tasks.slice((taskPage - 1) * taskPageSize, taskPage * taskPageSize).map((t) => (
                <div key={t.id} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-slate-600">{t.code}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${PRIORITY_BADGE[t.priority] || PRIORITY_BADGE.medium}`}>
                        {t.priority}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold capitalize">
                        {t.department}
                      </span>
                      {t.roomNumber && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold">
                          Room {t.roomNumber}
                        </span>
                      )}
                      {t.linkedHkCode && (
                        <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 text-xs font-mono">
                          HK: {t.linkedHkCode}
                        </span>
                      )}
                      {t.linkedMtCode && (
                        <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-800 text-xs font-mono">
                          MT: {t.linkedMtCode}
                        </span>
                      )}
                      {t.recurrenceCount > 1 && (
                        <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 text-xs font-semibold">
                          Recurring ({t.recurrenceCount}x)
                        </span>
                      )}
                    </div>
                    <div className="font-bold text-slate-900 text-sm">{t.title}</div>
                    <p className="text-xs text-slate-600">{t.recommendedAction}</p>
                    <div className="text-xs text-slate-500">
                      Guest: {t.guestName} ({t.rating}★) · Assigned: {t.assignedStaff || "Unassigned"} · Status:{" "}
                      <strong className="capitalize">{t.status.replace("_", " ")}</strong>
                      {t.resolutionMinutes ? ` · Resolved in ${t.resolutionMinutes}m` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setResolveTask(t);
                      setTStaff(t.assignedStaff || "");
                      setTStatus(t.status === "open" ? "resolved" : t.status);
                      setTNotes(t.resolutionNotes || "");
                    }}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 shrink-0"
                  >
                    Assign / Resolve
                  </button>
                </div>
              ))}
              {tasks.length > taskPageSize && (
                <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                  <Pagination
                    totalItems={tasks.length}
                    currentPage={taskPage}
                    pageSize={taskPageSize}
                    onPageChange={setTaskPage}
                    onPageSizeChange={setTaskPageSize}
                    pageSizeOptions={[10, 20, 40]}
                    itemLabel="recovery tasks"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3B: DINING & BUFFET AI */}
      {tab === "dining" && (
        <DiningBuffetPanel
          propertyUuid={selectedProperty.uuid}
          propertyName={selectedProperty.name}
          propertySlug={selectedProperty.slug}
          onNotify={notify}
        />
      )}

      {/* TAB 4: COLLECT QR & PRIVACY */}
      {tab === "collect" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* QR Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Guest Feedback QR &amp; Direct Link</h2>
            <p className="text-xs text-slate-600">
              Place this QR code at reception, on key-card sleeves, or in rooms. Supports English, සිංහල, and தமிழ் with
              zero selective review gating.
            </p>
            {qrDataUrl && (
              <div className="flex flex-col items-center p-4 bg-[#f5faf7] border border-emerald-900/10 rounded-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrDataUrl} alt="Guest Feedback QR Code" className="w-48 h-48 rounded-lg" />
                <div className="text-sm font-bold text-[#0d3b2e] mt-2">{selectedProperty.name}</div>
                <div className="text-xs text-slate-500">Scan to share your stay feedback</div>
              </div>
            )}
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={feedbackUrl}
                className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-700"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(feedbackUrl);
                  notify("Feedback link copied to clipboard.");
                }}
                className="px-3.5 py-2 rounded-lg bg-[#0d3b2e] text-white text-xs font-semibold"
              >
                Copy Link
              </button>
            </div>
            {selectedProperty.slug && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="text-xs font-bold text-slate-800">In-Stay Pulse QR Link (Catch Issues Before Checkout)</div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={feedbackUrl.replace("/feedback/", "/pulse/")}
                    className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-700"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(feedbackUrl.replace("/feedback/", "/pulse/"));
                      notify("In-Stay Pulse link copied.");
                    }}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                  >
                    Copy Pulse
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Authorized External Sources */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Authorized External Review Sources</h2>
            <p className="text-xs text-slate-600">
              Connect official partner APIs only. VORWIK strictly prohibits unauthorized scraping or terms-of-service bypasses.
            </p>
            {canManage && (
              <form onSubmit={addSourceConnection} className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={srcProvider}
                    onChange={(e) => setSrcProvider(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="google_business_api">Google Business Profile API</option>
                    <option value="tripadvisor_partner_api">TripAdvisor Partner API</option>
                    <option value="booking_connectivity_api">Booking.com Connectivity API</option>
                    <option value="authorized_csv_import">Authorized CSV Export Import</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={srcName}
                    onChange={(e) => setSrcName(e.target.value)}
                    placeholder="Connection label"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={srcLocId}
                    onChange={(e) => setSrcLocId(e.target.value)}
                    placeholder="External Location / Property ID"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#0d3b2e] text-white text-xs font-semibold"
                  >
                    Register Adapter
                  </button>
                </div>
              </form>
            )}
            <div className="space-y-2">
              {sources.length === 0 ? (
                <p className="text-xs text-slate-500">No external review API adapters configured yet.</p>
              ) : (
                sources.map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs">
                    <div>
                      <div className="font-semibold text-slate-800">{s.displayName}</div>
                      <div className="text-slate-500">{s.provider} · {s.externalLocationId || "No ID"}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">
                      {s.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Guest Privacy & Retention Policy */}
          {privacy && (
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Guest Privacy &amp; Retention Policy</h2>
                  <p className="text-xs text-slate-500">
                    Control guest PII retention, anonymous QR submissions, and human-approval safeguards.
                  </p>
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={runAnonymize}
                    className="px-3.5 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100"
                  >
                    Anonymize Expired PII Now
                  </button>
                )}
              </div>
              <form onSubmit={savePrivacy} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">PII Retention (Days)</label>
                  <input
                    type="number"
                    min={30}
                    max={3650}
                    value={privacy.piiRetentionDays}
                    onChange={(e) => setPrivacy({ ...privacy, piiRetentionDays: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 text-sm text-slate-700 pt-5">
                  <input
                    type="checkbox"
                    checked={privacy.allowAnonymousQr}
                    onChange={(e) => setPrivacy({ ...privacy, allowAnonymousQr: e.target.checked })}
                  />
                  <span>Allow anonymous QR feedback</span>
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-700 pt-5">
                  <input type="checkbox" checked readOnly />
                  <span>Require human approval before reply (Locked ON)</span>
                </label>
                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Public Privacy Notice</label>
                  <textarea
                    rows={2}
                    value={privacy.privacyNotice}
                    onChange={(e) => setPrivacy({ ...privacy, privacyNotice: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                {canManage && (
                  <div className="md:col-span-3">
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-[#0d3b2e] text-white text-xs font-semibold"
                    >
                      Save Privacy Policy
                    </button>
                  </div>
                )}
              </form>
            </div>
          )}
        </div>
      )}

      {/* MODAL: Zero-Approval External Reviews Import */}
      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="Import Google &amp; External Reviews">
        <form onSubmit={submitBatchImport} className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-600">
              Add one or more external reviews using searchable guest profiles &amp; dropdowns — VORWIK runs multilingual AI analysis, creates recovery tasks, and drafts replies automatically.
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setImportMode("guided")}
              className={`rounded-md px-3 py-1 font-semibold transition-colors ${
                importMode === "guided" ? "bg-[#0d3b2e] text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Guided Form ({importRows.length})
            </button>
            <button
              type="button"
              onClick={() => setImportMode("paste")}
              className={`rounded-md px-3 py-1 font-semibold transition-colors ${
                importMode === "paste" ? "bg-[#0d3b2e] text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Bulk Paste (Optional)
            </button>
          </div>

          {importMode === "guided" ? (
            <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
              {importRows.map((row, idx) => (
                <div key={row.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-500">Review #{idx + 1}</span>
                    {importRows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setImportRows((prev) => prev.filter((r) => r.id !== row.id))}
                        className="text-xs font-semibold text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Guest Profile / Name</label>
                      <GuestPicker
                        compact
                        value={row.guestName}
                        onChange={(name) =>
                          setImportRows((prev) =>
                            prev.map((r) => (r.id === row.id ? { ...r, guestName: name } : r))
                          )
                        }
                        placeholder="Search guest or type name..."
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Rating</label>
                      <select
                        value={row.rating}
                        onChange={(e) =>
                          setImportRows((prev) =>
                            prev.map((r) => (r.id === row.id ? { ...r, rating: Number(e.target.value) } : r))
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      >
                        <option value={5}>★★★★★ (5)</option>
                        <option value={4}>★★★★☆ (4)</option>
                        <option value={3}>★★★☆☆ (3)</option>
                        <option value={2}>★★☆☆☆ (2)</option>
                        <option value={1}>★☆☆☆☆ (1)</option>
                      </select>
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Platform</label>
                      <select
                        value={row.source}
                        onChange={(e) =>
                          setImportRows((prev) =>
                            prev.map((r) => (r.id === row.id ? { ...r, source: e.target.value } : r))
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      >
                        <option value="google_takeout_import">Google Reviews</option>
                        <option value="tripadvisor_import">TripAdvisor</option>
                        <option value="booking_com_import">Booking.com</option>
                        <option value="direct_email">Direct / Email</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Review Comment</label>
                    <textarea
                      rows={2}
                      required
                      value={row.comment}
                      onChange={(e) =>
                        setImportRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, comment: e.target.value } : r))
                        )
                      }
                      placeholder="Paste or type what the guest wrote..."
                      className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
                    />
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setImportRows((prev) => [
                    ...prev,
                    { id: `row-${Date.now()}-${prev.length}`, guestName: "", rating: 5, source: "google_takeout_import", comment: "" },
                  ])
                }
                className="w-full rounded-lg border border-dashed border-slate-300 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                + Add Another Review
              </button>
            </div>
          ) : (
            <textarea
              rows={6}
              required
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={"Sarah M., 5, Spotless rooms and amazing Sri Lankan breakfast!\nDavid K., 2, Friendly staff but Wi-Fi was slow and bathroom smelled."}
              className="w-full rounded-lg border border-slate-300 p-3 text-xs font-mono"
            />
          )}

          <button
            type="submit"
            disabled={importing}
            className="w-full py-2.5 rounded-xl bg-[#0d3b2e] text-white text-sm font-semibold disabled:opacity-50"
          >
            {importing ? "Importing & Analyzing..." : `Import & Analyze (${importMode === "guided" ? importRows.filter((r) => r.comment.trim()).length : "Batch"})`}
          </button>
        </form>
      </Modal>

      {/* MODAL: Log Manual Review */}
      <Modal open={manualOpen} onClose={() => setManualOpen(false)} title="Log Guest Review Manually">
        <form onSubmit={submitManualReview} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Guest Name</label>
              <GuestPicker
                value={mGuestName}
                onChange={(name) => setMGuestName(name)}
                placeholder="Search guest profile or type name..."
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Room Number</label>
              <RoomPicker
                value={mRoom}
                onChange={(num) => setMRoom(num)}
                placeholder="Search room # (optional)..."
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Rating (1-5)</label>
              <select
                value={mRating}
                onChange={(e) => setMRating(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>
                    {r} Stars
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Source</label>
              <select
                value={mSource}
                onChange={(e) => setMSource(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="manual_entry">Front Desk / Manual</option>
                <option value="email_feedback">Guest Email</option>
                <option value="phone_followup">Phone Follow-Up</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Guest Comment (EN / සිංහල / தமிழ்)</label>
            <textarea
              rows={4}
              required
              value={mComment}
              onChange={(e) => setMComment(e.target.value)}
              placeholder="Paste or type guest feedback..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#0d3b2e] text-white text-sm font-semibold"
          >
            Analyze &amp; Save Review
          </button>
        </form>
      </Modal>

      {/* MODAL: Human Correction */}
      <Modal
        open={Boolean(correctReview)}
        onClose={() => setCorrectReview(null)}
        title="Verify or Correct AI Classification"
      >
        <form onSubmit={submitCorrection} className="space-y-4">
          <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg">{correctReview?.comment}</p>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Corrected Overall Sentiment</label>
            <select
              value={cSentiment}
              onChange={(e) => setCSentiment(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="positive">Positive</option>
              <option value="mixed">Mixed</option>
              <option value="neutral">Neutral</option>
              <option value="negative">Negative</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Audit Note</label>
            <input
              type="text"
              value={cNote}
              onChange={(e) => setCNote(e.target.value)}
              placeholder="Reason for adjustment..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#0d3b2e] text-white text-sm font-semibold"
          >
            Save Human Verification
          </button>
        </form>
      </Modal>

      {/* MODAL: Approve Guest Response */}
      <Modal
        open={Boolean(replyReview)}
        onClose={() => setReplyReview(null)}
        title="Review & Approve Guest Response"
      >
        <form onSubmit={submitApproveResponse} className="space-y-4">
          <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
            Human-in-the-loop safeguard: AI drafts are never sent automatically. Edit as needed and explicitly approve.
          </div>
          <textarea
            rows={7}
            required
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(replyText);
                notify("Response copied to clipboard.");
              }}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700"
            >
              Copy Text
            </button>
            <button
              type="submit"
              disabled={!canManage}
              className="flex-1 py-2.5 rounded-xl bg-[#0d3b2e] text-white text-sm font-semibold disabled:opacity-50"
            >
              {canManage ? "Approve Response (Audited)" : "Manager/Owner Role Required"}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Assign / Resolve Recovery Task */}
      <Modal
        open={Boolean(resolveTask)}
        onClose={() => setResolveTask(null)}
        title={`Update Recovery Task ${resolveTask?.code || ""}`}
      >
        <form onSubmit={submitTaskUpdate} className="space-y-4">
          <div className="text-xs text-slate-600">{resolveTask?.recommendedAction}</div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
            <select
              value={tStatus}
              onChange={(e) => setTStatus(e.target.value as "open" | "in_progress" | "resolved" | "dismissed")}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="dismissed">Dismissed</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Staff</label>
            <input
              type="text"
              value={tStaff}
              onChange={(e) => setTStaff(e.target.value)}
              placeholder="e.g. Kamal (Housekeeping Lead)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Resolution Notes</label>
            <textarea
              rows={3}
              value={tNotes}
              onChange={(e) => setTNotes(e.target.value)}
              placeholder="Action taken to resolve the guest issue..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#0d3b2e] text-white text-sm font-semibold"
          >
            Save Task Update
          </button>
        </form>
      </Modal>
    </div>
  );
}
