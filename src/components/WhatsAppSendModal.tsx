"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/Modal";
import {
  buildWhatsAppUrl,
  normalizeWhatsAppPhone,
  WHATSAPP_MODAL_EVENT,
  type WhatsAppModalPayload,
} from "@/lib/whatsapp";

export function WhatsAppSendModal() {
  const [open, setOpen] = useState(false);
  const [savedPhone, setSavedPhone] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [recipientLabel, setRecipientLabel] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    function onOpen(e: Event) {
      const ce = e as CustomEvent<WhatsAppModalPayload>;
      if (!ce.detail) return;
      e.preventDefault(); // Tell openWhatsAppLink that the modal handled it
      const initialPhone = ce.detail.phone || "";
      setSavedPhone(initialPhone);
      setPhone(initialPhone);
      setMessage(ce.detail.message || "");
      setRecipientLabel(ce.detail.recipientLabel || "");
      setCopied(false);
      setOpen(true);
    }
    window.addEventListener(WHATSAPP_MODAL_EVENT, onOpen);
    return () => window.removeEventListener(WHATSAPP_MODAL_EVENT, onOpen);
  }, []);

  const normalized = normalizeWhatsAppPhone(phone);
  const isUsingSaved = Boolean(savedPhone && phone.trim() === savedPhone.trim());

  function handleSend(usePhone: boolean) {
    const targetUrl = buildWhatsAppUrl(usePhone ? phone : "", message);
    window.open(targetUrl, "_blank", "noopener,noreferrer");
    setOpen(false);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title="Send via WhatsApp"
      subtitle={
        recipientLabel
          ? `Pre-filled for ${recipientLabel} — edit number below if sending to another phone`
          : "Opens directly in the guest's WhatsApp chat, or enter any other number below"
      }
    >
      <div className="space-y-4">
        {/* Recipient WhatsApp Number */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="font-label text-label-sm text-light-on-surface">
              WhatsApp Number (with country code)
            </label>
            {savedPhone && !isUsingSaved && (
              <button
                type="button"
                onClick={() => setPhone(savedPhone)}
                className="text-[11px] font-semibold text-[#0D3B2E] hover:underline"
              >
                Use guest&apos;s saved number ({savedPhone})
              </button>
            )}
            {isUsingSaved && (
              <span className="rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] px-2 py-0.5 text-[10px] font-semibold">
                Guest&apos;s saved number
              </span>
            )}
          </div>
          <div className="relative flex items-center">
            <span
              className="material-symbols-outlined text-[18px] text-[#066839] absolute left-3 pointer-events-none"
              aria-hidden="true"
            >
              call
            </span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. +94 77 123 4567 (or leave blank to pick in WhatsApp)"
              className="w-full rounded-lg bg-light-surface-container-low border border-light-outline-variant pl-9 pr-9 py-2 font-mono text-sm text-light-on-surface focus:border-[#066839] focus:ring-1 focus:ring-[#066839]"
            />
            {phone && (
              <button
                type="button"
                onClick={() => setPhone("")}
                aria-label="Clear phone number"
                className="absolute right-2.5 text-slate-400 hover:text-slate-700 text-sm font-bold px-1"
              >
                ×
              </button>
            )}
          </div>
          <p className="text-[11px] text-light-on-surface-variant">
            {normalized ? (
              <>
                Will open chat directly with{" "}
                <span className="font-mono font-semibold text-light-on-surface">+{normalized}</span>
                {" "}(07X numbers auto-convert to +94).
              </>
            ) : (
              "No number entered — WhatsApp will let you choose any contact."
            )}
          </p>
        </div>

        {/* Editable Message Preview */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="font-label text-label-sm text-light-on-surface">
              Message Preview
            </label>
            <button
              type="button"
              onClick={handleCopy}
              className="text-[11px] font-semibold text-slate-600 hover:text-slate-900"
            >
              {copied ? "✓ Copied" : "Copy text"}
            </button>
          </div>
          <textarea
            rows={6}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded-lg bg-light-surface-container-low border border-light-outline-variant p-3 text-xs text-light-on-surface leading-relaxed focus:border-[#066839] focus:ring-1 focus:ring-[#066839]"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-1">
          {normalized ? (
            <button
              type="button"
              onClick={() => handleSend(false)}
              className="rounded-lg border border-light-outline-variant bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
            >
              Pick Contact in WhatsApp Instead
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-light-outline-variant px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleSend(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#066839] hover:bg-[#05522d] text-white px-4 py-2 text-xs font-semibold"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                send
              </span>
              <span>
                {normalized ? `Open WhatsApp (+${normalized})` : "Open in WhatsApp"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
