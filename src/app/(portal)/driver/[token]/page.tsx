"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { API_BASE_URL } from "@/lib/api";
import { sanitizeExternalUrl } from "@/lib/html";

interface DriverJobPayload {
  id: string;
  hotelName: string;
  hotelCity: string;
  hotelMapUrl: string;
  roomNumber: string;
  guestName: string;
  partnerName: string;
  vehiclePlate: string;
  serviceCategory: string;
  itemName: string;
  pickupCode: string;
  pickupDetails: string;
  status: string;
  createdAt: string;
}

export default function DriverMagicJobPage() {
  const params = useParams<{ token: string }>();
  const token = String(params?.token || "").trim();

  const [job, setJob] = useState<DriverJobPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadJob = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/public/driver-job/${encodeURIComponent(token)}`);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.detail || "Job link unavailable");
      }
      setJob(body as DriverJobPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load job");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadJob();
  }, [loadJob]);

  const handleRespond = async (action: "accept" | "done") => {
    if (!token || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/public/driver-job/${encodeURIComponent(token)}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.detail || "Could not update job");
      }
      setNotice(
        action === "accept"
          ? "Job accepted! The hotel front desk sees your confirmation."
          : "Job marked completed! Thank you."
      );
      await loadJob();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F4F7F5] py-8 px-4">
      <div className="max-w-md mx-auto space-y-4">
        {loading ? (
          <div className="rounded-xl bg-white border border-black/10 p-8 text-center text-sm text-gray-600">
            Loading pickup details...
          </div>
        ) : error && !job ? (
          <div className="rounded-xl bg-white border border-red-200 p-8 text-center space-y-2">
            <h1 className="text-lg font-bold text-gray-900">Job Link Unavailable</h1>
            <p className="text-sm text-red-700">{error}</p>
          </div>
        ) : job ? (
          <div className="rounded-2xl bg-white border border-black/10 shadow-sm overflow-hidden">
            <header className="bg-[#066839] text-white p-5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] uppercase tracking-wider font-semibold opacity-85">
                  Hotel Partner Dispatch
                </span>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold uppercase">
                  {job.status}
                </span>
              </div>
              <h1 className="text-xl font-bold">{job.hotelName}</h1>
              {job.hotelCity && <p className="text-xs opacity-85">{job.hotelCity}</p>}
            </header>

            <div className="p-5 space-y-4">
              {notice && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
                  {notice}
                </div>
              )}
              {error && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                  {error}
                </div>
              )}

              <div className="rounded-xl bg-[#E8F5EE] border border-[#B7DEC8] p-4 text-center space-y-1">
                <div className="text-[11px] uppercase tracking-wider font-semibold text-[#066839]">
                  Say This Code to Guest
                </div>
                <div className="font-mono text-4xl font-extrabold tracking-widest text-[#102B1F]">
                  {job.pickupCode}
                </div>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500">Service</span>
                  <span className="font-semibold text-gray-900">{job.itemName}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500">Guest</span>
                  <span className="font-semibold text-gray-900">
                    {job.guestName} ({job.roomNumber})
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-500">Assigned Partner</span>
                  <span className="font-semibold text-gray-900">
                    {job.partnerName}
                    {job.vehiclePlate ? ` · ${job.vehiclePlate}` : ""}
                  </span>
                </div>
                {job.pickupDetails && (
                  <div className="py-1.5">
                    <div className="text-gray-500 text-xs mb-1">Pickup / Notes</div>
                    <div className="rounded-lg bg-gray-50 border border-gray-200 px-3 py-2 text-xs text-gray-800">
                      {job.pickupDetails}
                    </div>
                  </div>
                )}
              </div>

              {sanitizeExternalUrl(job.hotelMapUrl, "") && (
                <a
                  href={sanitizeExternalUrl(job.hotelMapUrl, "")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full text-center rounded-lg border border-gray-300 py-2.5 text-xs font-semibold text-gray-800 hover:bg-gray-50"
                >
                  Open Hotel Location in Maps ↗
                </a>
              )}

              {job.status === "done" ? (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-center text-xs font-semibold text-emerald-900">
                  ✓ Completed — synced to {job.hotelName} Front Desk
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    disabled={busy || job.status === "confirmed"}
                    onClick={() => handleRespond("accept")}
                    className="rounded-xl bg-[#066839] text-white py-3.5 text-sm font-bold hover:bg-[#0F5132] disabled:opacity-50"
                  >
                    {job.status === "confirmed" ? "Accepted ✓" : "Accept Job"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRespond("done")}
                    className="rounded-xl bg-[#102B1F] text-white py-3.5 text-sm font-bold hover:opacity-95 disabled:opacity-50"
                  >
                    Mark Completed
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
