"use client";

import React from "react";
import { FnbDisplayBoard } from "@/components/FnbDisplayBoard";

export default function KitchenKotPage() {
  return (
    <FnbDisplayBoard
      ticketKind="KOT"
      title="Kitchen Display System (KOT)"
      subtitle="Dedicated real-time kitchen ticket queue with item-level readiness, sound chimes, delayed alerts & recall controls."
    />
  );
}
