export type ReportPreset =
  | "today"
  | "yesterday"
  | "last_7d"
  | "last_30d"
  | "this_week"
  | "this_month"
  | "previous_month"
  | "custom";

export interface ComparisonMetric {
  current: number;
  previous: number;
  delta: number;
  pctChange: number | null;
  comparable: boolean;
}

export interface OwnerDashboardPayload {
  meta: {
    propertyId: string;
    propertyName: string;
    currency: string;
    businessDate: string;
    timezone: string;
    generatedAt: string;
    comparisonLabel: string;
  };
  operations: {
    arrivalsToday: number;
    departuresToday: number;
    inHouseRooms: number;
    inHouseGuests: number;
    occupiedRooms: number;
    availableRooms: number;
    eligibleAvailableRooms: number;
    totalPhysicalRooms: number;
    maintenanceOrOooRooms: number;
    blockedRooms: number;
    occupancyPct: number;
    pendingCheckins: number;
    pendingCheckouts: number;
  };
  revenue: {
    revenueToday: number;
    revenueThisMonth: number;
    roomRevenueToday: number;
    roomRevenueThisMonth: number;
    fnbRevenueToday: number;
    fnbRevenueThisMonth: number;
    otherServiceRevenueToday: number;
    otherServiceRevenueThisMonth: number;
    miscRevenueThisMonth: number;
    dayComparison: ComparisonMetric;
    monthComparison: ComparisonMetric;
    departmentsThisMonth: Array<{
      key: string;
      department: string;
      grossSales: number;
      discounts: number;
      voidsAndRefunds: number;
      netSales: number;
      taxAmount: number;
      transactionCount: number;
      avgTransactionValue: number;
    }>;
  };
  collectionsAndBalances: {
    paymentsReceivedToday: number;
    advancesReceivedToday: number;
    unallocatedAdvancesTotal: number;
    pendingPaymentSlipsCount: number;
    pendingPaymentSlipsAmount: number;
    outstandingGuestBalances: number;
    corporateReceivables: number;
    overdueCorporateReceivables: number;
  };
  expenses: {
    expensesToday: number;
    expensesThisMonth: number;
    paidThisMonth: number;
    pendingApprovalCount: number;
    pendingApprovalAmount: number;
    approvedUnpaidAmount: number;
    monthComparison: ComparisonMetric;
  };
  bookings: {
    newBookingsToday: number;
    newBookingsThisMonth: number;
    cancellationsThisMonth: number;
    noShowsThisMonth: number;
    sourceMix: Array<{ source: string; reservationsCount: number; roomRevenue: number; contributionPct: number }>;
  };
  alerts: Array<{ severity: string; code: string; message: string; drilldownMetric?: string }>;
  reconciliation: {
    balanced: boolean;
    warnings: string[];
    fnbFolioTransfersExcludedFromMisc: number;
    note: string;
  };
}

export interface OccupancyReportPayload {
  currency: string;
  dateFrom: string;
  dateTo: string;
  preset: string;
  policyNote: string;
  summary: {
    totalPhysicalRoomsNow: number;
    blockedRoomNights: number;
    roomRevenue: number;
    soldRoomNights: number;
    eligibleAvailableRoomNights: number;
    occupancyPct: number;
    adr: number;
    revpar: number;
  };
  daily: Array<{
    date: string;
    physicalRooms: number;
    blockedRooms: number;
    oooMaintenanceRooms: number;
    eligibleAvailableRooms: number;
    soldRooms: number;
    occupancyPct: number;
    roomRevenue: number;
    adr: number;
    revpar: number;
  }>;
  monthly: Array<{
    month: string;
    eligibleAvailableRoomNights: number;
    soldRoomNights: number;
    occupancyPct: number;
    roomRevenue: number;
    adr: number;
    revpar: number;
  }>;
  byRoomType: Array<{
    roomType: string;
    eligibleAvailableRoomNights: number;
    soldRoomNights: number;
    occupancyPct: number;
    roomRevenue: number;
    adr: number;
    revpar: number;
  }>;
}

export interface SalesReportPayload {
  currency: string;
  dateFrom: string;
  dateTo: string;
  fnbFolioTransferExcluded: number;
  departments: Array<{
    key: string;
    department: string;
    grossSales: number;
    discounts: number;
    voidsAndRefunds: number;
    netSales: number;
    taxAmount: number;
    serviceChargeAmount: number;
    transactionCount: number;
    avgTransactionValue: number;
  }>;
  departmentTotals: {
    grossSales: number;
    discounts: number;
    voidsAndRefunds: number;
    netSales: number;
    taxAmount: number;
    transactionCount: number;
  };
  items: Array<{
    itemName: string;
    category: string;
    department: string;
    qtySold: number;
    grossSales: number;
    discounts: number;
    voidsAndRefunds: number;
    netSales: number;
    avgSellingPrice: number;
    orderCount: number;
  }>;
  bestSellersByRevenue: SalesReportPayload["items"];
  bestSellersByQuantity: SalesReportPayload["items"];
  byCategory: Array<{ category: string; qtySold: number; netSales: number }>;
}

export interface ExpenseReportPayload {
  currency: string;
  dateFrom: string;
  dateTo: string;
  compareFrom: string;
  compareTo: string;
  compareLabel: string;
  isPartialMonth: boolean;
  summary: {
    totalApprovedExpenses: number;
    totalPaidExpenses: number;
    pendingApprovalExpenses: number;
    rejectedExpenses: number;
    outstandingUnpaidExpenses: number;
    comparison: ComparisonMetric;
  };
  byCategory: Array<{ category: string } & ComparisonMetric>;
  bySupplier: Array<{ supplier: string; amount: number }>;
  byPaymentMethod: Array<{ paymentMethod: string; amount: number }>;
  items: Array<{
    id: string;
    code: string;
    expenseDate: string;
    title: string;
    category: string;
    supplier: string;
    paymentMethod: string;
    approvalStatus: string;
    paymentStatus: string;
    amount: number;
  }>;
}

export interface BookingSourcesPayload {
  currency: string;
  dateFrom: string;
  dateTo: string;
  totalReservations: number;
  totalRoomRevenue: number;
  sources: Array<{
    source: string;
    reservationsCount: number;
    activeReservationsCount: number;
    roomNights: number;
    roomRevenue: number;
    avgBookingValue: number;
    avgLengthOfStay: number;
    cancellationCount: number;
    noShowCount: number;
    contributionPct: number;
  }>;
}

export interface ActivityReceivablesPayload {
  currency: string;
  dateFrom: string;
  dateTo: string;
  cancellations: {
    count: number;
    cancelledRoomNights: number;
    refundAmount: number;
    retainedCharges: number;
    items: Array<{
      reservationCode: string;
      guestName: string;
      bookingSource: string;
      cancellationDate: string;
      roomNights: number;
      reason: string;
      refundAmount: number;
      retainedCharge: number;
    }>;
  };
  noShows: {
    count: number;
    affectedRoomNights: number;
    associatedCharges: number;
    collectedAmount: number;
    outstandingAmount: number;
    items: Array<{
      reservationCode: string;
      guestName: string;
      bookingSource: string;
      arrivalDate: string;
      roomNights: number;
      associatedCharges: number;
      collectedAmount: number;
      outstandingAmount: number;
    }>;
  };
  advances: {
    received: number;
    allocated: number;
    refunded: number;
    unallocatedBalance: number;
    byMethod: Array<{ method: string; amount: number }>;
    items: Array<{
      paymentCode: string;
      date: string;
      reservationCode: string;
      guestName: string;
      method: string;
      amount: number;
      allocatedAmount: number;
      refundedAmount: number;
      unallocatedBalance: number;
    }>;
  };
  receivables: {
    guestOutstanding: number;
    corporateOutstanding: number;
    overdueCorporate: number;
    totalOutstanding: number;
    ageingBuckets: Array<{ bucket: string; amount: number }>;
    guestItems: Array<{
      payerType: string;
      payerName: string;
      documentNumber: string;
      reservationCode?: string;
      dueDate: string;
      originalAmount: number;
      paidAmount: number;
      outstandingAmount: number;
      daysOverdue: number;
      ageingBucket: string;
    }>;
    corporateInvoices: Array<{
      id: string;
      payerType: string;
      payerName: string;
      documentNumber: string;
      status: string;
      dueDate: string;
      originalAmount: number;
      paidAmount: number;
      creditedAmount: number;
      outstandingAmount: number;
      daysOverdue: number;
      ageingBucket: string;
    }>;
  };
}

export interface StaffAuditPayload {
  currency: string;
  dateFrom: string;
  dateTo: string;
  staffAttributionVsCollections: Array<{
    staffEmail: string;
    attributedSales: number;
    attributedTxCount: number;
    discountsApplied: number;
    voidsAmount: number;
    refundsProcessed: number;
    cashCollected: number;
    cardCollected: number;
    otherCollected: number;
    totalCollected: number;
  }>;
  cashierShifts: Array<{
    shiftCode: string;
    cashierEmail: string;
    cashierName: string;
    department: string;
    status: string;
    reconciliationStatus: string;
    openingCash: number;
    cashReceived: number;
    cardSales: number;
    cashPaidOut: number;
    cashRefunds: number;
    expectedClosingCash: number;
    actualClosingCash: number | null;
    variance: number;
    openedAt: string;
  }>;
  voidsAndDiscountsAudit: Array<{
    eventType: string;
    reference: string;
    relatedEntity: string;
    department: string;
    originalAmount: number;
    adjustedAmount: number;
    impactAmount: number;
    reason: string;
    staffMember: string;
    approver: string;
    timestamp: string;
  }>;
}

export interface ReportExportJob {
  id: string;
  exportCode: string;
  reportType: string;
  exportFormat: "pdf" | "xlsx" | "csv";
  status: string;
  rowCount: number;
  fileName: string;
  requestedBy: string;
  downloadUrl: string;
  createdAt: string;
}

export interface ScheduledReportConfig {
  id: string;
  scheduleName: string;
  enabled: boolean;
  deliveryChannel: "email" | "whatsapp" | "both";
  recipientEmails: string[];
  recipientWhatsapp: string;
  deliveryTime: string;
  timezone: string;
  includePdf: boolean;
  lastDispatchedDate: string | null;
  whatsappConfigured: boolean;
}

export interface ScheduleDeliveryLog {
  id: string;
  scheduleName: string;
  businessDate: string;
  channel: string;
  recipient: string;
  status: string;
  attemptCount: number;
  providerMessageId: string;
  errorMessage: string;
  triggeredBy: string;
  sentAt: string | null;
}

export function fmtComparison(cmp: ComparisonMetric, currency: string): { label: string; tone: string } {
  if (!cmp.comparable || cmp.pctChange === null) {
    return { label: "N/A (0 baseline)", tone: "text-slate-500" };
  }
  const sign = cmp.delta > 0 ? "+" : "";
  const pct = cmp.pctChange > 0 ? `+${cmp.pctChange}%` : `${cmp.pctChange}%`;
  return {
    label: `${pct} (${sign}${currency} ${cmp.delta.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })})`,
    tone: cmp.delta >= 0 ? "text-emerald-700" : "text-rose-700",
  };
}
