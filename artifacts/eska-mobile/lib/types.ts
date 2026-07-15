export interface User {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  organizationId?: string;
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
  projectName?: string;
  type: "Gelir" | "Gider";
  amount: string;
  description?: string;
  date: string;
  categoryId?: string;
  categoryName?: string;
  kind?: string;
  paymentMethod?: string;
  kdvRate?: number;
  kdvAmount?: string;
  customerId?: string;
  subcontractorId?: string;
  createdAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber?: string;
  type: "Alış" | "Satış";
  date: string;
  dueDate?: string;
  subtotal: string;
  vatRate?: number;
  vatAmount?: string;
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
  notes?: string;
  workDone?: string;
  issues?: string;
  workerCount?: number;
  createdAt: string;
}

export interface TimesheetEntry {
  id: string;
  projectId?: string;
  projectName?: string;
  workerId?: string;
  workerName?: string;
  date: string;
  hoursWorked: string;
  description?: string;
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
  type?: string;
  partyType?: string;
  totalAmount?: string;
  startDate?: string;
  endDate?: string;
  signDate?: string;
  status?: string;
  advanceRate?: string;
  retentionRate?: string;
  profitMargin?: string;
  paymentMethod?: string;
  projectId?: string;
  projectName?: string;
  customerId?: string;
  subcontractorId?: string;
  notes?: string;
  createdAt: string;
}

export interface ProgressPayment {
  id: string;
  paymentNumber?: string;
  date: string;
  amount: string;
  receivedAmount?: string;
  status?: string;
  description?: string;
  direction?: string;
  projectId?: string;
  projectName?: string;
  contractId?: string;
  customerId?: string;
  subcontractorId?: string;
  createdAt: string;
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
  userId: string;
  username: string;
  email?: string;
  role: string;
  joinedAt: string;
}

export interface Organization {
  id: string;
  name: string;
  plan?: string;
  ownerId: string;
}
