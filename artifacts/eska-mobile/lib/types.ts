export interface User {
  id: string;
  username: string;
  email?: string | null;
  fullName?: string | null;
  companyName?: string | null;
  phone?: string | null;
  country?: string | null;
  city?: string | null;
  role: string;
  subscriptionPlan?: string | null;
  subscriptionEndDate?: string | null;
  organizationId?: string;
  createdAt?: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  notes?: string;
  status: string;
  location?: string;
  area?: string;
  startDate?: string;
  endDate?: string;
  budget?: string;
  contractAmount?: string;
  contractType?: string;
  profitMargin?: string;
  customerId?: string;
  customerName?: string;
  createdAt: string;
}

export interface Customer {
  id: string;
  name: string;
  companyName?: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  contacts?: ContactPerson[];
  createdAt: string;
}

export interface ContactPerson {
  name: string;
  phone?: string;
  email?: string;
  title?: string;
}

export interface Subcontractor {
  id: string;
  name: string;
  specialty?: string;
  type?: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  contacts?: ContactPerson[];
  createdAt: string;
}

export interface Transaction {
  id: string;
  projectId?: string;
  projectName?: string | null;
  customerName?: string | null;
  subcontractorName?: string | null;
  type: "Gelir" | "Gider";
  amount: string;
  description?: string | null;
  date: string;
  categoryId?: string;
  categoryName?: string;
  kind?: string;
  paymentMethod?: string;
  kdvRate?: number;
  kdvAmount?: string;
  customerId?: string | null;
  subcontractorId?: string | null;
  // Gelir alanları
  incomeKind?: string;
  linkedProgressPaymentId?: string | null;
  // Gider alanları
  expenseKind?: string;
  isGrubu?: string | null;
  rayicGrubu?: string | null;
  invoiceNumber?: string | null;
  progressPaymentId?: string | null;
  // Ortak alanlar
  checkDueDate?: string | null;
  receiptNumber?: string | null;
  createdAt: string;
}

export interface CustomType {
  id: string;
  category: "incomeKind" | "expenseKind" | string;
  value: string;
  createdAt?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber?: string;
  type: "Alış" | "Satış";
  date: string;
  dueDate?: string;
  subtotal: string;
  taxRate?: number;
  taxAmount?: string;
  total: string;
  status: "Ödenmedi" | "Kısmi Ödendi" | "Ödendi";
  paidAmount?: string;
  description?: string;
  notes?: string;
  projectId?: string;
  projectName?: string;
  customerId?: string;
  subcontractorId?: string;
  createdAt: string;
}

export interface SiteDiaryEntry {
  id: string;
  projectId?: string;
  projectName?: string;
  date: string;
  weather?: string;
  workDone?: string;
  materialsUsed?: string;
  totalWorkers?: number;
  totalHours?: string;
  issues?: string;
  notes?: string;
  photos?: string[];
  createdAt: string;
}

export interface TimesheetEntry {
  id: string;
  projectId?: string;
  projectName?: string;
  subcontractorId?: string | null;
  subcontractorName?: string;
  date: string;
  isGrubu: string;
  workerCount: number;
  hours: string;
  notes?: string;
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  projectId?: string;
  projectName?: string;
  status: "Beklemede" | "Devam Ediyor" | "Tamamlandı" | "İptal";
  priority?: "Düşük" | "Orta" | "Yüksek" | "Acil";
  progress?: number;
  startDate?: string;
  dueDate?: string;
  assignedTo?: string;
  checklist?: { id: string; text: string; completed: boolean }[];
  createdAt: string;
}

export interface BudgetItem {
  id: string;
  projectId?: string;
  name: string;
  description?: string;
  quantity?: string;
  unit?: string;
  unitPrice?: string;
  totalCost?: string;
  isGrubu?: string;
  rayicGrubu?: string;
  status?: string;
  progress?: number;
  startDate?: string;
  endDate?: string;
  actualQuantity?: string;
  actualUnitPrice?: string;
  createdAt: string;
}

export interface Contract {
  id: string;
  title: string;
  contractNumber?: string;
  contractType?: string;
  partyType?: string;
  relatedPartyId?: string;
  totalAmount?: string;
  startDate?: string;
  endDate?: string;
  signDate?: string;
  status?: string;
  advancePaymentRate?: string;
  advanceDeductionRate?: string;
  retentionRate?: string;
  profitMargin?: string;
  paymentMethod?: string;
  description?: string;
  terms?: string;
  projectId?: string;
  projectName?: string;
  notes?: string;
  createdAt: string;
}

export interface ProgressPayment {
  id: string;
  paymentNumber?: number;
  date: string;
  description?: string;
  paymentDirection?: string;
  contractId?: string;
  contractType?: string;
  customerId?: string;
  subcontractorId?: string;
  workCompleted?: string;
  amount: string;
  contractorFeeRate?: string;
  grossAmount?: string;
  advanceDeductionRate?: string;
  advanceDeduction?: string;
  netPayment?: string;
  receivedAmount?: string;
  status?: string;
  dueDate?: string;
  notes?: string;
  projectId?: string;
  projectName?: string;
  createdAt: string;
}

export interface ContractLineItem {
  id: string;
  contractId: string;
  sequenceNo: number;
  itemName: string;
  unit: string;
  quantity: string;
  unitPrice: string;
  total: string;
}

export interface ProgressPaymentLineItem {
  contractLineItemId?: string;
  sequenceNo: number;
  itemName: string;
  unit: string;
  contractQuantity: string;
  previousQuantity: string;
  currentQuantity: string;
  cumulativeQuantity: string;
  unitPrice: string;
  currentTotal: string;
  cumulativeTotal: string;
}

export interface PaymentPlan {
  id: string;
  title: string;
  type?: string;
  plannedAmount: string;
  plannedDate?: string;
  actualAmount?: string;
  actualDate?: string;
  status?: string;
  description?: string;
  projectId?: string;
  projectName?: string;
  contractId?: string;
  notes?: string;
  createdAt: string;
}

export interface Document {
  id: string;
  name: string;
  category?: string;
  fileUrl?: string;
  fileType?: string;
  fileSize?: number;
  description?: string;
  projectId?: string;
  projectName?: string;
  createdAt: string;
}

export interface OrganizationMember {
  id: string;
  organizationId: string;
  userId: string;
  role: string;
  joinedAt?: string;
  user?: {
    id: string;
    username: string;
    fullName?: string | null;
    email?: string | null;
  } | null;
}

export interface Organization {
  id: string;
  name: string;
  plan?: string;
  ownerId: string;
}

export interface OrganizationContext {
  organization: Organization;
  membership: OrganizationMember;
}

export interface Invitation {
  id: string;
  organizationId: string;
  email: string;
  role: string;
  status: string;
  invitedBy?: string;
  token?: string;
  expiresAt?: string;
  createdAt?: string;
}

export interface SubscriptionRequest {
  id: string;
  userId: string;
  plan: string;
  period: string;
  amount: string;
  status: string;
  notes?: string | null;
  adminNotes?: string | null;
  processedBy?: string | null;
  processedAt?: string | null;
  createdAt?: string | null;
  user?: {
    id: string;
    username: string;
    fullName?: string | null;
    email?: string | null;
    companyName?: string | null;
  } | null;
}

export interface AdminNotification {
  id: string;
  type?: string;
  userId: string;
  title: string;
  message?: string | null;
  isRead: string;
  createdAt?: string | null;
}

export interface AdminUser {
  id: string;
  username: string;
  fullName?: string | null;
  email?: string | null;
  phone?: string | null;
  companyName?: string | null;
  city?: string | null;
  country?: string | null;
  role: string;
  createdAt?: string | null;
}

export interface EnterpriseRequest {
  id: string;
  userId: string;
  status: string;
  adminNotes?: string | null;
  createdAt?: string | null;
  user?: {
    id: string;
    username: string;
    fullName?: string | null;
    email?: string | null;
    companyName?: string | null;
  } | null;
}
