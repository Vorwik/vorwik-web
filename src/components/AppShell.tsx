"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useBackend } from "@/components/BackendProvider";
import { ContactSalesModal } from "@/components/ContactSalesModal";
import { Modal } from "@/components/Modal";
import { VorwikLogo } from "@/components/VorwikLogo";
import {
  EmeraldUpgradeAdBanner,
  onUpgradeBannerEvent,
  PlanTierBadge,
  type UpgradeBannerEventDetail,
} from "@/components/PlanUpgradeBanner";
import { apiFetch, type LiveProperty } from "@/lib/api";

interface NavItem {
  label: string;
  href: string;
  icon: string;
  searchPlaceholder: string;
  requiredPermission?: string;
  requiredFeature?: string;
  requiredTier?: "pro" | "enterprise";
}

const STANDALONE_ROUTES = new Set([
  "/",
  "/features",
  "/modules",
  "/architecture",
  "/pricing",
  "/security",
  "/about",
  "/privacy",
  "/terms",
  "/refund-policy",
  "/data-policy",
  "/onboarding-process",
  "/contact",
  "/quotation-template",
  "/login",
  "/signup",
  "/accept-invite",
  "/onboarding",
]);

const NAV_ITEMS: NavItem[] = [
  {
    label: "Overview",
    href: "/overview",
    icon: "dashboard",
    searchPlaceholder: "Search guests, rooms, or IDs...",
    requiredPermission: "reservations:read",
  },
  {
    label: "Tape Chart",
    href: "/tape-chart",
    icon: "view_timeline",
    searchPlaceholder: "Search room or guest on calendar...",
    requiredPermission: "reservations:read",
  },
  {
    label: "Reservations",
    href: "/reservations",
    icon: "calendar_month",
    searchPlaceholder: "Search guests, rooms, or IDs...",
    requiredPermission: "reservations:read",
  },
  {
    label: "Front Desk",
    href: "/front-desk",
    icon: "concierge",
    searchPlaceholder: "Search arrivals, departures, or rooms...",
    requiredPermission: "operations:front_desk",
  },
  {
    label: "Rooms",
    href: "/rooms",
    icon: "bed",
    searchPlaceholder: "Search room number or type...",
    requiredPermission: "rooms:read",
  },
  {
    label: "Rates & Promos",
    href: "/rates",
    icon: "sell",
    searchPlaceholder: "Search rate plans or promo codes...",
    requiredPermission: "rooms:manage",
    requiredFeature: "rate_plans_promos",
    requiredTier: "pro",
  },
  {
    label: "Housekeeping",
    href: "/housekeeping",
    icon: "cleaning_services",
    searchPlaceholder: "Search room or attendant...",
    requiredPermission: "operations:housekeeping",
  },
  {
    label: "Maintenance & OOO",
    href: "/maintenance",
    icon: "build",
    searchPlaceholder: "Search work orders or rooms...",
    requiredPermission: "rooms:read",
  },
  {
    label: "Lost & Found",
    href: "/lost-and-found",
    icon: "luggage",
    searchPlaceholder: "Search LF code, item, room, or guest...",
    requiredPermission: "rooms:read",
  },
  {
    label: "Guests",
    href: "/guests",
    icon: "group",
    searchPlaceholder: "Search guests, email, or phone...",
    requiredPermission: "guests:read",
  },
  {
    label: "Reputation AI",
    href: "/reputation",
    icon: "reviews",
    searchPlaceholder: "Search guest feedback, aspects, or tasks...",
    requiredPermission: "guests:read",
    requiredFeature: "reputation_intelligence",
    requiredTier: "pro",
  },
  {
    label: "Kitchen AI",
    href: "/kitchen",
    icon: "soup_kitchen",
    searchPlaceholder: "Search supplier bills, ingredients, or stock...",
    requiredPermission: "billing:read",
    requiredFeature: "kitchen_ai",
    requiredTier: "pro",
  },
  {
    label: "F&B Dashboard",
    href: "/fnb",
    icon: "restaurant",
    searchPlaceholder: "Search outlets, orders, or F&B KPIs...",
    requiredPermission: "fnb:read",
  },
  {
    label: "Waiter POS",
    href: "/fnb/pos",
    icon: "point_of_sale",
    searchPlaceholder: "Search menu items or tables...",
    requiredPermission: "fnb:orders:write",
  },
  {
    label: "Kitchen KOT",
    href: "/fnb/kot",
    icon: "outdoor_grill",
    searchPlaceholder: "Search KOT ticket or order...",
    requiredPermission: "fnb:kot:manage",
  },
  {
    label: "Bar BOT",
    href: "/fnb/bot",
    icon: "local_bar",
    searchPlaceholder: "Search BOT drink ticket or order...",
    requiredPermission: "fnb:bot:manage",
  },
  {
    label: "F&B Orders",
    href: "/fnb/orders",
    icon: "receipt",
    searchPlaceholder: "Search F&B order number, table, or room...",
    requiredPermission: "fnb:read",
  },
  {
    label: "Tables & Room Svc",
    href: "/fnb/tables",
    icon: "table_restaurant",
    searchPlaceholder: "Search dining table or in-house room...",
    requiredPermission: "fnb:read",
  },
  {
    label: "Menu, Outlets & QR",
    href: "/fnb/menu",
    icon: "menu_book",
    searchPlaceholder: "Search dishes, categories, stations, or QR...",
    requiredPermission: "fnb:read",
  },
  {
    label: "F&B Inventory",
    href: "/fnb/inventory",
    icon: "inventory_2",
    searchPlaceholder: "Search ingredients, recipes, or POs...",
    requiredPermission: "fnb:read",
  },
  {
    label: "F&B Billing & Shifts",
    href: "/fnb/billing",
    icon: "payments",
    searchPlaceholder: "Search split bills, cash registers, or shifts...",
    requiredPermission: "fnb:read",
  },
  {
    label: "F&B Reports & Promos",
    href: "/fnb/reports",
    icon: "insights",
    searchPlaceholder: "Search F&B sales, prep metrics, or promos...",
    requiredPermission: "fnb:reports:read",
  },
  {
    label: "Billing & Payments",
    href: "/billing",
    icon: "receipt_long",
    searchPlaceholder: "Search folio ID, invoice, or guest...",
    requiredPermission: "billing:read",
  },
  {
    label: "Finance Overview",
    href: "/finance",
    icon: "account_balance",
    searchPlaceholder: "Search financial KPIs, budgets, or alerts...",
    requiredPermission: "finance:read",
  },
  {
    label: "Expenses & Budgets",
    href: "/finance/expenses",
    icon: "request_quote",
    searchPlaceholder: "Search expenses, approvals, or categories...",
    requiredPermission: "finance:expenses:submit",
  },
  {
    label: "Cash Reconciliation",
    href: "/finance/cash",
    icon: "point_of_sale",
    searchPlaceholder: "Search cash registers, shifts, or variance...",
    requiredPermission: "finance:cash:manage",
  },
  {
    label: "Procurement & GRN",
    href: "/finance/procurement",
    icon: "local_shipping",
    searchPlaceholder: "Search suppliers, POs, or GRNs...",
    requiredPermission: "finance:procurement:manage",
  },
  {
    label: "Hotel Inventory",
    href: "/finance/inventory",
    icon: "warehouse",
    searchPlaceholder: "Search stock items, stores, or alerts...",
    requiredPermission: "finance:procurement:manage",
  },
  {
    label: "Finance Exports",
    href: "/finance/reports",
    icon: "file_download",
    searchPlaceholder: "Search CSV/XLSX reports or exports...",
    requiredPermission: "finance:reports:read",
  },
  {
    label: "Payroll & Bills (P&L)",
    href: "/expenses",
    icon: "account_balance_wallet",
    searchPlaceholder: "Search electricity, water, or staff payroll...",
    requiredPermission: "audit:read",
    requiredFeature: "expenses_payroll",
    requiredTier: "pro",
  },
  {
    label: "Night Audit & Shifts",
    href: "/night-audit",
    icon: "nights_stay",
    searchPlaceholder: "Search audit history or shifts...",
    requiredPermission: "operations:front_desk",
    requiredFeature: "night_audit",
    requiredTier: "pro",
  },
  {
    label: "Owner BI & Reports",
    href: "/reports",
    icon: "monitoring",
    searchPlaceholder: "Search owner dashboard, sales, occupancy, exports...",
    requiredPermission: "reports:read",
  },
  {
    label: "Reports & Analytics",
    href: "/analytics",
    icon: "bar_chart",
    searchPlaceholder: "Search reports or metrics...",
    requiredPermission: "analytics:read",
  },
  {
    label: "Staff & Audit",
    href: "/staff",
    icon: "badge",
    searchPlaceholder: "Search staff or audit events...",
    requiredPermission: "staff:read",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: "settings",
    searchPlaceholder: "Search settings...",
    requiredPermission: "property:manage",
  },
  {
    label: "Superadmin",
    href: "/superadmin",
    icon: "admin_panel_settings",
    searchPlaceholder: "Search tenants, inquiries, packages...",
    requiredPermission: "platform:superadmin",
  },
];

export interface ShellProperty {
  uuid: string;
  id: string;
  slug: string;
  name: string;
  roomsCount: number;
  city: string;
  currencyCode: string;
  taxMode: "exclusive" | "inclusive";
  taxRatePct: number;
  businessDate: string;
  onboardingCompleted: boolean;
}

const EMPTY_PROPERTY: ShellProperty = {
  uuid: "",
  id: "",
  slug: "",
  name: "Your Property",
  roomsCount: 0,
  city: "",
  currencyCode: "USD",
  taxMode: "exclusive",
  taxRatePct: 0,
  businessDate: "",
  onboardingCompleted: true,
};

interface AppContextValue {
  selectedProperty: ShellProperty;
  setSelectedProperty: (property: ShellProperty) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  openSalesModal: (featureLabel?: string) => void;
}

const AppContext = createContext<AppContextValue>({
  selectedProperty: EMPTY_PROPERTY,
  setSelectedProperty: () => {},
  globalSearch: "",
  setGlobalSearch: () => {},
  openSalesModal: () => {},
});

export function useAppContext() {
  return useContext(AppContext);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    status: syncStatus,
    user,
    properties,
    propertiesReady,
    activeProperty,
    entitlements,
    memberships,
    isSuperadmin,
    impersonatingHotel,
    exitImpersonation,
    selectProperty,
    switchOrganization,
    reloadProperties,
    hasPermission,
    hasFeature,
    logout,
  } = useBackend();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const openSalesModal = (featureLabel?: string) => {
    setSalesLockedFeature(featureLabel);
    setSalesModalOpen(true);
  };
  const [upgradeBanner, setUpgradeBanner] = useState<UpgradeBannerEventDetail | null>(null);

  useEffect(() => {
    return onUpgradeBannerEvent((detail) => {
      setUpgradeBanner(detail);
    });
  }, []);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [propertyMenuOpen, setPropertyMenuOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [salesModalOpen, setSalesModalOpen] = useState(false);
  const [salesLockedFeature, setSalesLockedFeature] = useState<string | undefined>(undefined);
  const [addPropOpen, setAddPropOpen] = useState(false);
  const [newPropName, setNewPropName] = useState("");
  const [newPropCity, setNewPropCity] = useState("");
  const [newPropCountry, setNewPropCountry] = useState("");
  const [newPropCurrency, setNewPropCurrency] = useState("USD");
  const [newPropSaving, setNewPropSaving] = useState(false);
  const [newPropError, setNewPropError] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState("");

  const isStandalone =
    STANDALONE_ROUTES.has(pathname) ||
    pathname.startsWith("/book/") ||
    pathname.startsWith("/hotel/") ||
    pathname.startsWith("/checkin/") ||
    pathname.startsWith("/stay/") ||
    pathname.startsWith("/room/") ||
    pathname.startsWith("/driver/") ||
    pathname.startsWith("/feedback/") ||
    pathname.startsWith("/pulse/") ||
    pathname.startsWith("/dining-vote/") ||
    pathname.startsWith("/fnb/qr/");

  // Strict Production Auth Guard on all PMS routes
  useEffect(() => {
    if (isStandalone) return;
    if (syncStatus === "unauthenticated") {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (syncStatus === "live" && propertiesReady && user && !isSuperadmin && properties.length === 0) {
      router.replace("/onboarding");
    }
  }, [isStandalone, syncStatus, propertiesReady, user, isSuperadmin, properties.length, pathname, router]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setPropertyMenuOpen(false);
  }, [pathname]);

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

  const visibleNavItems = useMemo(() => {
    if (!user) return [];
    return NAV_ITEMS.filter(
      (item) => !item.requiredPermission || hasPermission(item.requiredPermission)
    );
  }, [user, hasPermission]);

  const activeNav =
    visibleNavItems.find((item) => pathname.startsWith(item.href)) ??
    NAV_ITEMS.find((item) => pathname.startsWith(item.href)) ??
    NAV_ITEMS[0];

  if (isStandalone) {
    return <>{children}</>;
  }

  if (syncStatus === "connecting" || !user) {
    return (
      <div className="min-h-screen bg-light-surface flex flex-col items-center justify-center gap-3 p-6">
        <span className="w-10 h-10 rounded bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-title-md">
          V
        </span>
        <p className="font-body text-body-md text-light-on-surface-variant">
          {syncStatus === "connecting" ? "Verifying secure hotel session..." : "Redirecting to sign in..."}
        </p>
      </div>
    );
  }

  const selectedProperty: ShellProperty = activeProperty
    ? {
        uuid: activeProperty.uuid,
        id: activeProperty.slug,
        slug: activeProperty.slug,
        name: activeProperty.name,
        roomsCount: activeProperty.roomsCount,
        city: activeProperty.city,
        currencyCode: activeProperty.currencyCode,
        taxMode: activeProperty.taxMode,
        taxRatePct: activeProperty.taxRatePct,
        businessDate: activeProperty.businessDate,
        onboardingCompleted: activeProperty.onboardingCompleted,
      }
    : EMPTY_PROPERTY;

  const setSelectedProperty = (prop: ShellProperty) => {
    const match = properties.find((p) => p.uuid === prop.uuid || p.slug === prop.slug);
    if (match) selectProperty(match);
  };

  const displayName = user.full_name;
  const displayRole = user.role;
  const displayInitials =
    displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() ?? "")
      .join("") || "U";

  const handleCreateProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewPropError(null);
    setNewPropSaving(true);
    try {
      const created = await apiFetch<{ uuid: string; slug: string }>("/properties", {
        method: "POST",
        body: JSON.stringify({
          name: newPropName.trim(),
          city: newPropCity.trim(),
          country: newPropCountry.trim(),
          currencyCode: newPropCurrency,
        }),
      });
      const updated = await reloadProperties();
      const target = updated.find((p) => p.uuid === created.uuid);
      if (target) selectProperty(target);
      setNewPropName("");
      setNewPropCity("");
      setNewPropCountry("");
      setAddPropOpen(false);
      router.push("/onboarding");
    } catch (err) {
      setNewPropError(err instanceof Error ? err.message : "Could not create property");
    } finally {
      setNewPropSaving(false);
    }
  };

  const renderSidebarContent = (collapsed: boolean, isMobile = false) => (
    <div className="flex flex-col h-full min-h-0">
      <div className="shrink-0">
        {/* Brand Header */}
        <div className="h-16 px-gutter-md flex items-center justify-between border-b border-light-outline-variant">
          <Link href="/" title="VORWIK Home" className="flex items-center gap-gutter-sm min-w-0">
            <VorwikLogo size={30} />
            {!collapsed && (
              <>
                <span className="font-headline text-title-md text-light-on-surface truncate">
                  VORWIK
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
              className="inline-flex items-center justify-center w-9 h-9 rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                close
              </span>
            </button>
          )}
        </div>

        {/* Live Multi-Property Switcher */}
        {!collapsed && (
          <div className="p-gutter-md border-b border-light-outline-variant relative">
            <button
              type="button"
              onClick={() => setPropertyMenuOpen((o) => !o)}
              aria-expanded={propertyMenuOpen}
              className="w-full rounded bg-light-surface-container-low border border-light-outline-variant px-3 py-2 flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container transition-colors text-left min-h-[44px]"
            >
              <div className="flex flex-col items-start min-w-0">
                <span className="font-label text-label-md text-light-on-surface truncate w-full">
                  {selectedProperty.name}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant truncate w-full">
                  {selectedProperty.roomsCount} rooms · {selectedProperty.currencyCode}
                  {selectedProperty.city ? ` · ${selectedProperty.city}` : ""}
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
                {properties.map((prop: LiveProperty) => {
                  const isSelected = prop.uuid === selectedProperty.uuid;
                  return (
                    <button
                      key={prop.uuid}
                      type="button"
                      onClick={() => {
                        selectProperty(prop);
                        setPropertyMenuOpen(false);
                      }}
                      className={`w-full px-3 py-2.5 text-left flex items-center justify-between hover:bg-light-surface-container-low transition-colors ${
                        isSelected ? "bg-light-primary-container/60" : ""
                      }`}
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="font-label text-label-md text-light-on-surface truncate">
                          {prop.name}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {prop.roomsCount} rooms · {prop.city}
                        </span>
                      </div>
                      {isSelected && (
                        <span className="material-symbols-outlined text-[16px] text-light-primary" aria-hidden="true">
                          check
                        </span>
                      )}
                    </button>
                    );
                  })}
                  {memberships.length > 1 && (
                    <div className="border-t border-light-outline-variant mt-1 pt-1">
                      <div className="px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-light-on-surface-variant">
                        Switch Hotel Organization
                      </div>
                      {memberships.map((m) => {
                        const activeOrg = m.organizationId === user.organization_id;
                        return (
                          <button
                            key={m.organizationId}
                            type="button"
                            onClick={async () => {
                              setPropertyMenuOpen(false);
                              if (!activeOrg) {
                                await switchOrganization(m.organizationId);
                              }
                            }}
                            className={`w-full px-3 py-2 text-left flex items-center justify-between hover:bg-light-surface-container-low ${
                              activeOrg ? "bg-emerald-50/70" : ""
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-label text-label-sm text-light-on-surface truncate">
                                {m.organizationName}
                              </div>
                              <div className="text-[11px] text-light-on-surface-variant truncate">
                                {m.role} · {m.staffCode}
                              </div>
                            </div>
                            {activeOrg && (
                              <span className="material-symbols-outlined text-[15px] text-light-primary" aria-hidden="true">
                                swap_horiz
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {hasPermission("property:manage") && (() => {
                    const maxProps = entitlements?.maxProperties ?? (hasFeature("multi_property_analytics") ? 999 : 1);
                    const multiPropAllowed = isSuperadmin || hasFeature("multi_property_analytics") || maxProps > 1;
                    const atPropCap = !isSuperadmin && properties.length >= maxProps;
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          setPropertyMenuOpen(false);
                          if (!multiPropAllowed) {
                            setUpgradeBanner({
                              featureLabel: "Multi-Property Portfolio Management",
                              tier: "enterprise",
                              description:
                                "Add multiple hotel properties under one organization, switch workspaces instantly, and unlock cross-property VIP recognition & portfolio analytics.",
                            });
                            return;
                          }
                          if (atPropCap) {
                            setUpgradeBanner({
                              featureLabel: `Property Limit Reached (${properties.length}/${maxProps})`,
                              tier: "enterprise",
                              description: `Your ${entitlements?.packageName ?? "current"} package supports up to ${maxProps} ${maxProps === 1 ? "property" : "properties"}. Upgrade or expand your property cap on WhatsApp to add another hotel.`,
                            });
                            return;
                          }
                          setAddPropOpen(true);
                        }}
                        className="w-full px-3 py-2 text-left border-t border-light-outline-variant flex items-center justify-between gap-2 font-label text-label-sm text-light-primary hover:bg-light-surface-container-low"
                      >
                        <span className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            add_business
                          </span>
                          Add Another Property
                        </span>
                        {!multiPropAllowed ? (
                          <PlanTierBadge tier="enterprise" />
                        ) : (
                          !isSuperadmin && (
                            <span className="font-mono text-[10px] text-light-on-surface-variant">
                              {properties.length}/{maxProps >= 999 ? "∞" : maxProps}
                            </span>
                          )
                        )}
                      </button>
                    );
                  })()}
              </div>
            )}
          </div>
        )}

        {/* Mobile Search Bar */}
        {isMobile && (
          <div className="md:hidden px-gutter-md pt-3 pb-2 border-b border-light-outline-variant">
            <label className="relative flex items-center w-full">
              <span className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 pointer-events-none" aria-hidden="true">
                search
              </span>
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder={activeNav.searchPlaceholder}
                className="w-full rounded bg-light-surface-container-low border border-light-outline-variant pl-9 pr-3 py-2 font-body text-body-sm text-light-on-surface"
              />
            </label>
          </div>
        )}
      </div>

      {/* Role-Scoped Navigation */}
      <nav
        aria-label={isMobile ? "Mobile main navigation" : "Main navigation"}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-gutter-sm flex flex-col gap-0.5"
      >
        {visibleNavItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          const featureLocked = Boolean(item.requiredFeature && !hasFeature(item.requiredFeature));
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
              {!collapsed && <span className="truncate flex-1">{item.label}</span>}
              {!collapsed && featureLocked && (
                <PlanTierBadge tier={item.requiredTier || "pro"} />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Status */}
      <div className="shrink-0 border-t border-light-outline-variant">
        {isMobile && (
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setAccountModalOpen(true);
            }}
            className="w-full px-gutter-md py-3 border-b border-light-outline-variant flex items-center gap-gutter-sm text-left hover:bg-light-surface-container-low"
          >
            <span className="w-8 h-8 shrink-0 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center font-label text-label-sm">
              {displayInitials}
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-sm text-light-on-surface truncate">{displayName}</span>
              <span className="font-body text-body-sm text-light-on-surface-variant truncate">{displayRole}</span>
            </div>
          </button>
        )}
        {!collapsed && entitlements && !isSuperadmin && (
          <div className="px-gutter-md py-2.5 border-b border-light-outline-variant bg-light-primary-container/25 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-mono text-[11px] uppercase text-light-primary font-semibold truncate">
                {entitlements.packageName} · {entitlements.status}
              </div>
              <div className="text-[11px] text-light-on-surface-variant">
                Up to {entitlements.maxRooms >= 9999 ? "Unlimited" : entitlements.maxRooms} rooms
              </div>
            </div>
            {entitlements.effectivePackageCode !== "enterprise" && (
              <button
                type="button"
                onClick={() =>
                  setUpgradeBanner({
                    featureLabel:
                      entitlements.effectivePackageCode === "pro"
                        ? "Collection / Enterprise Multi-Property Suite"
                        : "VORWIK Pro AI & 0% Direct Booking Suite",
                    tier: entitlements.effectivePackageCode === "pro" ? "enterprise" : "pro",
                  })
                }
                className="shrink-0 rounded bg-light-primary text-light-on-primary px-2.5 py-1 text-[11px] font-label hover:opacity-95"
              >
                Upgrade
              </button>
            )}
          </div>
        )}
        <div className={`p-gutter-md flex items-center ${collapsed ? "justify-center" : "justify-between"}`}>
          {!collapsed && (
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {user.is_demo_sandbox ? "Sandbox" : "Cloud DB"}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 font-mono text-mono-sm text-success">
            <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
            {!collapsed && (user.is_demo_sandbox ? "DEMO" : "LIVE")}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <AppContext.Provider
      value={{ selectedProperty, setSelectedProperty, globalSearch, setGlobalSearch, openSalesModal }}
    >
      <div className="min-h-screen bg-light-surface text-light-on-surface">
        {/* Desktop Sidebar */}
        <aside
          className={`hidden lg:flex fixed inset-y-0 left-0 z-40 h-screen supports-[height:100dvh]:h-[100dvh] ${
            sidebarCollapsed ? "w-16" : "w-64"
          } bg-light-surface-container-lowest border-r border-light-outline-variant flex-col transition-all duration-surface-enter`}
        >
          {renderSidebarContent(sidebarCollapsed, false)}
        </aside>

        {/* Mobile Drawer */}
        <div
          aria-hidden={!mobileMenuOpen}
          className={`fixed inset-0 z-50 lg:hidden transition-[opacity,visibility] duration-200 ${
            mobileMenuOpen
              ? "opacity-100 visible pointer-events-auto"
              : "opacity-0 invisible pointer-events-none"
          }`}
        >
          <div
            className="absolute inset-0 bg-light-inverse-surface/40 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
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

        {/* Main Content */}
        <div
          className={`min-h-screen flex flex-col min-w-0 transition-[padding] duration-surface-enter ${
            sidebarCollapsed ? "lg:pl-16" : "lg:pl-64"
          }`}
        >
          {/* Superadmin Impersonation Banner */}
          {impersonatingHotel && (
            <div className="bg-amber-100 border-b border-amber-300 px-4 lg:px-gutter-lg py-2 flex flex-wrap items-center justify-between gap-2 text-body-sm text-amber-950">
              <span>
                <strong>Superadmin Support Mode:</strong> Viewing as <strong>{impersonatingHotel}</strong>
              </span>
              <button
                type="button"
                onClick={exitImpersonation}
                className="rounded bg-amber-900 text-white px-3 py-1 font-label text-label-sm hover:opacity-90"
              >
                Exit View &amp; Return to Superadmin
              </button>
            </div>
          )}

          {/* Superadmin Sandbox Preview Notice */}
          {user.is_demo_sandbox && (
            <div className="bg-light-secondary-container/70 border-b border-light-outline-variant px-4 lg:px-gutter-lg py-2 flex flex-wrap items-center justify-between gap-2 text-body-sm">
              <span className="text-light-on-secondary-container">
                <strong>Sandbox Template Workspace</strong> ({selectedProperty.name}) — internal demo preview only.
              </span>
              <Link
                href="/superadmin"
                className="font-label text-label-sm text-light-primary hover:underline"
              >
                Return to Superadmin →
              </Link>
            </div>
          )}

          {!user.is_demo_sandbox && activeProperty && !activeProperty.onboardingCompleted && hasPermission("property:manage") && (
            <div className="bg-light-primary-container/60 border-b border-light-outline-variant px-4 lg:px-gutter-lg py-2 flex flex-wrap items-center justify-between gap-2 text-body-sm">
              <span className="text-light-on-primary-container">
                Finish setting up <strong>{activeProperty.name}</strong> (room types, bulk room generator & staff invites).
              </span>
              <Link
                href="/onboarding"
                className="rounded bg-light-primary text-light-on-primary px-3 py-1 font-label text-label-sm"
              >
                Resume Setup Wizard →
              </Link>
            </div>
          )}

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
              <nav aria-label="Breadcrumb" className="flex items-center gap-gutter-xs font-label text-label-md truncate">
                <span className="text-light-on-surface-variant truncate">{selectedProperty.name}</span>
                <span className="text-light-outline" aria-hidden="true">/</span>
                <span className="text-light-on-surface truncate">{activeNav.label}</span>
              </nav>
            </div>

            <div className="flex items-center gap-gutter-sm">
              <label className="relative hidden md:flex items-center w-72">
                <span className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 pointer-events-none" aria-hidden="true">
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

              <button
                type="button"
                onClick={() => setAccountModalOpen(true)}
                className="flex items-center gap-gutter-sm pl-gutter-sm border-l border-light-outline-variant text-left hover:opacity-85 transition-opacity"
              >
                <span className="w-8 h-8 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center font-label text-label-sm">
                  {displayInitials}
                </span>
                <div className="hidden lg:flex flex-col">
                  <span className="font-label text-label-sm text-light-on-surface">{displayName}</span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">{displayRole}</span>
                </div>
              </button>
            </div>
          </header>

          {/* Workspace Body (Plan Capability Gate) */}
          <main className="flex-1 p-4 sm:p-gutter-lg max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
            {!isSuperadmin && entitlements?.status === "Suspended" ? (
              <div className="rounded-xl border border-light-error/50 bg-light-surface-container-lowest p-8 text-center max-w-xl mx-auto my-8 space-y-4">
                <span className="inline-block rounded-full bg-light-error-container text-light-on-error-container px-3 py-1 font-label text-xs">
                  Account Suspended
                </span>
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Your VORWIK Subscription Needs Attention
                </h2>
                <p className="text-body-sm text-light-on-surface-variant">
                  Your property&apos;s subscription is currently suspended. All your hotel data is safe — contact our billing team to reactivate immediately.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSalesLockedFeature("Account Reactivation");
                    setSalesModalOpen(true);
                  }}
                  className="rounded bg-light-primary text-light-on-primary px-5 py-2.5 font-label text-label-md"
                >
                  Talk to VORWIK Billing →
                </button>
              </div>
            ) : !isSuperadmin && activeNav?.requiredFeature && !hasFeature(activeNav.requiredFeature) ? (
              <EmeraldUpgradeAdBanner
                tier={activeNav.requiredTier || "pro"}
                featureName={activeNav.label}
                propertyName={selectedProperty.name}
                currentPlan={entitlements?.packageName ?? "Starter"}
                onRequestUpgrade={() => openSalesModal(activeNav.label)}
              />
            ) : (
              children
            )}
          </main>
        </div>
      </div>

      {/* Emerald Green Plan Upgrade Advertisement Modal */}
      {upgradeBanner && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setUpgradeBanner(null)}
        >
          <div className="w-full max-w-2xl relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-label="Close upgrade banner"
              onClick={() => setUpgradeBanner(null)}
              className="absolute top-3 right-3 z-20 rounded-full bg-white/15 hover:bg-white/25 text-white px-2.5 py-1 text-xs font-label"
            >
              ✕ Close
            </button>
            <EmeraldUpgradeAdBanner
              tier={upgradeBanner.tier || "pro"}
              featureName={upgradeBanner.featureLabel}
              propertyName={selectedProperty.name}
              currentPlan={entitlements?.packageName ?? "Starter"}
              description={upgradeBanner.description}
              bullets={upgradeBanner.bullets}
              compact
              onRequestUpgrade={() => {
                const lbl = upgradeBanner.featureLabel;
                setUpgradeBanner(null);
                openSalesModal(lbl);
              }}
            />
          </div>
        </div>
      )}

      {/* Contact Sales / Plan Upgrade Modal */}
      <ContactSalesModal
        open={salesModalOpen}
        onClose={() => setSalesModalOpen(false)}
        defaultPackage={entitlements?.effectivePackageCode === "pro" ? "enterprise" : "pro"}
        defaultHotelName={selectedProperty.name}
        defaultEmail={user.email}
        defaultFullName={user.full_name}
        organizationId={user.organization_id}
        sourcePage={pathname}
        lockedFeatureLabel={salesLockedFeature}
      />

      {/* Active Account Modal */}
      <Modal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        title="Active Staff Session"
        subtitle={`Authenticated via identity-service (${user.role})`}
      >
        <div className="flex flex-col gap-gutter-md">
          <div className="rounded bg-light-surface-container-low p-gutter-md flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface">{user.full_name}</span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {user.is_kiosk ? `Staff ID: ${user.staff_code || "Kiosk"}` : user.email} · Role: {user.role}
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">
              Organization: {user.organization_id}
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">
              Active Property: {selectedProperty.name} ({selectedProperty.currencyCode})
            </span>
          </div>
          {memberships.length > 1 && (
            <div className="space-y-1.5">
              <div className="font-label text-label-sm text-light-on-surface-variant">
                Your Hotel Organizations ({memberships.length})
              </div>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {memberships.map((m) => {
                  const isCur = m.organizationId === user.organization_id;
                  return (
                    <button
                      key={m.organizationId}
                      type="button"
                      disabled={isCur}
                      onClick={async () => {
                        await switchOrganization(m.organizationId);
                        setAccountModalOpen(false);
                      }}
                      className={`w-full rounded border px-3 py-2 text-left flex items-center justify-between text-xs ${
                        isCur
                          ? "border-light-primary bg-light-primary-container/25 font-semibold"
                          : "border-light-outline-variant hover:bg-light-surface-container-low"
                      }`}
                    >
                      <span className="truncate">
                        {m.organizationName} ({m.role})
                      </span>
                      <span className="font-mono text-[11px] text-light-primary">
                        {isCur ? "Current" : "Switch →"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="flex justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setAccountModalOpen(false)}
              className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-2 font-label text-label-md text-light-on-surface"
            >
              Close
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
                setAccountModalOpen(false);
                router.replace("/login");
              }}
              className="rounded bg-light-error text-light-on-error px-gutter-md py-2 font-label text-label-md hover:opacity-90"
            >
              Sign Out
            </button>
          </div>
        </div>
      </Modal>

      {/* Add Another Property Modal */}
      <Modal
        open={addPropOpen}
        onClose={() => setAddPropOpen(false)}
        title="Add New Property"
        subtitle={
          entitlements
            ? `Using ${properties.length} of ${
                entitlements.maxProperties >= 999 ? "Unlimited" : entitlements.maxProperties
              } properties on your ${entitlements.packageName} package`
            : "Expand your organization with another hotel or resort"
        }
      >
        <form onSubmit={handleCreateProperty} className="space-y-4">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Property Name</span>
            <input
              required
              value={newPropName}
              onChange={(e) => setNewPropName(e.target.value)}
              placeholder="e.g. Ocean Breeze Villas"
              className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">City</span>
              <input
                required
                value={newPropCity}
                onChange={(e) => setNewPropCity(e.target.value)}
                placeholder="Galle"
                className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Country</span>
              <input
                required
                value={newPropCountry}
                onChange={(e) => setNewPropCountry(e.target.value)}
                placeholder="Sri Lanka"
                className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-sm"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Currency Code</span>
            <select
              value={newPropCurrency}
              onChange={(e) => setNewPropCurrency(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-sm"
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="LKR">LKR (Rs)</option>
              <option value="INR">INR (₹)</option>
              <option value="CHF">CHF (Fr)</option>
              <option value="AED">AED</option>
            </select>
          </label>
          {newPropError && (
            <div className="rounded bg-light-error-container text-light-on-error-container px-3 py-2 text-body-sm">
              {newPropError}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddPropOpen(false)}
              className="rounded border border-light-outline-variant px-4 py-2 font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={newPropSaving}
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md disabled:opacity-60"
            >
              {newPropSaving ? "Creating..." : "Create & Configure"}
            </button>
          </div>
        </form>
      </Modal>
    </AppContext.Provider>
  );
}
