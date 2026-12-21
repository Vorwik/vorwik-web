import { API_BASE_URL, apiFetch, getAccessToken } from "@/lib/api";

export interface TaxComponentRule {
  id: string;
  code: string;
  name: string;
  description: string;
  componentKind: string;
  rateType: string;
  rateValue: number;
  taxMode: string;
  applicableCategories: string[];
  calcOrder: number;
  isCompound: boolean;
  compoundOnCodes: string[];
  allowExemption: boolean;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  isActive: boolean;
}

export interface DiscountPolicyRule {
  roleName: string;
  maxPct: number;
  maxFixedAmount: number;
  allowSelfApproval: boolean;
  isCustomConfigured: boolean;
}

export interface FolioBill {
  id: string;
  billNumber: number;
  label: string;
  payerType: string;
  payerName: string;
  payerEmail: string;
  payerPhone: string;
  payerTaxId: string;
  payerAddress: string;
  corporateAccountId: string | null;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  status: string;
  finalizedAt: string | null;
}

export interface FolioChargeDetail {
  id: string;
  billId: string | null;
  label: string;
  amount: number;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  taxAmount: number;
  taxSnapshot: {
    netAmount?: number;
    serviceChargeAmount?: number;
    taxAmount?: number;
    grossTotal?: number;
    appliedComponents?: { code: string; name: string; amount: number; rateValue: number; taxMode: string }[];
  };
  taxExempt: boolean;
  isCredit: boolean;
  windowNo: number;
  category: string;
  sourceModule: string;
  sourceRef: string;
  chargeStatus: string;
  serviceDate: string | null;
  businessDate: string | null;
  isVoided: boolean;
  voidReason: string;
  postedBy: string;
}

export interface FolioPaymentDetail {
  id: string;
  paymentCode: string;
  amount: number;
  allocatedAmount: number;
  unallocatedAmount: number;
  refundedAmount: number;
  method: string;
  status: string;
  isAdvance: boolean;
  referenceNo: string;
  payerName: string;
  receivedBy: string;
  createdAt: string | null;
}

export interface FiscalDocSummary {
  id: string;
  docType: string;
  docNumber: string;
  billId: string | null;
  status: string;
  issueDate: string | null;
  payerName: string;
  totalAmount: number;
  balanceAmount: number;
  sentCount: number;
  downloadUrl: string;
}

export interface FolioWorkspaceResponse {
  folio: {
    id: string;
    uuid: string;
    propertyId: string;
    propertyName: string;
    reservationId: string;
    guestName: string;
    roomLabel: string;
    stayDates: string;
    currencyCode: string;
    total: number;
    balance: number;
    advanceBalance: number;
    status: string;
    billingArrangement: string;
    corporateAccountId: string | null;
    propertyBusinessDate: string;
  };
  bills: FolioBill[];
  charges: FolioChargeDetail[];
  payments: FolioPaymentDetail[];
  allocations: { id: string; paymentId: string; billId: string | null; amount: number; allocationType: string; createdAt: string | null }[];
  documents: FiscalDocSummary[];
  refundRequests: { id: string; amount: number; refundMethod: string; reason: string; status: string; requestedBy: string; approvedBy: string }[];
  discountRequests: { id: string; scope: string; discountAmount: number; reason: string; status: string; requestedBy: string; reviewedBy: string }[];
  splitGroups: { id: string; parentItemId: string; splitMode: string; originalAmount: number; status: string }[];
}

export interface CorporateAccountDetail {
  id: string;
  companyName: string;
  contractCode: string;
  taxId: string;
  billingAddress: string;
  contactPerson: string;
  billingEmail: string;
  contactPhone: string;
  discountPct: number;
  creditLimit: number;
  paymentTermsDays: number;
  billingInstructions: string;
  isActive: boolean;
  outstandingBalance: number;
}

export interface CorporateReceivablesResponse {
  currency: string;
  totalOutstanding: number;
  ageingBuckets: Record<string, number>;
  invoices: {
    id: string;
    corporateAccountId: string;
    companyName: string;
    contractCode: string;
    invoiceNumber: string;
    issueDate: string | null;
    dueDate: string;
    totalAmount: number;
    paidAmount: number;
    balanceAmount: number;
    daysOverdue: number;
    ageingBucket: string;
    isOverdue: boolean;
    status: string;
    folioLinks: { folioCode: string; guestName: string; amount: number }[];
  }[];
}

export const billingApi = {
  getSettings: (propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/settings${propertyId ? `?property_id=${encodeURIComponent(propertyId)}` : ""}`, { propertyId }),

  updateSettings: (body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>("/billing/settings", { method: "PATCH", propertyId, body: JSON.stringify(body) }),

  listTaxComponents: (propertyId?: string, includeInactive = false) =>
    apiFetch<TaxComponentRule[]>(
      `/billing/tax-components?include_inactive=${includeInactive}${propertyId ? `&property_id=${encodeURIComponent(propertyId)}` : ""}`,
      { propertyId }
    ),

  saveTaxComponent: (body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<TaxComponentRule>("/billing/tax-components", { method: "POST", propertyId, body: JSON.stringify(body) }),

  deleteTaxComponent: (id: string, propertyId?: string) =>
    apiFetch<{ deactivated: boolean }>(`/billing/tax-components/${encodeURIComponent(id)}`, { method: "DELETE", propertyId }),

  previewTax: (body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>("/billing/tax-preview", { method: "POST", propertyId, body: JSON.stringify(body) }),

  listDiscountPolicies: (propertyId?: string) =>
    apiFetch<DiscountPolicyRule[]>(`/billing/discount-policies${propertyId ? `?property_id=${encodeURIComponent(propertyId)}` : ""}`, { propertyId }),

  saveDiscountPolicies: (policies: DiscountPolicyRule[], propertyId?: string) =>
    apiFetch<DiscountPolicyRule[]>("/billing/discount-policies", {
      method: "PUT",
      propertyId,
      body: JSON.stringify({ propertyId, policies }),
    }),

  getWorkspace: (folioCode: string, propertyId?: string) =>
    apiFetch<FolioWorkspaceResponse>(`/billing/folios/${encodeURIComponent(folioCode)}/workspace`, { propertyId }),

  createBill: (folioCode: string, body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<FolioBill>(`/billing/folios/${encodeURIComponent(folioCode)}/bills`, { method: "POST", propertyId, body: JSON.stringify(body) }),

  updateBill: (billId: string, body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/bills/${encodeURIComponent(billId)}`, { method: "PATCH", propertyId, body: JSON.stringify(body) }),

  postCharge: (folioCode: string, body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/folios/${encodeURIComponent(folioCode)}/charges`, { method: "POST", propertyId, idempotent: true, body: JSON.stringify(body) }),

  moveChargeToBill: (folioCode: string, itemId: string, targetBillId: string, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/folios/${encodeURIComponent(folioCode)}/charges/${encodeURIComponent(itemId)}/move-bill`, {
      method: "POST",
      propertyId,
      body: JSON.stringify({ targetBillId }),
    }),

  previewSplit: (folioCode: string, itemId: string, body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/folios/${encodeURIComponent(folioCode)}/charges/${encodeURIComponent(itemId)}/split-preview`, {
      method: "POST",
      propertyId,
      body: JSON.stringify(body),
    }),

  confirmSplit: (folioCode: string, itemId: string, body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/folios/${encodeURIComponent(folioCode)}/charges/${encodeURIComponent(itemId)}/split`, {
      method: "POST",
      propertyId,
      body: JSON.stringify(body),
    }),

  restoreSplit: (splitGroupId: string, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/split-groups/${encodeURIComponent(splitGroupId)}/restore`, { method: "POST", propertyId }),

  reallocateCorrection: (
    folioCode: string,
    body: { itemId: string; targetBillId: string; reason: string; issueCreditNoteIfInvoiced?: boolean },
    propertyId?: string
  ) =>
    apiFetch<Record<string, unknown>>(`/billing/folios/${encodeURIComponent(folioCode)}/corrections/reallocate`, {
      method: "POST",
      propertyId,
      body: JSON.stringify(body),
    }),

  applyDiscount: (folioCode: string, body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/folios/${encodeURIComponent(folioCode)}/discounts`, { method: "POST", propertyId, body: JSON.stringify(body) }),

  listDiscountRequests: (propertyId?: string) =>
    apiFetch<Record<string, unknown>[]>(`/billing/discount-requests${propertyId ? `?property_id=${encodeURIComponent(propertyId)}` : ""}`, { propertyId }),

  approveDiscount: (reqId: string, decisionNote: string, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/discount-requests/${encodeURIComponent(reqId)}/approve`, { method: "POST", propertyId, body: JSON.stringify({ decisionNote }) }),

  rejectDiscount: (reqId: string, decisionNote: string, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/discount-requests/${encodeURIComponent(reqId)}/reject`, { method: "POST", propertyId, body: JSON.stringify({ decisionNote }) }),

  recordPaymentOrAdvance: (folioCode: string, body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/folios/${encodeURIComponent(folioCode)}/payments`, { method: "POST", propertyId, idempotent: true, body: JSON.stringify(body) }),

  allocatePayment: (paymentId: string, allocations: { billId: string; amount: number }[], allocationType = "payment", propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/payments/${encodeURIComponent(paymentId)}/allocate`, {
      method: "POST",
      propertyId,
      idempotent: true,
      body: JSON.stringify({ allocations, allocationType }),
    }),

  applyAdvances: (folioCode: string, billId?: string, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/folios/${encodeURIComponent(folioCode)}/apply-advances${billId ? `?bill_id=${encodeURIComponent(billId)}` : ""}`, { method: "POST", propertyId }),

  issueDocument: (folioCode: string, body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/folios/${encodeURIComponent(folioCode)}/documents`, { method: "POST", propertyId, body: JSON.stringify(body) }),

  issueCreditNote: (docId: string, body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/documents/${encodeURIComponent(docId)}/credit-note`, { method: "POST", propertyId, body: JSON.stringify(body) }),

  deliverEmail: (docId: string, toEmail: string, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/documents/${encodeURIComponent(docId)}/send-email`, { method: "POST", propertyId, body: JSON.stringify({ toEmail }) }),

  deliverWhatsApp: (docId: string, phone: string, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/documents/${encodeURIComponent(docId)}/send-whatsapp`, { method: "POST", propertyId, body: JSON.stringify({ phone }) }),

  listRefundRequests: (propertyId?: string) =>
    apiFetch<Record<string, unknown>[]>(`/billing/refund-requests${propertyId ? `?property_id=${encodeURIComponent(propertyId)}` : ""}`, { propertyId }),

  createRefundRequest: (folioCode: string, body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/folios/${encodeURIComponent(folioCode)}/refund-requests`, { method: "POST", propertyId, body: JSON.stringify(body) }),

  approveRefundRequest: (reqId: string, body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/refund-requests/${encodeURIComponent(reqId)}/approve`, { method: "POST", propertyId, body: JSON.stringify(body) }),

  rejectRefundRequest: (reqId: string, decisionNote: string, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/refund-requests/${encodeURIComponent(reqId)}/reject`, { method: "POST", propertyId, body: JSON.stringify({ decisionNote }) }),

  listCorporateAccounts: (propertyId?: string) =>
    apiFetch<CorporateAccountDetail[]>(`/billing/corporate-accounts${propertyId ? `?property_id=${encodeURIComponent(propertyId)}` : ""}`, { propertyId }),

  saveCorporateAccount: (body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<CorporateAccountDetail>("/billing/corporate-accounts", { method: "POST", propertyId, body: JSON.stringify(body) }),

  configureRouting: (folioCode: string, body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/folios/${encodeURIComponent(folioCode)}/routing`, { method: "POST", propertyId, body: JSON.stringify(body) }),

  createCorporateInvoice: (body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>("/billing/corporate-invoices", { method: "POST", propertyId, body: JSON.stringify(body) }),

  recordCorporatePayment: (invId: string, body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/corporate-invoices/${encodeURIComponent(invId)}/payments`, { method: "POST", propertyId, idempotent: true, body: JSON.stringify(body) }),

  getCorporateReceivables: (propertyId?: string) =>
    apiFetch<CorporateReceivablesResponse>(`/billing/corporate-receivables${propertyId ? `?property_id=${encodeURIComponent(propertyId)}` : ""}`, { propertyId }),

  getNightAuditStatus: (propertyId?: string) =>
    apiFetch<Record<string, unknown>>(`/billing/night-audit/status${propertyId ? `?property_id=${encodeURIComponent(propertyId)}` : ""}`, { propertyId }),

  executeNightAudit: (body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>("/billing/night-audit/execute", { method: "POST", propertyId, body: JSON.stringify(body) }),

  closeBusinessDay: (body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>("/billing/night-audit/close-day", { method: "POST", propertyId, body: JSON.stringify(body) }),

  reopenBusinessDay: (body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>("/billing/night-audit/reopen-day", { method: "POST", propertyId, body: JSON.stringify(body) }),

  updateNightAuditConfig: (body: Record<string, unknown>, propertyId?: string) =>
    apiFetch<Record<string, unknown>>("/billing/night-audit/config", { method: "PATCH", propertyId, body: JSON.stringify(body) }),

  async fetchPdfBlobUrl(path: string): Promise<string> {
    const token = getAccessToken();
    const cleanPath = path.startsWith("/api/v1") ? path.replace("/api/v1", "") : path;
    const res = await fetch(`${API_BASE_URL}${cleanPath}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: "include",
    });
    if (!res.ok) throw new Error(`PDF load failed (${res.status})`);
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },
};
