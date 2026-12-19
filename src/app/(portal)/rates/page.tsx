"use client";

import React, { useEffect, useState } from "react";
import { useAppContext } from "@/components/AppShell";
import { useServiceData } from "@/components/BackendProvider";
import { HolidayPricingRadarPanel } from "@/components/OwnerWowPanels";
import { RateCalendarPanel } from "@/components/RateCalendarPanel";
import { apiFetch } from "@/lib/api";

interface RoomTypeItem {
  id: string;
  code?: string;
  name: string;
  category?: string;
  baseRate: number;
  minRateFloor?: number;
  maxRateCeiling?: number;
  maxAdults?: number;
  maxChildren?: number;
  baseOccupancy?: number;
  extraAdultRate?: number;
  extraChildRate?: number;
}

function formatCategoryPrefix(cat?: string) {
  if (cat === "villa") return "[Villa] ";
  if (cat === "dormitory_hall") return "[Dorm Hall] ";
  if (cat === "dormitory_bed") return "[Dorm Bed] ";
  return "";
}

type RuleType = "season" | "holiday" | "weekend" | "weekday" | "special_offer";

interface RatePlanItem {
  id: string;
  roomTypeId: string | null;
  roomTypeName: string;
  name: string;
  startDate: string;
  endDate: string;
  daysOfWeek: number[];
  modifierType: "fixed" | "percent" | "delta";
  modifierValue: number;
  minNights: number;
  maxNights?: number | null;
  priority: number;
  ruleType?: RuleType;
  advanceMinDays?: number | null;
  advanceMaxDays?: number | null;
  isStackable?: boolean;
}

interface PackageItem {
  id: string;
  code: string;
  name: string;
  description: string;
  mealPlanCode: string | null;
  includedItems: string[];
  pricingMode: "per_person_per_night" | "per_room_per_night" | "flat_per_stay";
  adultPrice: number;
  childPrice: number;
  flatPrice: number;
  discountPct: number;
  minNights: number;
  validFrom: string | null;
  validTo: string | null;
  roomTypeId: string | null;
  roomTypeName: string;
}

interface MealPlanItem {
  id: string;
  code: string;
  name: string;
  adultSupplement: number;
  childSupplement: number;
}

interface PromoItem {
  id: string;
  code: string;
  description: string;
  discountType: "percent" | "fixed";
  discountValue: number;
  validFrom: string | null;
  validTo: string | null;
  maxUses: number | null;
  currentUses: number;
  minNights?: number;
  minSubtotal?: number;
}

interface QuoteResult {
  currencyCode: string;
  roomTypeName: string;
  nights: number;
  adults?: number;
  children?: number;
  nightlyBreakdown: {
    date: string;
    baseRate: number;
    roomRate?: number;
    occupancySurcharge?: number;
    packageSurcharge?: number;
    effectiveRate: number;
    appliedPlan: string | null;
    offerApplied?: string | null;
  }[];
  roomOnlySubtotal?: number;
  occupancySurchargeTotal?: number;
  packageTotal?: number;
  packageApplied?: string | null;
  specialOfferDiscountTotal?: number;
  roomSubtotal: number;
  discountAmount: number;
  promoApplied: string | null;
  serviceChargeAmount: number;
  taxAmount: number;
  totalAmount: number;
  taxMode: string;
}

type CancelFeeType = "free" | "first_night" | "n_nights" | "percent_total" | "fixed" | "full_stay";

interface CancelTierItem {
  minDaysBefore: number;
  maxDaysBefore: number | null;
  feeType: CancelFeeType;
  feeValue: number;
  label: string;
}

interface CancellationPolicyItem {
  id: string;
  code: string;
  name: string;
  description: string;
  channel: string;
  roomTypeId: string | null;
  roomTypeName: string;
  isDefault: boolean;
  tiers: CancelTierItem[];
  noShowFeeType: CancelFeeType;
  noShowFeeValue: number;
}

interface CancelPreviewResult {
  policyId: string | null;
  policyName: string;
  daysBeforeArrival: number;
  matchedRuleLabel: string;
  feeType: string;
  penaltyFee: number;
  refundAmount: number;
  additionalChargeDue: number;
  retainedPaidAmount: number;
  explanation: string;
}

const DOW_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const RULE_TYPE_BADGE: Record<RuleType, { label: string; cls: string }> = {
  season: { label: "Season", cls: "bg-indigo-100 text-indigo-800 border-indigo-200" },
  holiday: { label: "Holiday", cls: "bg-rose-100 text-rose-800 border-rose-200" },
  weekend: { label: "Weekend", cls: "bg-amber-100 text-amber-900 border-amber-200" },
  weekday: { label: "Weekday", cls: "bg-sky-100 text-sky-800 border-sky-200" },
  special_offer: { label: "Special Offer", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" },
};

export default function RatesAndPromosPage() {
  const { selectedProperty } = useAppContext();
  const currency = selectedProperty.currencyCode || "USD";

  const { data: roomTypes, reload: reloadRoomTypes } = useServiceData<RoomTypeItem[]>("/room-types", []);
  const { data: ratePlans, reload: reloadPlans } = useServiceData<RatePlanItem[]>("/rate-plans", []);
  const { data: packages, reload: reloadPackages } = useServiceData<PackageItem[]>("/packages", []);
  const { data: mealPlans } = useServiceData<MealPlanItem[]>("/meal-plans", []);
  const { data: promos, reload: reloadPromos } = useServiceData<PromoItem[]>("/promo-codes", []);
  const { data: cancelPolicies, reload: reloadCancelPolicies } = useServiceData<CancellationPolicyItem[]>(
    "/cancellation-policies",
    []
  );

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Room Type Base & Occupancy Rate Editor State
  const [rtEdits, setRtEdits] = useState<
    Record<
      string,
      { baseRate: string; baseOccupancy: string; extraAdultRate: string; extraChildRate: string; minFloor: string; maxCeil: string }
    >
  >({});
  const [savingRtId, setSavingRtId] = useState<string | null>(null);

  useEffect(() => {
    const next: typeof rtEdits = {};
    roomTypes.forEach((rt) => {
      next[rt.id] = {
        baseRate: String(rt.baseRate ?? 0),
        baseOccupancy: String(rt.baseOccupancy ?? 2),
        extraAdultRate: String(rt.extraAdultRate ?? 0),
        extraChildRate: String(rt.extraChildRate ?? 0),
        minFloor: String(rt.minRateFloor ?? 0),
        maxCeil: String(rt.maxRateCeiling ?? 100000),
      };
    });
    setRtEdits(next);
  }, [roomTypes]);

  // Rate Plan / Special Offer form
  const [rpName, setRpName] = useState("");
  const [rpTypeId, setRpTypeId] = useState("");
  const [rpRuleType, setRpRuleType] = useState<RuleType>("weekend");
  const [rpStart, setRpStart] = useState(new Date().toISOString().slice(0, 10));
  const [rpEnd, setRpEnd] = useState("2027-12-31");
  const [rpDays, setRpDays] = useState<number[]>([4, 5]);
  const [rpModType, setRpModType] = useState<"percent" | "fixed" | "delta">("percent");
  const [rpModVal, setRpModVal] = useState("20");
  const [rpMinNights, setRpMinNights] = useState("1");
  const [rpAdvMin, setRpAdvMin] = useState("");
  const [rpAdvMax, setRpAdvMax] = useState("");
  const [rpPriority, setRpPriority] = useState("20");
  const [rpStackable, setRpStackable] = useState(false);

  // Packages form
  const [pkCode, setPkCode] = useState("");
  const [pkName, setPkName] = useState("");
  const [pkDesc, setPkDesc] = useState("");
  const [pkMealCode, setPkMealCode] = useState("");
  const [pkItemsText, setPkItemsText] = useState("Daily Breakfast, Welcome Drink");
  const [pkPricingMode, setPkPricingMode] = useState<"per_person_per_night" | "per_room_per_night" | "flat_per_stay">("per_person_per_night");
  const [pkAdultPrice, setPkAdultPrice] = useState("20");
  const [pkChildPrice, setPkChildPrice] = useState("10");
  const [pkFlatPrice, setPkFlatPrice] = useState("0");
  const [pkDiscPct, setPkDiscPct] = useState("0");
  const [pkMinNights, setPkMinNights] = useState("1");
  const [pkRtId, setPkRtId] = useState("");

  // Promo form
  const [prCode, setPrCode] = useState("");
  const [prDesc, setPrDesc] = useState("");
  const [prType, setPrType] = useState<"percent" | "fixed">("percent");
  const [prVal, setPrVal] = useState("10");
  const [prValidFrom, setPrValidFrom] = useState("");
  const [prValidTo, setPrValidTo] = useState("");
  const [prMaxUses, setPrMaxUses] = useState("");
  const [prMinNights, setPrMinNights] = useState("1");
  const [prMinSubtotal, setPrMinSubtotal] = useState("0");

  // Live Multi-Factor Quote Simulator
  const [simTypeId, setSimTypeId] = useState("");
  const [simCheckIn, setSimCheckIn] = useState(new Date().toISOString().slice(0, 10));
  const [simCheckOut, setSimCheckOut] = useState(
    new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  );
  const [simAdults, setSimAdults] = useState("2");
  const [simChildren, setSimChildren] = useState("0");
  const [simBoard, setSimBoard] = useState(""); // "" | "PKG:CODE" | "MEAL:CODE"
  const [simPromo, setSimPromo] = useState("");
  const [quote, setQuote] = useState<QuoteResult | null>(null);

  // B8 Cancellation Policy Builder & Simulator
  const [cpName, setCpName] = useState("");
  const [cpDesc, setCpDesc] = useState("");
  const [cpChannel, setCpChannel] = useState("All");
  const [cpRtId, setCpRtId] = useState("");
  const [cpDefault, setCpDefault] = useState(true);
  const [cpNoShowType, setCpNoShowType] = useState<CancelFeeType>("first_night");
  const [cpNoShowVal, setCpNoShowVal] = useState("1");
  const [cpTiers, setCpTiers] = useState<CancelTierItem[]>([
    { minDaysBefore: 14, maxDaysBefore: null, feeType: "free", feeValue: 0, label: "14+ days before arrival: Free cancellation" },
    { minDaysBefore: 3, maxDaysBefore: 13, feeType: "percent_total", feeValue: 50, label: "3-13 days before arrival: 50% stay penalty" },
    { minDaysBefore: 0, maxDaysBefore: 2, feeType: "full_stay", feeValue: 100, label: "0-2 days before arrival: 100% stay charge" },
  ]);
  const [cpSimPolicyId, setCpSimPolicyId] = useState("");
  const [cpSimCheckIn, setCpSimCheckIn] = useState(() => new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10));
  const [cpSimCancelDate, setCpSimCancelDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [cpSimTotal, setCpSimTotal] = useState("600");
  const [cpSimNightly, setCpSimNightly] = useState("200");
  const [cpSimNights, setCpSimNights] = useState("3");
  const [cpSimPaid, setCpSimPaid] = useState("300");
  const [cpPreview, setCpPreview] = useState<CancelPreviewResult | null>(null);

  const toggleDay = (d: number) => {
    setRpDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));
  };

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4500);
  };

  const handleSaveRoomTypeRates = async (rtId: string, rtName: string) => {
    const ed = rtEdits[rtId];
    if (!ed) return;
    setSavingRtId(rtId);
    setError(null);
    try {
      await apiFetch(`/room-types/${encodeURIComponent(rtId)}`, {
        method: "PATCH",
        body: JSON.stringify({
          baseRate: Number(ed.baseRate),
          baseOccupancy: Math.max(1, Number(ed.baseOccupancy) || 2),
          extraAdultRate: Math.max(0, Number(ed.extraAdultRate) || 0),
          extraChildRate: Math.max(0, Number(ed.extraChildRate) || 0),
          minRateFloor: Math.max(0, Number(ed.minFloor) || 0),
          maxRateCeiling: Math.max(1, Number(ed.maxCeil) || 100000),
        }),
      });
      await reloadRoomTypes();
      showToast(`Saved base & per-person occupancy pricing for ${rtName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update room type pricing");
    } finally {
      setSavingRtId(null);
    }
  };

  const applyPlanPreset = (preset: "weekend" | "weekday" | "early_bird" | "long_stay" | "last_minute" | "season") => {
    const today = new Date().toISOString().slice(0, 10);
    setRpStart(today);
    setRpEnd("2027-12-31");
    if (preset === "weekend") {
      setRpName("Weekend Surge (Fri–Sat)");
      setRpRuleType("weekend");
      setRpDays([4, 5]);
      setRpModType("percent");
      setRpModVal("20");
      setRpMinNights("1");
      setRpAdvMin("");
      setRpAdvMax("");
      setRpPriority("25");
      setRpStackable(false);
    } else if (preset === "weekday") {
      setRpName("Midweek Saver (Mon–Thu)");
      setRpRuleType("weekday");
      setRpDays([0, 1, 2, 3]);
      setRpModType("percent");
      setRpModVal("-10");
      setRpMinNights("1");
      setRpAdvMin("");
      setRpAdvMax("");
      setRpPriority("15");
      setRpStackable(false);
    } else if (preset === "early_bird") {
      setRpName("Early Bird Offer (14+ Days Advance)");
      setRpRuleType("special_offer");
      setRpDays([0, 1, 2, 3, 4, 5, 6]);
      setRpModType("percent");
      setRpModVal("-15");
      setRpMinNights("2");
      setRpAdvMin("14");
      setRpAdvMax("");
      setRpPriority("40");
      setRpStackable(true);
    } else if (preset === "long_stay") {
      setRpName("Stay 4+ Nights Offer (-12%)");
      setRpRuleType("special_offer");
      setRpDays([0, 1, 2, 3, 4, 5, 6]);
      setRpModType("percent");
      setRpModVal("-12");
      setRpMinNights("4");
      setRpAdvMin("");
      setRpAdvMax("");
      setRpPriority("35");
      setRpStackable(true);
    } else if (preset === "last_minute") {
      setRpName("Last-Minute Deal (<= 2 Days)");
      setRpRuleType("special_offer");
      setRpDays([0, 1, 2, 3, 4, 5, 6]);
      setRpModType("percent");
      setRpModVal("-18");
      setRpMinNights("1");
      setRpAdvMin("");
      setRpAdvMax("2");
      setRpPriority("45");
      setRpStackable(true);
    } else {
      setRpName("Peak Winter Season");
      setRpRuleType("season");
      setRpDays([0, 1, 2, 3, 4, 5, 6]);
      setRpModType("percent");
      setRpModVal("35");
      setRpMinNights("2");
      setRpAdvMin("");
      setRpAdvMax("");
      setRpPriority("50");
      setRpStackable(false);
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch("/rate-plans", {
        method: "POST",
        body: JSON.stringify({
          name: rpName.trim(),
          roomTypeId: rpTypeId || null,
          startDate: rpStart,
          endDate: rpEnd,
          daysOfWeek: rpDays.length > 0 ? rpDays : [0, 1, 2, 3, 4, 5, 6],
          modifierType: rpModType,
          modifierValue: Number(rpModVal),
          minNights: Math.max(1, Number(rpMinNights) || 1),
          priority: Math.max(1, Math.min(100, Number(rpPriority) || 20)),
          ruleType: rpRuleType,
          advanceMinDays: rpAdvMin !== "" ? Number(rpAdvMin) : null,
          advanceMaxDays: rpAdvMax !== "" ? Number(rpAdvMax) : null,
          isStackable: rpStackable || rpRuleType === "special_offer",
        }),
      });
      setRpName("");
      await reloadPlans();
      showToast("Rate plan / offer rule saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save rate plan");
    }
  };

  const handleDeletePlan = async (id: string) => {
    await apiFetch(`/rate-plans/${id}`, { method: "DELETE" });
    await reloadPlans();
  };

  const applyPackagePreset = (preset: "bb" | "hb" | "honeymoon") => {
    if (preset === "bb") {
      setPkCode("BB_PKG");
      setPkName("Bed & Breakfast Stay Package");
      setPkDesc("Nightly stay with curated island buffet breakfast for all guests.");
      setPkMealCode("BB");
      setPkItemsText("Daily Buffet Breakfast, Welcome Refreshment, Late Check-out Request");
      setPkPricingMode("per_person_per_night");
      setPkAdultPrice("18");
      setPkChildPrice("9");
      setPkFlatPrice("0");
      setPkDiscPct("0");
      setPkMinNights("1");
    } else if (preset === "hb") {
      setPkCode("HB_PKG");
      setPkName("Half Board Resort Package");
      setPkDesc("Room + Daily Breakfast & 3-Course Dinner per guest.");
      setPkMealCode("HB");
      setPkItemsText("Daily Breakfast, Daily Dinner, Pool Towel Service");
      setPkPricingMode("per_person_per_night");
      setPkAdultPrice("38");
      setPkChildPrice("18");
      setPkFlatPrice("0");
      setPkDiscPct("5");
      setPkMinNights("2");
    } else {
      setPkCode("ROMANCE");
      setPkName("Coastal Honeymoon Escape");
      setPkDesc("Room + candlelit beach dinner, sparkling arrival amenities & airport transfer.");
      setPkMealCode("BB");
      setPkItemsText("Romantic Room Setup, Candlelit Dinner for 2, Airport Pickup");
      setPkPricingMode("flat_per_stay");
      setPkAdultPrice("0");
      setPkChildPrice("0");
      setPkFlatPrice("120");
      setPkDiscPct("0");
      setPkMinNights("2");
    }
  };

  const handleCreatePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch("/packages", {
        method: "POST",
        body: JSON.stringify({
          code: pkCode.trim().toUpperCase(),
          name: pkName.trim(),
          description: pkDesc.trim(),
          mealPlanCode: pkMealCode.trim().toUpperCase() || null,
          includedItems: pkItemsText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          pricingMode: pkPricingMode,
          adultPrice: Math.max(0, Number(pkAdultPrice) || 0),
          childPrice: Math.max(0, Number(pkChildPrice) || 0),
          flatPrice: Math.max(0, Number(pkFlatPrice) || 0),
          discountPct: Math.max(0, Math.min(100, Number(pkDiscPct) || 0)),
          minNights: Math.max(1, Number(pkMinNights) || 1),
          roomTypeId: pkRtId || null,
        }),
      });
      setPkCode("");
      setPkName("");
      setPkDesc("");
      await reloadPackages();
      showToast("Package saved & available for direct and desk bookings.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save package");
    }
  };

  const handleDeletePackage = async (id: string) => {
    await apiFetch(`/packages/${id}`, { method: "DELETE" });
    await reloadPackages();
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch("/promo-codes", {
        method: "POST",
        body: JSON.stringify({
          code: prCode.trim().toUpperCase(),
          description: prDesc.trim(),
          discountType: prType,
          discountValue: Number(prVal),
          validFrom: prValidFrom || null,
          validTo: prValidTo || null,
          maxUses: prMaxUses ? Number(prMaxUses) : null,
          minNights: Math.max(1, Number(prMinNights) || 1),
          minSubtotal: Math.max(0, Number(prMinSubtotal) || 0),
        }),
      });
      setPrCode("");
      setPrDesc("");
      setPrValidFrom("");
      setPrValidTo("");
      setPrMaxUses("");
      await reloadPromos();
      showToast("Promo code created.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save promo code");
    }
  };

  const handleDeletePromo = async (id: string) => {
    await apiFetch(`/promo-codes/${id}`, { method: "DELETE" });
    await reloadPromos();
  };

  const applyPolicyPreset = (preset: "flexible" | "resort_strict" | "non_refundable") => {
    if (preset === "flexible") {
      setCpName("Flexible 7-Day Tiered");
      setCpDesc("Free cancellation up to 7 days before arrival; 1 night fee within 1-6 days; full stay under 24h.");
      setCpNoShowType("first_night");
      setCpNoShowVal("1");
      setCpTiers([
        { minDaysBefore: 7, maxDaysBefore: null, feeType: "free", feeValue: 0, label: "7+ days before arrival: Free cancellation" },
        { minDaysBefore: 1, maxDaysBefore: 6, feeType: "first_night", feeValue: 1, label: "1-6 days before arrival: First night charge" },
        { minDaysBefore: 0, maxDaysBefore: 0, feeType: "full_stay", feeValue: 100, label: "Same-day cancel: 100% stay charge" },
      ]);
    } else if (preset === "resort_strict") {
      setCpName("Resort 14-Day Peak Policy");
      setCpDesc("Free up to 14 days prior; 50% fee 3-13 days prior; 100% within 48h.");
      setCpNoShowType("full_stay");
      setCpNoShowVal("100");
      setCpTiers([
        { minDaysBefore: 14, maxDaysBefore: null, feeType: "free", feeValue: 0, label: "14+ days before arrival: Free cancellation" },
        { minDaysBefore: 3, maxDaysBefore: 13, feeType: "percent_total", feeValue: 50, label: "3-13 days before arrival: 50% penalty" },
        { minDaysBefore: 0, maxDaysBefore: 2, feeType: "full_stay", feeValue: 100, label: "0-2 days before arrival: 100% non-refundable" },
      ]);
    } else {
      setCpName("Non-Refundable Advance Saver");
      setCpDesc("Non-refundable prepaid booking at any time before check-in.");
      setCpNoShowType("full_stay");
      setCpNoShowVal("100");
      setCpTiers([
        { minDaysBefore: 0, maxDaysBefore: null, feeType: "full_stay", feeValue: 100, label: "Any time: 100% non-refundable" },
      ]);
    }
  };

  const handleCreateCancelPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cpName.trim().length < 2 || cpTiers.length === 0) return;
    setError(null);
    try {
      await apiFetch("/cancellation-policies", {
        method: "POST",
        body: JSON.stringify({
          name: cpName.trim(),
          description: cpDesc.trim(),
          channel: cpChannel,
          roomTypeId: cpRtId || null,
          isDefault: cpDefault,
          noShowFeeType: cpNoShowType,
          noShowFeeValue: Math.max(0, Number(cpNoShowVal) || 0),
          tiers: cpTiers,
        }),
      });
      setCpName("");
      setCpDesc("");
      await reloadCancelPolicies();
      showToast("Cancellation policy saved and active for live bookings & cancellations.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save cancellation policy");
    }
  };

  const handleSetDefaultPolicy = async (policyId: string) => {
    try {
      await apiFetch(`/cancellation-policies/${encodeURIComponent(policyId)}`, {
        method: "PATCH",
        body: JSON.stringify({ isDefault: true }),
      });
      await reloadCancelPolicies();
      showToast("Updated property default cancellation policy.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to set default policy");
    }
  };

  const handleDeleteCancelPolicy = async (policyId: string) => {
    await apiFetch(`/cancellation-policies/${encodeURIComponent(policyId)}`, { method: "DELETE" });
    await reloadCancelPolicies();
  };

  const handleSimulateCancelPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiFetch<CancelPreviewResult>("/cancellation-policies/preview", {
        method: "POST",
        body: JSON.stringify({
          policyId: cpSimPolicyId || cancelPolicies[0]?.id || null,
          checkInDate: cpSimCheckIn,
          cancelDate: cpSimCancelDate,
          totalAmount: Math.max(1, Number(cpSimTotal) || 100),
          nightlyRate: Math.max(0, Number(cpSimNightly) || 100),
          nights: Math.max(1, Number(cpSimNights) || 1),
          paidAmount: Math.max(0, Number(cpSimPaid) || 0),
        }),
      });
      setCpPreview(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to simulate cancellation fee");
    }
  };

  const handleSimulateQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetType = simTypeId || roomTypes[0]?.id;
    if (!targetType) return;
    setError(null);
    const packageCode = simBoard.startsWith("PKG:") ? simBoard.slice(4) : null;
    const mealPlanCode = simBoard.startsWith("MEAL:") ? simBoard.slice(5) : null;
    try {
      const res = await apiFetch<QuoteResult>("/rate-plans/quote", {
        method: "POST",
        body: JSON.stringify({
          roomTypeId: targetType,
          checkIn: simCheckIn,
          checkOut: simCheckOut,
          adults: Math.max(1, Number(simAdults) || 2),
          children: Math.max(0, Number(simChildren) || 0),
          packageCode,
          mealPlanCode,
          promoCode: simPromo.trim() || null,
        }),
      });
      setQuote(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not simulate quote");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-headline-sm text-light-on-surface">
          Revenue &amp; Rate Management
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Configure room-type nightly rates, extra-person occupancy charges, weekday/weekend rules, seasonal &amp; holiday calendars, special offers, packages, and promo codes for {selectedProperty.name} ({currency} · {selectedProperty.taxMode} tax {selectedProperty.taxRatePct}%).
        </p>
      </div>

      {notice && (
        <div className="rounded border border-success/40 bg-success-container/40 px-4 py-2.5 text-body-sm text-on-success-container">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded border border-light-error/40 bg-light-error-container/60 px-4 py-2.5 text-body-sm text-light-on-error-container">
          {error}
        </div>
      )}

      {/* 1. Room Type Base & Per-Person Occupancy Matrix */}
      <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-3">
        <div>
          <h2 className="font-headline text-title-md">Base Nightly Rates &amp; Per-Person Occupancy Pricing</h2>
          <p className="text-body-sm text-light-on-surface-variant">
            Set each category&apos;s nightly base rate, included adult count, extra adult/child per-night charges, and rate guardrails.
          </p>
        </div>
        {roomTypes.length === 0 ? (
          <p className="text-body-sm text-light-on-surface-variant">No room types configured yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-light-outline-variant text-[11px] uppercase tracking-wide text-light-on-surface-variant">
                  <th className="py-2 pr-3">Accommodation Type</th>
                  <th className="py-2 px-2">Base Rate ({currency})</th>
                  <th className="py-2 px-2">Included Guests</th>
                  <th className="py-2 px-2">Extra Adult / nt</th>
                  <th className="py-2 px-2">Extra Child / nt</th>
                  <th className="py-2 px-2">Min Floor</th>
                  <th className="py-2 px-2">Max Ceiling</th>
                  <th className="py-2 pl-2 text-right">Save</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {roomTypes.map((rt) => {
                  const ed = rtEdits[rt.id] || {
                    baseRate: String(rt.baseRate),
                    baseOccupancy: String(rt.baseOccupancy ?? 2),
                    extraAdultRate: String(rt.extraAdultRate ?? 0),
                    extraChildRate: String(rt.extraChildRate ?? 0),
                    minFloor: String(rt.minRateFloor ?? 0),
                    maxCeil: String(rt.maxRateCeiling ?? 100000),
                  };
                  return (
                    <tr key={rt.id} className="hover:bg-light-surface-container-low/50">
                      <td className="py-2.5 pr-3">
                        <div className="font-label text-label-md">
                          {formatCategoryPrefix(rt.category)}
                          {rt.name}
                        </div>
                        <div className="text-[11px] text-light-on-surface-variant">
                          Max {rt.maxAdults ?? 2}A / {rt.maxChildren ?? 0}C
                        </div>
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={ed.baseRate}
                          onChange={(e) =>
                            setRtEdits((prev) => ({ ...prev, [rt.id]: { ...ed, baseRate: e.target.value } }))
                          }
                          className="w-24 rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min="1"
                          max={rt.maxAdults ?? 20}
                          value={ed.baseOccupancy}
                          onChange={(e) =>
                            setRtEdits((prev) => ({ ...prev, [rt.id]: { ...ed, baseOccupancy: e.target.value } }))
                          }
                          className="w-16 rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={ed.extraAdultRate}
                          onChange={(e) =>
                            setRtEdits((prev) => ({ ...prev, [rt.id]: { ...ed, extraAdultRate: e.target.value } }))
                          }
                          className="w-24 rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={ed.extraChildRate}
                          onChange={(e) =>
                            setRtEdits((prev) => ({ ...prev, [rt.id]: { ...ed, extraChildRate: e.target.value } }))
                          }
                          className="w-24 rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={ed.minFloor}
                          onChange={(e) =>
                            setRtEdits((prev) => ({ ...prev, [rt.id]: { ...ed, minFloor: e.target.value } }))
                          }
                          className="w-20 rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          step="0.01"
                          min="1"
                          value={ed.maxCeil}
                          onChange={(e) =>
                            setRtEdits((prev) => ({ ...prev, [rt.id]: { ...ed, maxCeil: e.target.value } }))
                          }
                          className="w-24 rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 pl-2 text-right">
                        <button
                          type="button"
                          disabled={savingRtId === rt.id}
                          onClick={() => handleSaveRoomTypeRates(rt.id, rt.name)}
                          className="rounded bg-light-primary text-light-on-primary px-3 py-1.5 text-xs font-label disabled:opacity-50"
                        >
                          {savingRtId === rt.id ? "Saving..." : "Save"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <HolidayPricingRadarPanel existingPlans={ratePlans} onRateCreated={reloadPlans} />

      <RateCalendarPanel onUpdated={reloadPlans} />

      {/* 2. Seasons, Holidays, Weekday/Weekend & Special Offers + Simulator */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-headline text-title-md">Seasons, Holidays, Weekdays &amp; Special Offers</h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["weekend", "Weekend +20%"],
                ["weekday", "Weekday -10%"],
                ["season", "Peak Season +35%"],
                ["early_bird", "Early Bird -15% (14d+)"],
                ["long_stay", "Stay 4+ Nights -12%"],
                ["last_minute", "Last-Minute -18%"],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => applyPlanPreset(k)}
                className="rounded-full border border-light-outline-variant bg-light-surface-container-low px-2.5 py-1 text-[11px] font-label hover:border-light-primary"
              >
                + {lbl}
              </button>
            ))}
          </div>

          <form onSubmit={handleCreatePlan} className="space-y-3 bg-light-surface-container-low p-4 rounded-lg border border-light-outline-variant">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Rule name (e.g. Early Bird 14+ Days)"
                value={rpName}
                onChange={(e) => setRpName(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              />
              <select
                value={rpRuleType}
                onChange={(e) => {
                  const v = e.target.value as RuleType;
                  setRpRuleType(v);
                  if (v === "special_offer") setRpStackable(true);
                }}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              >
                <option value="season">Season Period</option>
                <option value="holiday">Holiday Period</option>
                <option value="weekend">Weekend Rate</option>
                <option value="weekday">Weekday Rate</option>
                <option value="special_offer">Special Offer (Early Bird / Long Stay / Deal)</option>
              </select>
              <select
                value={rpTypeId}
                onChange={(e) => setRpTypeId(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              >
                <option value="">All Room Types</option>
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {formatCategoryPrefix(rt.category)}
                    {rt.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="1"
                  max="90"
                  title="Minimum nights required"
                  placeholder="Min Nts"
                  value={rpMinNights}
                  onChange={(e) => setRpMinNights(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 font-mono text-xs"
                />
                <input
                  type="number"
                  min="1"
                  max="100"
                  title="Priority (higher wins)"
                  placeholder="Priority"
                  value={rpPriority}
                  onChange={(e) => setRpPriority(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 font-mono text-xs"
                />
              </div>
              <input
                type="date"
                required
                value={rpStart}
                onChange={(e) => setRpStart(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
              />
              <input
                type="date"
                required
                value={rpEnd}
                onChange={(e) => setRpEnd(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
              />
              <select
                value={rpModType}
                onChange={(e) => setRpModType(e.target.value as "percent" | "fixed" | "delta")}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              >
                <option value="percent">% Adjustment (+20 or -15)</option>
                <option value="fixed">Fixed Nightly Rate ({currency})</option>
                <option value="delta">Flat Amount (+/- {currency})</option>
              </select>
              <input
                type="number"
                step="0.01"
                required
                value={rpModVal}
                onChange={(e) => setRpModVal(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
              />
              <input
                type="number"
                min="0"
                placeholder="Min advance days (Early Bird, opt.)"
                value={rpAdvMin}
                onChange={(e) => setRpAdvMin(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-xs"
              />
              <input
                type="number"
                min="0"
                placeholder="Max advance days (Last-Min, opt.)"
                value={rpAdvMax}
                onChange={(e) => setRpAdvMax(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {DOW_LABELS.map((lbl, idx) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => toggleDay(idx)}
                    className={`px-2.5 py-1 rounded text-label-sm font-label border ${
                      rpDays.includes(idx)
                        ? "bg-light-primary text-light-on-primary border-light-primary"
                        : "bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface-variant"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs font-label">
                <input
                  type="checkbox"
                  checked={rpStackable || rpRuleType === "special_offer"}
                  onChange={(e) => setRpStackable(e.target.checked)}
                />
                Stackable on seasonal rates
              </label>
            </div>

            <button
              type="submit"
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
            >
              + Save Rate Rule / Offer
            </button>
          </form>

          <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-lg">
            {ratePlans.length === 0 ? (
              <p className="p-4 text-body-sm text-light-on-surface-variant">
                No seasonal, weekend, or offer rules yet.
              </p>
            ) : (
              ratePlans.map((rp) => {
                const badge = RULE_TYPE_BADGE[rp.ruleType || "season"] || RULE_TYPE_BADGE.season;
                return (
                  <div key={rp.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-label text-label-md">{rp.name}</span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                        {rp.isStackable && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-700">
                            Stackable
                          </span>
                        )}
                      </div>
                      <div className="text-body-sm text-light-on-surface-variant">
                        {rp.roomTypeName} · {rp.startDate} → {rp.endDate} ·{" "}
                        {rp.modifierType === "percent"
                          ? `${rp.modifierValue >= 0 ? "+" : ""}${rp.modifierValue}%`
                          : rp.modifierType === "fixed"
                          ? `${currency} ${rp.modifierValue.toFixed(2)} fixed`
                          : `${rp.modifierValue >= 0 ? "+" : ""}${currency} ${rp.modifierValue.toFixed(2)}`}
                        {rp.minNights > 1 ? ` · Min ${rp.minNights} nts` : ""}
                        {rp.advanceMinDays !== null && rp.advanceMinDays !== undefined
                          ? ` · ${rp.advanceMinDays}d+ advance`
                          : ""}
                        {rp.advanceMaxDays !== null && rp.advanceMaxDays !== undefined
                          ? ` · <=${rp.advanceMaxDays}d last-min`
                          : ""}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeletePlan(rp.id)}
                      className="text-label-sm font-label text-light-error hover:underline shrink-0"
                    >
                      Delete
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* 3. Live Multi-Factor Price & Occupancy Quote Simulator */}
        <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
          <div>
            <h2 className="font-headline text-title-md">Live Rate Simulator (Room + People + Package + Offers)</h2>
            <p className="text-body-sm text-light-on-surface-variant">
              Test exact Cloudbeds/Mews-style pricing across room type, nights, adult/child occupancy, packages, special offers &amp; promo codes.
            </p>
          </div>
          <form onSubmit={handleSimulateQuote} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={simTypeId || roomTypes[0]?.id || ""}
              onChange={(e) => setSimTypeId(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            >
              {roomTypes.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {formatCategoryPrefix(rt.category)}
                  {rt.name} ({currency} {rt.baseRate}/nt)
                </option>
              ))}
            </select>
            <select
              value={simBoard}
              onChange={(e) => setSimBoard(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 text-body-sm"
            >
              <option value="">Room Only (No Package / Meals)</option>
              {packages.map((p) => (
                <option key={p.id} value={`PKG:${p.code}`}>
                  Package: {p.name}
                </option>
              ))}
              {mealPlans
                .filter((m) => m.code !== "RO")
                .map((m) => (
                  <option key={m.id} value={`MEAL:${m.code}`}>
                    Meal Plan: {m.code} — {m.name} (+{currency} {m.adultSupplement}/A, {m.childSupplement}/C)
                  </option>
                ))}
            </select>
            <input
              type="date"
              value={simCheckIn}
              onChange={(e) => setSimCheckIn(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
            />
            <input
              type="date"
              value={simCheckOut}
              onChange={(e) => setSimCheckOut(e.target.value)}
              className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-0.5 text-[11px] text-light-on-surface-variant">
                Adults
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={simAdults}
                  onChange={(e) => setSimAdults(e.target.value)}
                  className="rounded border border-light-outline-variant px-2.5 py-1.5 font-mono text-sm text-light-on-surface"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[11px] text-light-on-surface-variant">
                Children
                <input
                  type="number"
                  min="0"
                  max="20"
                  value={simChildren}
                  onChange={(e) => setSimChildren(e.target.value)}
                  className="rounded border border-light-outline-variant px-2.5 py-1.5 font-mono text-sm text-light-on-surface"
                />
              </label>
            </div>
            <input
              placeholder="Promo code (optional)"
              value={simPromo}
              onChange={(e) => setSimPromo(e.target.value.toUpperCase())}
              className="rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
            />
            <button
              type="submit"
              disabled={roomTypes.length === 0}
              className="sm:col-span-2 rounded border border-light-primary bg-light-primary/5 text-light-primary hover:bg-light-primary-container/30 py-2 font-label text-label-md disabled:opacity-50"
            >
              Calculate Night-by-Night Quote
            </button>
          </form>

          {quote && (
            <div className="rounded-lg bg-light-surface-container-low p-4 space-y-2 text-body-sm">
              <div className="font-label text-label-md">
                {quote.roomTypeName} · {quote.nights} nights · {quote.adults ?? simAdults}A / {quote.children ?? simChildren}C ({quote.taxMode} tax)
              </div>
              <div className="space-y-1 border-y border-light-outline-variant py-2">
                {quote.nightlyBreakdown.map((n) => (
                  <div key={n.date} className="flex justify-between font-mono text-xs gap-2">
                    <span className="truncate">
                      {n.date} {n.appliedPlan ? `(${n.appliedPlan})` : ""}
                    </span>
                    <span className="shrink-0">
                      {quote.currencyCode} {n.effectiveRate.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
              {typeof quote.roomOnlySubtotal === "number" && (
                <div className="flex justify-between">
                  <span>Room Charges Subtotal</span>
                  <span className="font-mono">{quote.currencyCode} {quote.roomOnlySubtotal.toFixed(2)}</span>
                </div>
              )}
              {(quote.occupancySurchargeTotal ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span>Extra Person Occupancy Surcharge</span>
                  <span className="font-mono">+{quote.currencyCode} {quote.occupancySurchargeTotal!.toFixed(2)}</span>
                </div>
              )}
              {(quote.packageTotal ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span>Package / Meals ({quote.packageApplied || "Meal Plan"})</span>
                  <span className="font-mono">+{quote.currencyCode} {quote.packageTotal!.toFixed(2)}</span>
                </div>
              )}
              {(quote.specialOfferDiscountTotal ?? 0) > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Special Offer Savings Included</span>
                  <span className="font-mono">-{quote.currencyCode} {quote.specialOfferDiscountTotal!.toFixed(2)}</span>
                </div>
              )}
              {quote.discountAmount > 0 && (
                <div className="flex justify-between text-success">
                  <span>Promo ({quote.promoApplied})</span>
                  <span className="font-mono">-{quote.currencyCode} {quote.discountAmount.toFixed(2)}</span>
                </div>
              )}
              {quote.serviceChargeAmount > 0 && (
                <div className="flex justify-between">
                  <span>Service Charge</span>
                  <span className="font-mono">{quote.currencyCode} {quote.serviceChargeAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Tax ({quote.taxMode})</span>
                <span className="font-mono">{quote.currencyCode} {quote.taxAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-headline text-title-md pt-1 border-t border-light-outline-variant">
                <span>Grand Total</span>
                <span className="font-mono">
                  {quote.currencyCode} {quote.totalAmount.toFixed(2)}
                </span>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* 4. Packages (Room + Meals / Experiences) & Promo Codes */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
          <div>
            <h2 className="font-headline text-title-md">Bookable Packages (Room + Meals / Extras)</h2>
            <p className="text-body-sm text-light-on-surface-variant">
              Create bundled rate packages sold on your booking engine, tape chart &amp; desk (per person/night, per room/night, or flat stay add-on).
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => applyPackagePreset("bb")}
              className="rounded-full border border-light-outline-variant bg-light-surface-container-low px-2.5 py-1 text-[11px] font-label hover:border-light-primary"
            >
              + Bed &amp; Breakfast
            </button>
            <button
              type="button"
              onClick={() => applyPackagePreset("hb")}
              className="rounded-full border border-light-outline-variant bg-light-surface-container-low px-2.5 py-1 text-[11px] font-label hover:border-light-primary"
            >
              + Half Board Resort
            </button>
            <button
              type="button"
              onClick={() => applyPackagePreset("honeymoon")}
              className="rounded-full border border-light-outline-variant bg-light-surface-container-low px-2.5 py-1 text-[11px] font-label hover:border-light-primary"
            >
              + Honeymoon Escape
            </button>
          </div>

          <form onSubmit={handleCreatePackage} className="space-y-3 bg-light-surface-container-low p-4 rounded-lg border border-light-outline-variant">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Code (e.g. HB_PKG)"
                value={pkCode}
                onChange={(e) => setPkCode(e.target.value.toUpperCase())}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
              />
              <input
                required
                placeholder="Package Name"
                value={pkName}
                onChange={(e) => setPkName(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              />
              <select
                value={pkPricingMode}
                onChange={(e) =>
                  setPkPricingMode(e.target.value as "per_person_per_night" | "per_room_per_night" | "flat_per_stay")
                }
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              >
                <option value="per_person_per_night">Per Person / Night (Adult + Child)</option>
                <option value="per_room_per_night">Per Room / Night</option>
                <option value="flat_per_stay">Flat Add-On per Stay</option>
              </select>
              <select
                value={pkRtId}
                onChange={(e) => setPkRtId(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              >
                <option value="">All Room Types</option>
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {rt.name}
                  </option>
                ))}
              </select>
              {pkPricingMode === "per_person_per_night" ? (
                <>
                  <label className="flex flex-col gap-0.5 text-[11px] text-light-on-surface-variant">
                    Adult Add-on / Night ({currency})
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={pkAdultPrice}
                      onChange={(e) => setPkAdultPrice(e.target.value)}
                      className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-mono text-sm text-light-on-surface"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5 text-[11px] text-light-on-surface-variant">
                    Child Add-on / Night ({currency})
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={pkChildPrice}
                      onChange={(e) => setPkChildPrice(e.target.value)}
                      className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-mono text-sm text-light-on-surface"
                    />
                  </label>
                </>
              ) : (
                <label className="flex flex-col gap-0.5 text-[11px] text-light-on-surface-variant sm:col-span-2">
                  Package Price ({currency})
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={pkFlatPrice}
                    onChange={(e) => setPkFlatPrice(e.target.value)}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-mono text-sm text-light-on-surface"
                  />
                </label>
              )}
              <label className="flex flex-col gap-0.5 text-[11px] text-light-on-surface-variant">
                Bundle Room Discount %
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={pkDiscPct}
                  onChange={(e) => setPkDiscPct(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-mono text-sm text-light-on-surface"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[11px] text-light-on-surface-variant">
                Min Nights
                <input
                  type="number"
                  min="1"
                  value={pkMinNights}
                  onChange={(e) => setPkMinNights(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-mono text-sm text-light-on-surface"
                />
              </label>
            </div>
            <input
              placeholder="Included items (comma separated, e.g. Breakfast, Dinner, Airport Transfer)"
              value={pkItemsText}
              onChange={(e) => setPkItemsText(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
            />
            <button
              type="submit"
              className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
            >
              + Save Package
            </button>
          </form>

          <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-lg">
            {packages.length === 0 ? (
              <p className="p-4 text-body-sm text-light-on-surface-variant">No custom packages yet.</p>
            ) : (
              packages.map((p) => (
                <div key={p.id} className="p-3.5 flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="font-label text-label-md">
                      <span className="font-mono text-light-primary mr-1.5">[{p.code}]</span>
                      {p.name}
                    </div>
                    <div className="text-xs text-light-on-surface-variant">
                      {p.pricingMode === "per_person_per_night"
                        ? `+${currency} ${p.adultPrice.toFixed(2)}/Adult · +${currency} ${p.childPrice.toFixed(2)}/Child per night`
                        : p.pricingMode === "per_room_per_night"
                        ? `+${currency} ${p.flatPrice.toFixed(2)}/room per night`
                        : `+${currency} ${p.flatPrice.toFixed(2)} flat per stay`}
                      {p.discountPct > 0 ? ` · ${p.discountPct}% off room` : ""} · {p.roomTypeName}
                    </div>
                    {p.includedItems.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {p.includedItems.map((it) => (
                          <span key={it} className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] text-emerald-900">
                            {it}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeletePackage(p.id)}
                    className="text-label-sm font-label text-light-error hover:underline shrink-0"
                  >
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Promo Codes */}
        <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-4">
          <h2 className="font-headline text-title-md">Direct Booking &amp; Campaign Promo Codes</h2>
          <form onSubmit={handleCreatePromo} className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-light-surface-container-low p-4 rounded-lg border border-light-outline-variant">
            <input
              required
              placeholder="Code (e.g. DIRECT10)"
              value={prCode}
              onChange={(e) => setPrCode(e.target.value.toUpperCase())}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
            />
            <input
              placeholder="Campaign description"
              value={prDesc}
              onChange={(e) => setPrDesc(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
            />
            <select
              value={prType}
              onChange={(e) => setPrType(e.target.value as "percent" | "fixed")}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
            >
              <option value="percent">Percentage Off (%)</option>
              <option value="fixed">Fixed Discount ({currency})</option>
            </select>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={prVal}
              onChange={(e) => setPrVal(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm"
            />
            <label className="flex flex-col gap-0.5 text-[11px] text-light-on-surface-variant">
              Valid From (Optional)
              <input
                type="date"
                value={prValidFrom}
                onChange={(e) => setPrValidFrom(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-mono text-xs text-light-on-surface"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] text-light-on-surface-variant">
              Valid To (Optional)
              <input
                type="date"
                value={prValidTo}
                onChange={(e) => setPrValidTo(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-mono text-xs text-light-on-surface"
              />
            </label>
            <input
              type="number"
              min="1"
              placeholder="Max redemptions (optional)"
              value={prMaxUses}
              onChange={(e) => setPrMaxUses(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="1"
                placeholder="Min Nights"
                title="Minimum nights"
                value={prMinNights}
                onChange={(e) => setPrMinNights(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 font-mono text-xs"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Min Spend"
                title="Minimum stay subtotal"
                value={prMinSubtotal}
                onChange={(e) => setPrMinSubtotal(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 font-mono text-xs"
              />
            </div>
            <button
              type="submit"
              className="sm:col-span-2 rounded bg-light-primary text-light-on-primary py-2 font-label text-label-md"
            >
              + Create Promo Code
            </button>
          </form>

          <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-lg">
            {promos.length === 0 ? (
              <p className="p-4 text-body-sm text-light-on-surface-variant">No promo codes active.</p>
            ) : (
              promos.map((p) => (
                <div key={p.id} className="p-3 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-mono-md font-semibold text-light-primary mr-2">
                      {p.code}
                    </span>
                    <span className="text-body-sm">
                      {p.discountType === "percent"
                        ? `${p.discountValue}% off`
                        : `${currency} ${p.discountValue.toFixed(2)} off`}
                    </span>
                    {p.description && (
                      <span className="text-body-sm text-light-on-surface-variant ml-2">
                        · {p.description}
                      </span>
                    )}
                    <div className="text-[11px] text-light-on-surface-variant">
                      Uses: {p.currentUses}
                      {p.maxUses ? `/${p.maxUses}` : " (unlimited)"}
                      {p.validFrom || p.validTo ? ` · ${p.validFrom || "Any"} → ${p.validTo || "Open"}` : ""}
                      {(p.minNights || 1) > 1 ? ` · Min ${p.minNights} nts` : ""}
                      {(p.minSubtotal || 0) > 0 ? ` · Min ${currency} ${p.minSubtotal}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeletePromo(p.id)}
                    className="text-label-sm font-label text-light-error hover:underline shrink-0"
                  >
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* 4. B8 Cancellation Policy Engine (Days Before Arrival Rules & Refund Calculator) */}
      <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-headline text-title-md">
              Cancellation Policy Engine &amp; Automated Refund / Fee Rules
            </h2>
            <p className="text-body-sm text-light-on-surface-variant">
              Configure days-before-arrival penalty tiers by room type or booking channel. Penalties and refunds calculate automatically on every cancellation quote and folio.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => applyPolicyPreset("flexible")}
              className="rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
            >
              + Flexible 7-Day Preset
            </button>
            <button
              type="button"
              onClick={() => applyPolicyPreset("resort_strict")}
              className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
            >
              + Resort 14-Day Strict
            </button>
            <button
              type="button"
              onClick={() => applyPolicyPreset("non_refundable")}
              className="rounded-full border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-medium text-rose-900 hover:bg-rose-100"
            >
              + Non-Refundable
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Policy Builder */}
          <form
            onSubmit={handleCreateCancelPolicy}
            className="space-y-3 bg-light-surface-container-low p-4 rounded-lg border border-light-outline-variant"
          >
            <div className="font-label text-label-md">Create Tiered Cancellation Policy</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                required
                placeholder="Policy name (e.g. Peak Season 14-Day)"
                value={cpName}
                onChange={(e) => setCpName(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              />
              <input
                placeholder="Guest-facing summary"
                value={cpDesc}
                onChange={(e) => setCpDesc(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              />
              <select
                value={cpChannel}
                onChange={(e) => setCpChannel(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              >
                <option value="All">All Channels</option>
                <option value="Website">Website (Direct Web)</option>
                <option value="Direct">Direct / Walk-In / Phone</option>
                <option value="Booking.com">Booking.com</option>
                <option value="Airbnb">Airbnb</option>
                <option value="Corporate">Corporate</option>
              </select>
              <select
                value={cpRtId}
                onChange={(e) => setCpRtId(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm"
              >
                <option value="">All Accommodation Types</option>
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {formatCategoryPrefix(rt.category)}
                    {rt.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-light-on-surface">Days-Before-Arrival Window Tiers</span>
                <button
                  type="button"
                  onClick={() =>
                    setCpTiers((prev) => [
                      ...prev,
                      { minDaysBefore: 0, maxDaysBefore: 3, feeType: "first_night", feeValue: 1, label: "Custom tier" },
                    ])
                  }
                  className="text-xs font-medium text-light-primary hover:underline"
                >
                  + Add Tier
                </button>
              </div>
              {cpTiers.map((tier, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-1.5 items-center bg-light-surface-container-lowest p-2 rounded border border-light-outline-variant text-xs"
                >
                  <input
                    type="number"
                    min="0"
                    title="Min days before arrival"
                    placeholder="Min d"
                    value={tier.minDaysBefore}
                    onChange={(e) =>
                      setCpTiers((prev) =>
                        prev.map((t, i) => (i === idx ? { ...t, minDaysBefore: Math.max(0, Number(e.target.value) || 0) } : t))
                      )
                    }
                    className="col-span-2 rounded border border-light-outline-variant px-2 py-1 font-mono"
                  />
                  <input
                    type="number"
                    min="0"
                    title="Max days before arrival (blank = open-ended)"
                    placeholder="∞"
                    value={tier.maxDaysBefore ?? ""}
                    onChange={(e) =>
                      setCpTiers((prev) =>
                        prev.map((t, i) =>
                          i === idx
                            ? { ...t, maxDaysBefore: e.target.value === "" ? null : Math.max(0, Number(e.target.value) || 0) }
                            : t
                        )
                      )
                    }
                    className="col-span-2 rounded border border-light-outline-variant px-2 py-1 font-mono"
                  />
                  <select
                    value={tier.feeType}
                    onChange={(e) =>
                      setCpTiers((prev) =>
                        prev.map((t, i) => (i === idx ? { ...t, feeType: e.target.value as CancelFeeType } : t))
                      )
                    }
                    className="col-span-4 rounded border border-light-outline-variant px-1.5 py-1"
                  >
                    <option value="free">Free (0 fee)</option>
                    <option value="first_night">First Night</option>
                    <option value="n_nights">N Nights</option>
                    <option value="percent_total">% of Stay Total</option>
                    <option value="fixed">Fixed ({currency})</option>
                    <option value="full_stay">Full Stay (100%)</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    disabled={tier.feeType === "free" || tier.feeType === "first_night" || tier.feeType === "full_stay"}
                    value={tier.feeValue}
                    onChange={(e) =>
                      setCpTiers((prev) =>
                        prev.map((t, i) => (i === idx ? { ...t, feeValue: Math.max(0, Number(e.target.value) || 0) } : t))
                      )
                    }
                    className="col-span-2 rounded border border-light-outline-variant px-2 py-1 font-mono disabled:opacity-50"
                  />
                  <button
                    type="button"
                    disabled={cpTiers.length <= 1}
                    onClick={() => setCpTiers((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-2 text-right text-light-error hover:underline disabled:opacity-40"
                  >
                    Remove
                  </button>
                  <input
                    placeholder="Rule display label"
                    value={tier.label}
                    onChange={(e) =>
                      setCpTiers((prev) =>
                        prev.map((t, i) => (i === idx ? { ...t, label: e.target.value } : t))
                      )
                    }
                    className="col-span-12 rounded border border-light-outline-variant px-2 py-1 text-[11px]"
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input type="checkbox" checked={cpDefault} onChange={(e) => setCpDefault(e.target.checked)} />
                <span>Set as Property Default Policy</span>
              </label>
              <button
                type="submit"
                className="rounded bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-md"
              >
                Save Cancellation Policy
              </button>
            </div>
          </form>

          {/* Active Policies & Live Fee/Refund Simulator */}
          <div className="space-y-4">
            <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-lg">
              {cancelPolicies.length === 0 ? (
                <p className="p-4 text-body-sm text-light-on-surface-variant">
                  No cancellation policies configured yet. Click a preset above or build your own tiered rule.
                </p>
              ) : (
                cancelPolicies.map((pol) => (
                  <div key={pol.id} className="p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-sm">{pol.name}</span>
                        {pol.isDefault && (
                          <span className="rounded-full bg-indigo-100 text-indigo-800 px-2 py-0.5 text-[10px] font-bold">
                            DEFAULT
                          </span>
                        )}
                        <span className="rounded bg-slate-100 text-slate-700 px-1.5 py-0.5 text-[10px] font-mono">
                          {pol.channel} · {pol.roomTypeName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-xs">
                        {!pol.isDefault && (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultPolicy(pol.id)}
                            className="text-light-primary hover:underline"
                          >
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteCancelPolicy(pol.id)}
                          className="text-light-error hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    {pol.description && (
                      <p className="text-xs text-light-on-surface-variant">{pol.description}</p>
                    )}
                    <div className="flex flex-wrap gap-1">
                      {pol.tiers.map((t, idx) => (
                        <span
                          key={idx}
                          className="rounded border border-light-outline-variant bg-light-surface-container-low px-2 py-0.5 text-[11px]"
                        >
                          {t.label || `${t.minDaysBefore}–${t.maxDaysBefore ?? "∞"}d: ${t.feeType} (${t.feeValue})`}
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Simulator */}
            <form
              onSubmit={handleSimulateCancelPolicy}
              className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-4 space-y-3"
            >
              <div className="font-label text-label-md text-indigo-950">
                Refund &amp; Cancellation Fee Simulator
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                <select
                  value={cpSimPolicyId}
                  onChange={(e) => setCpSimPolicyId(e.target.value)}
                  className="col-span-2 sm:col-span-3 rounded border border-light-outline-variant bg-white px-2.5 py-1.5"
                >
                  <option value="">Use Property Default Policy</option>
                  {cancelPolicies.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.channel})
                    </option>
                  ))}
                </select>
                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] text-light-on-surface-variant">Check-In Date</span>
                  <input
                    type="date"
                    value={cpSimCheckIn}
                    onChange={(e) => setCpSimCheckIn(e.target.value)}
                    className="rounded border border-light-outline-variant bg-white px-2 py-1 font-mono"
                  />
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] text-light-on-surface-variant">Cancel Date</span>
                  <input
                    type="date"
                    value={cpSimCancelDate}
                    onChange={(e) => setCpSimCancelDate(e.target.value)}
                    className="rounded border border-light-outline-variant bg-white px-2 py-1 font-mono"
                  />
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] text-light-on-surface-variant">Stay Total ({currency})</span>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={cpSimTotal}
                    onChange={(e) => setCpSimTotal(e.target.value)}
                    className="rounded border border-light-outline-variant bg-white px-2 py-1 font-mono"
                  />
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] text-light-on-surface-variant">Nightly Rate ({currency})</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={cpSimNightly}
                    onChange={(e) => setCpSimNightly(e.target.value)}
                    className="rounded border border-light-outline-variant bg-white px-2 py-1 font-mono"
                  />
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] text-light-on-surface-variant">Paid Deposit ({currency})</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={cpSimPaid}
                    onChange={(e) => setCpSimPaid(e.target.value)}
                    className="rounded border border-light-outline-variant bg-white px-2 py-1 font-mono"
                  />
                </label>
                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full rounded bg-indigo-600 hover:bg-indigo-700 text-white py-1.5 font-label text-xs"
                  >
                    Simulate Fee &amp; Refund
                  </button>
                </div>
              </div>
              {cpPreview && (
                <div className="rounded border border-indigo-200 bg-white p-3 text-xs space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span>{cpPreview.policyName}</span>
                    <span className="font-mono text-indigo-700">{cpPreview.daysBeforeArrival} days before arrival</span>
                  </div>
                  <div className="text-light-on-surface-variant">{cpPreview.explanation}</div>
                  <div className="grid grid-cols-3 gap-2 pt-1 font-mono border-t border-indigo-100">
                    <div>
                      <span className="text-[10px] text-light-on-surface-variant block">Penalty Fee</span>
                      <strong className="text-red-700">{currency} {cpPreview.penaltyFee.toFixed(2)}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-light-on-surface-variant block">Refund Due</span>
                      <strong className="text-emerald-700">{currency} {cpPreview.refundAmount.toFixed(2)}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-light-on-surface-variant block">Additional Due</span>
                      <strong className="text-amber-700">{currency} {cpPreview.additionalChargeDue.toFixed(2)}</strong>
                    </div>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
