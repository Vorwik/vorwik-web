"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PROPERTIES, type Property } from "@/data/mockData";
import { useBackend } from "@/components/BackendProvider";
import { Modal } from "@/components/Modal";

interface NavItem {
  label: string;
  href: string;
  icon: string;
  searchPlaceholder: string;
}

const MARKETING_ROUTES = new Set([
  "/",
  "/features",
  "/modules",
  "/architecture",
  "/pricing",
  "/security",
]);

const NAV_ITEMS: NavItem[] = [
  {
    label: "Overview",
    href: "/overview",
    icon: "dashboard",
    searchPlaceholder: "Search guests, rooms, or IDs...",
  },
  {
    label: "Reservations",
    href: "/reservations",
    icon: "calendar_month",
    searchPlaceholder: "Search guests, rooms, or IDs...",
  },
  {
    label: "Front Desk",
    href: "/front-desk",
    icon: "concierge",
    searchPlaceholder: "Search guests, rooms, or IDs...",
  },
  {
    label: "Rooms",
    href: "/rooms",
    icon: "bed",
    searchPlaceholder: "Search room number or type...",
  },
  {
    label: "Housekeeping",
    href: "/housekeeping",
    icon: "cleaning_services",
    searchPlaceholder: "Search room or attendant...",
  },
  {
    label: "Guests",
    href: "/guests",
    icon: "group",
    searchPlaceholder: "Search guests, email, or phone...",
  },
  {
    label: "Billing & Payments",
    href: "/billing",
    icon: "receipt_long",
    searchPlaceholder: "Search folio ID, invoice, or guest...",
  },
  {
    label: "Reports & Analytics",
    href: "/analytics",
    icon: "bar_chart",
    searchPlaceholder: "Search reports or metrics...",
  },
  {
    label: "Staff & Roles",
    href: "/staff",
    icon: "badge",
    searchPlaceholder: "Search staff or role...",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: "settings",
    searchPlaceholder: "Search settings...",
  },
];

interface AppContextValue {
  selectedProperty: Property;
  setSelectedProperty: (property: Property) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
}

const AppContext = createContext<AppContextValue>({
  selectedProperty: PROPERTIES[0],
  setSelectedProperty: () => {},
  globalSearch: "",
  setGlobalSearch: () => {},
});

export function useAppContext() {
  return useContext(AppContext);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { status: syncStatus, user, login, logout } = useBackend();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedProperty, setSelectedProperty] = useState<Property>(PROPERTIES[0]);
  const [propertyMenuOpen, setPropertyMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authEmail, setAuthEmail] = useState("elena.r@alderhouse.ch");
  const [authPassword, setAuthPassword] = useState("Vorvik2026!");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");

  const activeNav =
    NAV_ITEMS.find((item) => pathname.startsWith(item.href)) ?? NAV_ITEMS[0];

  // Auto-close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setPropertyMenuOpen(false);
  }, [pathname]);

  // Lock body scroll and listen for Escape when mobile sidebar is open
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileMenuOpen]);

  if (MARKETING_ROUTES.has(pathname)) {
    return <>{children}</>;
  }

  const displayName = user?.full_name || "Elena Rostova";
  const displayRole = user?.role || "General Manager";
  const displayInitials =
    displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() ?? "")
      .join("") || "ER";

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      await login(authEmail, authPassword);
      setAuthModalOpen(false);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : "Unable to reach API Gateway. Start Docker stack with `docker compose up -d`."
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const renderSidebarContent = (collapsed: boolean, isMobile = false) => (
    <div className="flex flex-col h-full min-h-0">
      {/* Pinned Top Section: Brand + Property Switcher (+ Mobile Search) */}
      <div className="shrink-0">
        {/* Brand Header */}
        <div className="h-16 px-gutter-md flex items-center justify-between border-b border-light-outline-variant">
          <Link href="/" title="Back to VORWIK Landing Page" className="flex items-center gap-gutter-sm min-w-0">
            <span className="w-7 h-7 shrink-0 rounded bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-label-md">
              V
            </span>
            {!collapsed && (
              <>
                <span className="font-headline text-title-md text-light-on-surface truncate">
                  VORVIK
                </span>
                <span className="rounded bg-light-secondary-container text-light-on-secondary-container px-1.5 py-0.5 font-mono text-mono-sm">
                  PMS
                </span>
              </>
            )}
          </Link>
          {!isMobile ? (
            <button
              type="button"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setSidebarCollapsed((c) => !c)}
              className="hidden lg:inline-flex text-light-on-surface-variant hover:text-light-on-surface p-1.5 rounded hover:bg-light-surface-container-low transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {collapsed ? "dock_to_right" : "dock_to_left"}
              </span>
            </button>
          ) : (
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex items-center justify-center w-9 h-9 rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                close
              </span>
            </button>
          )}
        </div>

        {/* Property Switcher */}
        {!collapsed && (
          <div className="p-gutter-md border-b border-light-outline-variant relative">
            <button
              type="button"
              onClick={() => setPropertyMenuOpen((o) => !o)}
              aria-expanded={propertyMenuOpen}
              className="w-full rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container transition-colors duration-state-change text-left min-h-[44px]"
            >
              <div className="flex flex-col items-start min-w-0">
                <span className="font-label text-label-md text-light-on-surface truncate w-full">
                  {selectedProperty.name}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  {selectedProperty.roomsCount} rooms · {selectedProperty.city}
                </span>
              </div>
              <span
                className="material-symbols-outlined text-[18px] text-light-on-surface-variant shrink-0"
                aria-hidden="true"
              >
                unfold_more
              </span>
            </button>

            {propertyMenuOpen && (
              <div className="absolute left-gutter-md right-gutter-md top-[calc(100%-8px)] z-40 rounded-md bg-light-surface-container-lowest border border-light-outline-variant shadow-md py-1">
                {PROPERTIES.map((prop) => {
                  const isSelected = prop.id === selectedProperty.id;
                  return (
                    <button
                      key={prop.id}
                      type="button"
                      onClick={() => {
                        setSelectedProperty(prop);
                        setPropertyMenuOpen(false);
                      }}
                      className={`w-full px-3 py-2.5 text-left flex items-center justify-between hover:bg-light-surface-container-low transition-colors duration-state-change ${
                        isSelected ? "bg-light-primary-container/60" : ""
                      }`}
                    >
                      <div className="flex flex-col">
                        <span className="font-label text-label-md text-light-on-surface">
                          {prop.name}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {prop.roomsCount} rooms · {prop.city}
                        </span>
                      </div>
                      {isSelected && (
                        <span
                          className="material-symbols-outlined text-[16px] text-light-primary"
                          aria-hidden="true"
                        >
                          check
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Mobile Search Bar (shown inside drawer on small screens where header search is hidden) */}
        {isMobile && (
          <div className="md:hidden px-gutter-md pt-3 pb-2 border-b border-light-outline-variant">
            <label className="relative flex items-center w-full">
              <span
                className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder={activeNav.searchPlaceholder}
                className="w-full rounded bg-light-surface-container-low border border-light-outline-variant pl-9 pr-3 py-2 font-body text-body-sm text-light-on-surface placeholder:text-light-outline focus:border-accent focus:ring-1 focus:ring-accent"
              />
            </label>
          </div>
        )}
      </div>

      {/* Scrollable Middle Section: Main Navigation */}
      <nav
        aria-label={isMobile ? "Mobile main navigation" : "Main navigation"}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-gutter-sm flex flex-col gap-0.5"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              aria-current={isActive ? "page" : undefined}
              title={collapsed ? item.label : undefined}
              className={`flex items-center ${
                collapsed ? "justify-center px-2" : "gap-gutter-sm px-3"
              } ${
                isMobile ? "py-2.5 min-h-[44px]" : "py-2"
              } rounded font-label text-label-md transition-colors duration-state-change ${
                isActive
                  ? "bg-light-primary-container text-light-on-primary-container"
                  : "text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface"
              }`}
            >
              <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                {item.icon}
              </span>
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Pinned Bottom Section: Staff Quick Account (Mobile) + API Sync Footer */}
      <div className="shrink-0 border-t border-light-outline-variant">
        {isMobile && (
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setAuthModalOpen(true);
            }}
            className="w-full px-gutter-md py-3 border-b border-light-outline-variant flex items-center gap-gutter-sm text-left hover:bg-light-surface-container-low transition-colors duration-state-change"
          >
            <span className="w-8 h-8 shrink-0 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center font-label text-label-sm">
              {displayInitials}
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-sm text-light-on-surface truncate">
                {displayName}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant truncate">
                {user ? `${displayRole} · Live` : "General Manager · Sign In"}
              </span>
            </div>
          </button>
        )}
        <div
          className={`p-gutter-md flex items-center ${
            collapsed ? "justify-center" : "justify-between"
          }`}
        >
          {!collapsed && (
            <span className="font-label text-label-sm text-light-on-surface-variant">API Sync</span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 font-mono text-mono-sm ${
              syncStatus === "live" ? "text-success" : "text-warning"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                syncStatus === "live" ? "bg-success" : "bg-warning"
              }`}
              aria-hidden="true"
            />
            {!collapsed && (syncStatus === "live" ? "LIVE" : syncStatus === "connecting" ? "..." : "DEMO")}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <AppContext.Provider
      value={{ selectedProperty, setSelectedProperty, globalSearch, setGlobalSearch }}
    >
      <div className="min-h-screen bg-light-surface text-light-on-surface">
        {/* Desktop Fixed Full-Viewport-Height Collapsible Sidebar */}
        <aside
          className={`hidden lg:flex fixed inset-y-0 left-0 z-40 h-screen supports-[height:100dvh]:h-[100dvh] ${
            sidebarCollapsed ? "w-16" : "w-64"
          } bg-light-surface-container-lowest border-r border-light-outline-variant flex-col transition-all duration-surface-enter`}
        >
          {renderSidebarContent(sidebarCollapsed, false)}
        </aside>

        {/* Mobile Slide-Over Drawer (Full-Height + Smooth Transition + Backdrop Blur) */}
        <div
          aria-hidden={!mobileMenuOpen}
          className={`fixed inset-0 z-50 lg:hidden transition-[opacity,visibility] duration-200 ${
            mobileMenuOpen
              ? "opacity-100 visible pointer-events-auto"
              : "opacity-0 invisible pointer-events-none"
          }`}
        >
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-light-inverse-surface/40 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          {/* Drawer Panel */}
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className={`fixed inset-y-0 left-0 w-[85vw] max-w-[300px] h-screen supports-[height:100dvh]:h-[100dvh] bg-light-surface-container-lowest border-r border-light-outline-variant shadow-xl flex flex-col transition-transform duration-200 ease-out ${
              mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent(false, true)}
          </aside>
        </div>

        {/* Main Content Shell (offset by fixed desktop sidebar width) */}
        <div
          className={`min-h-screen flex flex-col min-w-0 transition-[padding] duration-surface-enter ${
            sidebarCollapsed ? "lg:pl-16" : "lg:pl-64"
          }`}
        >
          {/* Sticky Top Bar */}
          <header className="h-16 sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant px-4 lg:px-gutter-lg flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm min-w-0">
              <button
                type="button"
                aria-label="Open navigation menu"
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  menu
                </span>
              </button>
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-gutter-xs font-label text-label-md truncate"
              >
                <span className="text-light-on-surface-variant truncate">
                  {selectedProperty.name}
                </span>
                <span className="text-light-outline" aria-hidden="true">
                  /
                </span>
                <span className="text-light-on-surface truncate">{activeNav.label}</span>
              </nav>
            </div>

            <div className="flex items-center gap-gutter-sm">
              {/* Global Search */}
              <label className="relative hidden md:flex items-center w-72">
                <span
                  className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 pointer-events-none"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder={activeNav.searchPlaceholder}
                  className="w-full rounded bg-light-surface-container-low border border-light-outline-variant pl-9 pr-3 py-1.5 font-body text-body-sm text-light-on-surface placeholder:text-light-outline focus:border-accent focus:ring-1 focus:ring-accent"
                />
              </label>

              {/* Notifications */}
              <div className="relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => {
                    setNotificationsOpen((o) => !o);
                    setHelpOpen(false);
                  }}
                  className="relative inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    notifications
                  </span>
                  <span
                    className="w-2 h-2 rounded-full bg-accent absolute top-1.5 right-1.5"
                    aria-hidden="true"
                  />
                </button>
                {notificationsOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-md bg-light-surface-container-lowest border border-light-outline-variant shadow-lg p-gutter-md flex flex-col gap-gutter-sm z-40">
                    <div className="flex items-center justify-between border-b border-light-outline-variant pb-2">
                      <span className="font-label text-label-md text-light-on-surface">
                        Operational Alerts
                      </span>
                      <span className="font-mono text-mono-sm text-accent">3 unread</span>
                    </div>
                    <div className="flex flex-col gap-2 text-body-sm">
                      <div className="rounded bg-light-surface-container-low p-2">
                        <p className="font-label text-label-sm text-light-on-surface">
                          RM 215 — HVAC Maintenance
                        </p>
                        <p className="text-light-on-surface-variant">
                          Ticket #MT-109 assigned to Marco T.
                        </p>
                      </div>
                      <div className="rounded bg-light-surface-container-low p-2">
                        <p className="font-label text-label-sm text-light-on-surface">
                          2 Unassigned Arrivals
                        </p>
                        <p className="text-light-on-surface-variant">
                          Amina Okafor (VRV-8845) ETA 15:30.
                        </p>
                      </div>
                      <div className="rounded bg-light-surface-container-low p-2">
                        <p className="font-label text-label-sm text-light-on-surface">
                          Folio FOL-4012 Balance Due
                        </p>
                        <p className="text-light-on-surface-variant">
                          Henrik Lindqvist due out today ($364.50).
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Help */}
              <div className="relative">
                <button
                  type="button"
                  aria-label="Help documentation"
                  onClick={() => {
                    setHelpOpen((o) => !o);
                    setNotificationsOpen(false);
                  }}
                  className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    help
                  </span>
                </button>
                {helpOpen && (
                  <div className="absolute right-0 mt-2 w-72 rounded-md bg-light-surface-container-lowest border border-light-outline-variant shadow-lg p-gutter-md flex flex-col gap-2 z-40">
                    <span className="font-label text-label-md text-light-on-surface">
                      VORVIK Microservices Stack
                    </span>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      FastAPI microservices + PostgreSQL 16 + Redis + Redpanda behind API Gateway.
                    </p>
                    <span className="font-mono text-mono-sm text-light-primary">
                      Support Desk · +41 44 580 12 00
                    </span>
                  </div>
                )}
              </div>

              {/* Profile / Auth trigger */}
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="flex items-center gap-gutter-sm pl-gutter-sm border-l border-light-outline-variant text-left hover:opacity-85 transition-opacity duration-state-change"
              >
                <span className="w-8 h-8 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center font-label text-label-sm">
                  {displayInitials}
                </span>
                <div className="hidden lg:flex flex-col">
                  <span className="font-label text-label-sm text-light-on-surface">
                    {displayName}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    {user ? `${displayRole} · Live` : "General Manager · Sign In"}
                  </span>
                </div>
              </button>
            </div>
          </header>

          {/* Workspace Body */}
          <main className="flex-1 p-4 sm:p-gutter-lg max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
            {children}
          </main>
        </div>
      </div>

      {/* First-Party JWT + Rotating Refresh Cookie Auth Modal */}
      <Modal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        title={user ? "Active Staff Session" : "Sign In to VORVIK PMS"}
        subtitle={
          user
            ? `Authenticated via identity-service (${user.role})`
            : "First-party JWT + HttpOnly rotating refresh cookies (Argon2id)"
        }
      >
        {user ? (
          <div className="flex flex-col gap-gutter-md">
            <div className="rounded bg-light-surface-container-low p-gutter-md flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">
                {user.full_name}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                {user.email} · Role: {user.role}
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">
                Tenant: {user.organization_id}
              </span>
            </div>
            <div className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
              >
                Close
              </button>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  setAuthModalOpen(false);
                }}
                className="rounded bg-light-error text-light-on-error px-gutter-md py-2 font-label text-label-md hover:opacity-90"
              >
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleLoginSubmit} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Staff Email
              </span>
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Password
              </span>
              <input
                type="password"
                required
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface"
              />
            </label>
            {authError && (
              <div className="rounded bg-light-error-container text-light-on-error-container px-3 py-2 font-body text-body-sm">
                {authError}
              </div>
            )}
            <div className="flex justify-end gap-gutter-sm pt-2">
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-2 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={authLoading}
                className="rounded bg-light-primary text-light-on-primary px-gutter-md py-2 font-label text-label-md hover:opacity-90 disabled:opacity-50"
              >
                {authLoading ? "Signing in..." : "Sign In"}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </AppContext.Provider>
  );
}
