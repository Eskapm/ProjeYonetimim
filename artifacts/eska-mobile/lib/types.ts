export interface User {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
}

export interface Project {
  id: number;
  name: string;
  description?: string;
  status: string;
  startDate?: string;
  endDate?: string;
  budget?: string;
  customerId?: number;
  customerName?: string;
  createdAt: string;
}

export interface Transaction {
  id: number;
  projectId: number;
  projectName?: string;
  type: "income" | "expense";
  amount: string;
  description: string;
  date: string;
  categoryId?: number;
  categoryName?: string;
  createdAt: string;
}

export interface SiteDiaryEntry {
  id: number;
  projectId: number;
  date: string;
  weather?: string;
  notes: string;
  workDone?: string;
  issues?: string;
  workerCount?: number;
  createdAt: string;
}

export interface TimesheetEntry {
  id: number;
  projectId: number;
  workerId?: number;
  workerName?: string;
  date: string;
  hoursWorked: string;
  description?: string;
  createdAt: string;
}

export interface DashboardStats {
  totalProjects: number;
  activeProjects: number;
  totalTransactions: number;
  totalIncome: number;
  totalExpense: number;
}
