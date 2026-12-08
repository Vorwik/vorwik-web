"use client";

import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BedDouble,
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronDown,
  CircleHelp,
  CreditCard,
  LayoutDashboard,
  Settings,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { MarketingButton } from "./ui";

export function Brand() {
  return (
    <span className="brand">
      <img src="/vorwik-logo.png" alt="VORWIK" className="brand-mark-img" />
      VORWIK<span className="pms-badge">PMS</span>
    </span>
  );
}

const navigation = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Reservations", icon: CalendarDays },
  { name: "Front Desk", icon: BedDouble },
  { name: "Housekeeping", icon: Sparkles },
  { name: "Guest Directory", icon: Users },
  { name: "Billing & Folios", icon: Wallet },
  { name: "Reports", icon: ChartNoAxesCombined },
];

export function Dashboard({ interactive = false }: { interactive?: boolean }) {
  const [active, setActive] = useState("Overview");
  const [property, setProperty] = useState("alder");
  const [checkedIn, setCheckedIn] = useState(false);
  const [all, setAll] = useState(false);
  const isAlpine = property === "alpine";

  const guests = [
    {
      code: "VRV-8842",
      initials: "CB",
      name: "Claire Beaumont",
      room: "Suite 401",
      dates: "Dec 3 – Dec 6",
      status: "Checked In",
    },
    {
      code: "VRV-8841",
      initials: "MV",
      name: "Marcus Vance",
      room: "RM 208",
      dates: "Dec 3 – Dec 5",
      status: checkedIn ? "Checked In" : "Arriving Today",
    },
    ...(all
      ? [
          {
            code: "VRV-8840",
            initials: "EL",
            name: "Emma Laurent",
            room: "RM 112",
            dates: "Dec 3 – Dec 7",
            status: "Arriving Today",
          },
          {
            code: "VRV-8839",
            initials: "JW",
            name: "James Weber",
            room: "Suite 302",
            dates: "Dec 2 – Dec 5",
            status: "Checked In",
          },
        ]
      : []),
  ];

  return (
    <div className="dashboard" aria-label="VORWIK hotel dashboard">
      <aside className="dash-sidebar">
        <Brand />
        <div className="dash-section-label">WORKSPACE</div>
        <nav className="dash-nav">
          {navigation.map(({ name, icon: Icon }) => (
            <MarketingButton
              key={name}
              variant="ghost"
              className={active === name ? "active" : ""}
              onClick={() => setActive(name)}
            >
              <Icon />
              {name}
            </MarketingButton>
          ))}
        </nav>
        <div className="dash-section-label">MANAGE</div>
        <nav className="dash-nav">
          <MarketingButton variant="ghost" onClick={() => setActive("Settings")}>
            <Settings />
            Settings
          </MarketingButton>
          <MarketingButton variant="ghost" onClick={() => setActive("Help & Support")}>
            <CircleHelp />
            Help &amp; Support
          </MarketingButton>
        </nav>
        <div className="dash-user">
          <span className="avatar">ER</span>
          <div>
            Elena Rostova
            <p className="mt-1 text-[8px] text-[#5A605C]">General Manager</p>
          </div>
          <ChevronDown className="ml-auto h-3 w-3" />
        </div>
      </aside>

      <div className="min-w-0">
        <div className="dash-topbar">
          <select
            className="property-select"
            aria-label="Select property"
            value={property}
            onChange={(e) => setProperty(e.target.value)}
          >
            <option value="alder">The Alder House · 130 rooms · Zurich</option>
            <option value="alpine">Alpine Atelier · 40 rooms · Lucerne</option>
          </select>
          <div className="dash-tools">
            <span className="live-status sync-label">
              <span className="status-dot" />
              Live sync
            </span>
            <Bell className="h-3 w-3" />
            <span className="avatar">ER</span>
          </div>
        </div>

        <div className="dash-main">
          <div className="dash-heading">
            <div>
              <h3>{active === "Overview" ? "A good day starts here." : active}</h3>
              <p>
                {active === "Overview"
                  ? `Here’s what’s happening at ${isAlpine ? "Alpine Atelier" : "The Alder House"} today.`
                  : "The Alder House · Connected hotel operations"}
              </p>
            </div>
            <span className="date-tag">
              <CalendarDays className="h-3 w-3" />
              Thu, Dec 3, 2026
              <ChevronDown className="h-3 w-3" />
            </span>
          </div>

          <div className="kpi-grid">
            {[
              {
                label: "Occupancy Rate",
                value: isAlpine ? "80.0%" : "84.6%",
                icon: BedDouble,
                change: "+4.2%",
                foot: "vs. last week",
              },
              {
                label: "Arrivals / Departures",
                value: checkedIn ? "17 / 14" : "18 / 14",
                icon: ArrowDownLeft,
                change: "",
                foot: "Scheduled for today",
              },
              {
                label: "Available Rooms",
                value: isAlpine ? "8" : checkedIn ? "19" : "20",
                icon: LayoutDashboard,
                change: "",
                foot: "Ready to welcome guests",
              },
              {
                label: "Today’s Revenue",
                value: isAlpine ? "$8,750" : "$28,450",
                icon: CreditCard,
                change: "+8.1%",
                foot: "vs. last week",
              },
            ].map(({ label, value, icon: Icon, change, foot }) => (
              <div className="kpi" key={label}>
                <div className="kpi-label">
                  {label}
                  <Icon className="h-3 w-3" />
                </div>
                <div className="kpi-value">{value}</div>
                <div className="kpi-foot">
                  {change && <strong>↗ {change}</strong>}
                  {foot}
                </div>
              </div>
            ))}
          </div>

          {active === "Housekeeping" ? (
            <>
              <div className="reservation-header">
                <h4>Room readiness</h4>
                <Sparkles className="h-3 w-3 text-[#575F45]" />
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {["Inspected", "Cleaning", "Dirty", "OOO"].map((state, i) => (
                  <div key={state} className="kpi">
                    <div className="kpi-label">{state}</div>
                    <div className="kpi-value">{[96, 8, 24, 2][i]}</div>
                  </div>
                ))}
              </div>
            </>
          ) : active === "Settings" || active === "Help & Support" ? (
            <div className="mt-6 text-xs leading-7 text-[#5A605C]">
              {active === "Settings"
                ? "The Alder House · Timezone: Europe/Zurich · Currency: USD · 130 rooms · Multi-property workspace"
                : "Pilot onboarding includes a guided property setup, reservation import, and dedicated product walkthrough."}
            </div>
          ) : (
            <>
              <div className="reservation-header">
                <h4>
                  {active === "Billing & Folios"
                    ? "Guest folios"
                    : active === "Reports"
                      ? "Recent revenue activity"
                      : "Recent reservations"}{" "}
                  <span className="ml-2 font-normal text-[#5A605C]">
                    {all ? "4" : "2"} reservations
                  </span>
                </h4>
                <MarketingButton variant="ghost" onClick={() => setAll(!all)}>
                  {all ? "Show less" : "View all reservations"}
                  <ArrowUpRight className="h-2.5 w-2.5" />
                </MarketingButton>
              </div>
              <div className="table-scroll">
                <table className="reservation-table">
                  <thead>
                    <tr>
                      <th>RESERVATION</th>
                      <th>GUEST</th>
                      <th>ROOM</th>
                      <th>STAY DATES</th>
                      <th>STATUS</th>
                      {interactive && <th>ACTION</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {guests.map((g) => (
                      <tr key={g.code}>
                        <td className="mono text-[#5A605C]">{g.code}</td>
                        <td>
                          <span className="guest-name">
                            <span className="avatar">{g.initials}</span>
                            {g.name}
                          </span>
                        </td>
                        <td>{g.room}</td>
                        <td className="text-[#5A605C]">{g.dates}</td>
                        <td>
                          <span
                            className={`status-pill ${g.status === "Arriving Today" ? "arriving" : ""}`}
                          >
                            <span className="status-dot" />
                            {g.status}
                          </span>
                        </td>
                        {interactive && (
                          <td>
                            {g.code === "VRV-8841" && (
                              <MarketingButton
                                variant="ghost"
                                size="sm"
                                disabled={checkedIn}
                                onClick={() => setCheckedIn(true)}
                              >
                                {checkedIn ? "Complete" : "Check in"}
                              </MarketingButton>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="dashboard-bottom">
          <span className="flex items-center gap-1.5">
            <span className="status-dot" />
            All systems in sync
          </span>
          <span className="mono">Last updated just now · UTC+1</span>
        </div>
      </div>
    </div>
  );
}
