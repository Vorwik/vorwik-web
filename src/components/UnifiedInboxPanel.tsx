"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";

interface InboxMessage {
  id: string;
  reservationCode: string;
  guestName: string;
  phoneOrEmail: string;
  channel: string;
  direction: "inbound" | "outbound";
  subject: string;
  body: string;
  sentBy: string;
  createdAt: string;
}

export function UnifiedInboxPanel() {
  const { selectedProperty } = useAppContext();
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [guestName, setGuestName] = useState("");
  const [contact, setContact] = useState("");
  const [channel, setChannel] = useState<"WhatsApp" | "Email" | "Front Desk">("WhatsApp");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  const loadInbox = useCallback(async () => {
    try {
      const pq = selectedProperty.uuid ? `?property_id=${encodeURIComponent(selectedProperty.uuid)}` : "";
      const list = await apiFetch<InboxMessage[]>(`/inbox${pq}`);
      setMessages(list || []);
    } catch {
      /* ignore */
    }
  }, [selectedProperty.uuid]);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  const handleSendLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim() || !body.trim()) return;
    setBusy(true);
    try {
      await apiFetch("/inbox", {
        method: "POST",
        body: JSON.stringify({
          propertyId: selectedProperty.uuid || null,
          guestName: guestName.trim(),
          phoneOrEmail: contact.trim(),
          channel,
          direction: "outbound",
          subject: `${channel} Guest Message`,
          body: body.trim(),
        }),
      });
      setBody("");
      setGuestName("");
      setContact("");
      await loadInbox();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
      <div>
        <h2 className="font-headline text-title-md text-light-on-surface">
          Unified Guest Communications Inbox ({messages.length})
        </h2>
        <p className="text-body-sm text-light-on-surface-variant">
          Chronological guest timeline combining WhatsApp dispatches, Pre-Check-In ETA requests, and Front Desk notes.
        </p>
      </div>

      <form onSubmit={handleSendLog} className="grid grid-cols-1 sm:grid-cols-4 gap-2 bg-light-surface-container-low p-3 rounded-lg border border-light-outline-variant">
        <input
          required
          placeholder="Guest name"
          value={guestName}
          onChange={(e) => setGuestName(e.target.value)}
          className="rounded border border-light-outline-variant bg-white px-2.5 py-1.5 text-xs"
        />
        <input
          placeholder="Phone or Email"
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          className="rounded border border-light-outline-variant bg-white px-2.5 py-1.5 text-xs"
        />
        <select
          value={channel}
          onChange={(e) => setChannel(e.target.value as "WhatsApp" | "Email" | "Front Desk")}
          className="rounded border border-light-outline-variant bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="WhatsApp">WhatsApp</option>
          <option value="Email">Email</option>
          <option value="Front Desk">Front Desk Note</option>
        </select>
        <div className="flex gap-1.5">
          <input
            required
            placeholder="Message summary..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="flex-1 rounded border border-light-outline-variant bg-white px-2.5 py-1.5 text-xs"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 text-xs font-label shrink-0"
          >
            Log
          </button>
        </div>
      </form>

      {messages.length === 0 ? (
        <p className="text-xs text-light-on-surface-variant py-2">No guest messages logged yet.</p>
      ) : (
        <div className="divide-y divide-light-outline-variant max-h-[260px] overflow-y-auto border border-light-outline-variant rounded-lg">
          {messages.slice(0, 20).map((m) => (
            <div key={m.id} className="p-3 flex items-start justify-between gap-3 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-label font-semibold text-light-on-surface">{m.guestName}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-mono text-slate-700">
                    {m.channel} · {m.direction}
                  </span>
                  {m.reservationCode && (
                    <span className="font-mono text-[10px] text-light-primary">{m.reservationCode}</span>
                  )}
                </div>
                <div className="text-light-on-surface-variant mt-0.5">{m.body}</div>
              </div>
              <span className="font-mono text-[10px] text-light-on-surface-variant shrink-0">
                {m.createdAt ? m.createdAt.slice(0, 10) : ""}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
