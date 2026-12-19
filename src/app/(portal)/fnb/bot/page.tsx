"use client";

import React from "react";
import { FnbDisplayBoard } from "@/components/FnbDisplayBoard";

export default function BarBotPage() {
  return (
    <FnbDisplayBoard
      ticketKind="BOT"
      title="Bar Display System (BOT)"
      subtitle="Independent bartender & coffee-bar ticket queue synchronized cleanly with parent orders and waiter POS."
    />
  );
}
