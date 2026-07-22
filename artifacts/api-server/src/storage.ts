import { eq, and, sum, ne } from "drizzle-orm";
import { db } from "@workspace/db";
import {
  type User,
  type InsertUser,
  type Project,
  type InsertProject,
  type Customer,
  type InsertCustomer,
  type Subcontractor,
  type InsertSubcontractor,
  type Transaction,
  type InsertTransaction,
  type SiteDiary,
  type InsertSiteDiary,
  type Timesheet,
  type InsertTimesheet,
  type Invoice,
  type InsertInvoice,
  type ProgressPayment,
  type InsertProgressPayment,
  type ProgressPaymentLineItem,
  type InsertProgressPaymentLineItem,
  type Task,
  type InsertTask,
  type BudgetItem,
  type InsertBudgetItem,
  type Contract,
  type InsertContract,
  type ContractLineItem,
  type InsertContractLineItem,
  type PaymentPlan,
  type InsertPaymentPlan,
  type Document,
  type InsertDocument,
  type AdminNotification,
  type InsertAdminNotification,
  type PasswordResetToken,
  type SubscriptionRequest,
  type InsertSubscriptionRequest,
  type EnterpriseRequest,
  type InsertEnterpriseRequest,
  type Organization,
  type InsertOrganization,
  type OrganizationMember,
  type InsertOrganizationMember,
  type Invitation,
  type InsertInvitation,
  type CustomType,
  type InsertCustomType,
  users,
  projects,
  customers,
  subcontractors,
  transactions,
  siteDiary,
  timesheets,
  invoices,
  progressPayments,
  progressPaymentLineItems,
  tasks,
  budgetItems,
  contracts,
  contractLineItems,
  paymentPlans,
  documents,
  adminNotifications,
  passwordResetTokens,
  subscriptionRequests,
  enterpriseRequests,
  organizations,
  organizationMembers,
  invitations,
  customTypes,
} from "@workspace/db";
import session, { type Store } from "express-session";
import connectPgSimple from "connect-pg-simple";
import pg from "pg";

// connect-pg-simple was built against Express 4 @types; cast to any to bypass
// the Express 5 type-parameter mismatch — runtime behaviour is identical.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PgSession = connectPgSimple(session as any);
const pgPool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

export interface IStorage {
  // User methods
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUsers(): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, user: Partial<InsertUser>): Promise<User | undefined>;
  deleteUser(id: string): Promise<boolean>;
  updateUserLockout(id: string, failedAttempts: number, lockedUntil: Date | null): Promise<void>;
  updateUserPassword(id: string, hashedPassword: string): Promise<void>;

  // Password Reset Token methods
  createPasswordResetToken(token: { userId: string; tokenHash: string; expiresAt: Date }): Promise<PasswordResetToken>;
  getPasswordResetToken(tokenHash: string): Promise<PasswordResetToken | undefined>;
  consumePasswordResetToken(id: string): Promise<void>;

  // Admin Notification methods
  getAdminNotifications(): Promise<AdminNotification[]>;
  getUnreadAdminNotifications(): Promise<AdminNotification[]>;
  createAdminNotification(notification: InsertAdminNotification): Promise<AdminNotification>;
  markNotificationAsRead(id: string): Promise<AdminNotification | undefined>;
  deleteAdminNotification(id: string): Promise<boolean>;

  // Project methods
  getProjects(): Promise<Project[]>;
  getProject(id: string): Promise<Project | undefined>;
  getProjectsByUserId(userId: string): Promise<Project[]>;
  createProject(project: InsertProject & { createdBy?: string }): Promise<Project>;
  updateProject(id: string, project: Partial<InsertProject>): Promise<Project | undefined>;
  deleteProject(id: string): Promise<boolean>;

  // Customer methods
  getCustomers(): Promise<Customer[]>;
  getCustomer(id: string): Promise<Customer | undefined>;
  createCustomer(customer: InsertCustomer): Promise<Customer>;
  updateCustomer(id: string, customer: Partial<InsertCustomer>): Promise<Customer | undefined>;
  deleteCustomer(id: string): Promise<boolean>;

  // Subcontractor methods
  getSubcontractors(): Promise<Subcontractor[]>;
  getSubcontractor(id: string): Promise<Subcontractor | undefined>;
  createSubcontractor(subcontractor: InsertSubcontractor): Promise<Subcontractor>;
  updateSubcontractor(id: string, subcontractor: Partial<InsertSubcontractor>): Promise<Subcontractor | undefined>;
  deleteSubcontractor(id: string): Promise<boolean>;

  // Transaction methods
  getTransactions(): Promise<Transaction[]>;
  getTransaction(id: string): Promise<Transaction | undefined>;
  getTransactionByInvoiceNumber(invoiceNumber: string, excludeId?: string): Promise<Transaction | undefined>;
  createTransaction(transaction: InsertTransaction): Promise<Transaction>;
  updateTransaction(id: string, transaction: Partial<InsertTransaction>): Promise<Transaction | undefined>;
  deleteTransaction(id: string): Promise<boolean>;

  // Site Diary methods
  getSiteDiaryEntries(): Promise<SiteDiary[]>;
  getSiteDiaryEntry(id: string): Promise<SiteDiary | undefined>;
  getSiteDiaryByProjectAndDate(projectId: string, date: string): Promise<SiteDiary | undefined>;
  createSiteDiaryEntry(entry: InsertSiteDiary): Promise<SiteDiary>;
  updateSiteDiaryEntry(id: string, entry: Partial<InsertSiteDiary>): Promise<SiteDiary | undefined>;
  deleteSiteDiaryEntry(id: string): Promise<boolean>;

  // Timesheet methods
  getTimesheets(): Promise<Timesheet[]>;
  getTimesheet(id: string): Promise<Timesheet | undefined>;
  getTimesheetWorkerCount(projectId: string, date: string): Promise<number>;
  getTimesheetTotalHours(projectId: string, date: string): Promise<string>;
  createTimesheet(timesheet: InsertTimesheet): Promise<Timesheet>;
  updateTimesheet(id: string, timesheet: Partial<InsertTimesheet>): Promise<Timesheet | undefined>;
  deleteTimesheet(id: string): Promise<boolean>;

  // Invoice methods
  getInvoices(): Promise<Invoice[]>;
  getInvoice(id: string): Promise<Invoice | undefined>;
  getInvoiceByNumber(invoiceNumber: string, excludeId?: string): Promise<Invoice | undefined>;
  createInvoice(invoice: InsertInvoice): Promise<Invoice>;
  updateInvoice(id: string, invoice: Partial<InsertInvoice>): Promise<Invoice | undefined>;
  deleteInvoice(id: string): Promise<boolean>;

  // Progress Payment methods
  getProgressPayments(): Promise<ProgressPayment[]>;
  getProgressPayment(id: string): Promise<ProgressPayment | undefined>;
  getProgressPaymentsByProject(projectId: string): Promise<ProgressPayment[]>;
  getProgressPaymentsByContract(contractId: string): Promise<ProgressPayment[]>;
  createProgressPayment(payment: InsertProgressPayment): Promise<ProgressPayment>;
  updateProgressPayment(id: string, payment: Partial<InsertProgressPayment>): Promise<ProgressPayment | undefined>;
  deleteProgressPayment(id: string): Promise<boolean>;

  // Progress Payment Line Item methods
  getProgressPaymentLineItems(progressPaymentId: string): Promise<ProgressPaymentLineItem[]>;
  createProgressPaymentLineItem(item: InsertProgressPaymentLineItem): Promise<ProgressPaymentLineItem>;
  updateProgressPaymentLineItem(id: string, item: Partial<InsertProgressPaymentLineItem>): Promise<ProgressPaymentLineItem | undefined>;
  deleteProgressPaymentLineItem(id: string): Promise<boolean>;
  deleteProgressPaymentLineItemsByPayment(progressPaymentId: string): Promise<boolean>;

  // Task methods
  getTasks(): Promise<Task[]>;
  getTask(id: string): Promise<Task | undefined>;
  createTask(task: InsertTask): Promise<Task>;
  updateTask(id: string, task: Partial<InsertTask>): Promise<Task | undefined>;
  deleteTask(id: string): Promise<boolean>;

  // Budget Item methods
  getBudgetItems(projectId?: string): Promise<BudgetItem[]>;
  getBudgetItem(id: string): Promise<BudgetItem | undefined>;
  createBudgetItem(item: InsertBudgetItem): Promise<BudgetItem>;
  updateBudgetItem(id: string, item: Partial<InsertBudgetItem>): Promise<BudgetItem | undefined>;
  deleteBudgetItem(id: string): Promise<boolean>;

  // Contract methods
  getContracts(): Promise<Contract[]>;
  getContract(id: string): Promise<Contract | undefined>;
  createContract(contract: InsertContract): Promise<Contract>;
  updateContract(id: string, contract: Partial<InsertContract>): Promise<Contract | undefined>;
  deleteContract(id: string): Promise<boolean>;

  // Contract Line Item methods
  getContractLineItems(contractId: string): Promise<ContractLineItem[]>;
  createContractLineItem(item: InsertContractLineItem): Promise<ContractLineItem>;
  updateContractLineItem(id: string, item: Partial<InsertContractLineItem>): Promise<ContractLineItem | undefined>;
  deleteContractLineItem(id: string): Promise<boolean>;
  deleteContractLineItemsByContract(contractId: string): Promise<boolean>;

  // Payment Plan methods
  getPaymentPlans(): Promise<PaymentPlan[]>;
  getPaymentPlan(id: string): Promise<PaymentPlan | undefined>;
  createPaymentPlan(plan: InsertPaymentPlan): Promise<PaymentPlan>;
  updatePaymentPlan(id: string, plan: Partial<InsertPaymentPlan>): Promise<PaymentPlan | undefined>;
  deletePaymentPlan(id: string): Promise<boolean>;

  // Document methods
  getDocuments(projectId?: string): Promise<Document[]>;
  getDocument(id: string): Promise<Document | undefined>;
  createDocument(doc: InsertDocument): Promise<Document>;
  updateDocument(id: string, doc: Partial<InsertDocument>): Promise<Document | undefined>;
  deleteDocument(id: string): Promise<boolean>;

  // Subscription Request methods
  getSubscriptionRequests(): Promise<SubscriptionRequest[]>;
  getSubscriptionRequestsByUser(userId: string): Promise<SubscriptionRequest[]>;
  getSubscriptionRequest(id: string): Promise<SubscriptionRequest | undefined>;
  createSubscriptionRequest(request: InsertSubscriptionRequest): Promise<SubscriptionRequest>;
  updateSubscriptionRequest(id: string, request: Partial<SubscriptionRequest>): Promise<SubscriptionRequest | undefined>;

  // Enterprise Request methods
  getEnterpriseRequests(): Promise<EnterpriseRequest[]>;
  getEnterpriseRequestsByUser(userId: string): Promise<EnterpriseRequest[]>;
  getEnterpriseRequest(id: string): Promise<EnterpriseRequest | undefined>;
  createEnterpriseRequest(request: InsertEnterpriseRequest): Promise<EnterpriseRequest>;
  updateEnterpriseRequest(id: string, request: Partial<EnterpriseRequest>): Promise<EnterpriseRequest | undefined>;

  // Organization methods
  getOrganization(id: string): Promise<Organization | undefined>;
  getOrganizationByOwner(ownerId: string): Promise<Organization | undefined>;
  createOrganization(org: InsertOrganization): Promise<Organization>;
  updateOrganization(id: string, org: Partial<InsertOrganization>): Promise<Organization | undefined>;

  // Organization Member methods
  getOrganizationMembers(organizationId: string): Promise<OrganizationMember[]>;
  getOrganizationMember(id: string): Promise<OrganizationMember | undefined>;
  getOrganizationMemberByUser(userId: string): Promise<OrganizationMember | undefined>;
  getOrganizationMemberByOrgAndUser(organizationId: string, userId: string): Promise<OrganizationMember | undefined>;
  createOrganizationMember(member: InsertOrganizationMember): Promise<OrganizationMember>;
  updateOrganizationMember(id: string, member: Partial<InsertOrganizationMember>): Promise<OrganizationMember | undefined>;
  deleteOrganizationMember(id: string): Promise<boolean>;
  countOrganizationMembers(organizationId: string): Promise<number>;

  // Invitation methods
  getInvitations(organizationId: string): Promise<Invitation[]>;
  getInvitation(id: string): Promise<Invitation | undefined>;
  getInvitationByToken(token: string): Promise<Invitation | undefined>;
  getInvitationByEmail(organizationId: string, email: string): Promise<Invitation | undefined>;
  createInvitation(invitation: InsertInvitation): Promise<Invitation>;
  updateInvitation(id: string, invitation: Partial<InsertInvitation>): Promise<Invitation | undefined>;
  deleteInvitation(id: string): Promise<boolean>;
  countPendingInvitations(organizationId: string): Promise<number>;

  getCustomTypes(): Promise<CustomType[]>;
  getCustomTypesByCategory(category: string): Promise<CustomType[]>;
  createCustomType(data: InsertCustomType): Promise<CustomType>;

  sessionStore: Store;
}

export class DatabaseStorage implements IStorage {
  sessionStore: Store;

  constructor() {
    this.sessionStore = new PgSession({
      pool: pgPool,
      tableName: "session",
    }) as unknown as Store;
  }

  // User methods
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1);
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async getUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async updateUser(id: string, user: Partial<InsertUser>): Promise<User | undefined> {
    const [updated] = await db.update(users).set(user).where(eq(users.id, id)).returning();
    return updated;
  }

  async deleteUser(id: string): Promise<boolean> {
    const result = await db.delete(users).where(eq(users.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async updateUserLockout(id: string, failedAttempts: number, lockedUntil: Date | null): Promise<void> {
    await db.update(users).set({ failedAttempts, lockedUntil }).where(eq(users.id, id));
  }

  async updateUserPassword(id: string, hashedPassword: string): Promise<void> {
    await db.update(users).set({ password: hashedPassword }).where(eq(users.id, id));
  }

  // Password Reset Token methods
  async createPasswordResetToken(token: { userId: string; tokenHash: string; expiresAt: Date }): Promise<PasswordResetToken> {
    const [newToken] = await db.insert(passwordResetTokens).values(token).returning();
    return newToken;
  }

  async getPasswordResetToken(tokenHash: string): Promise<PasswordResetToken | undefined> {
    const [token] = await db.select().from(passwordResetTokens).where(eq(passwordResetTokens.tokenHash, tokenHash)).limit(1);
    return token;
  }

  async consumePasswordResetToken(id: string): Promise<void> {
    await db.update(passwordResetTokens).set({ consumedAt: new Date() }).where(eq(passwordResetTokens.id, id));
  }

  // Admin Notification methods
  async getAdminNotifications(): Promise<AdminNotification[]> {
    return await db.select().from(adminNotifications);
  }

  async getUnreadAdminNotifications(): Promise<AdminNotification[]> {
    return await db.select().from(adminNotifications).where(eq(adminNotifications.isRead, "false"));
  }

  async createAdminNotification(notification: InsertAdminNotification): Promise<AdminNotification> {
    const [newNotification] = await db.insert(adminNotifications).values(notification).returning();
    return newNotification;
  }

  async markNotificationAsRead(id: string): Promise<AdminNotification | undefined> {
    const [updated] = await db.update(adminNotifications)
      .set({ isRead: "true", readAt: new Date() })
      .where(eq(adminNotifications.id, id))
      .returning();
    return updated;
  }

  async deleteAdminNotification(id: string): Promise<boolean> {
    const result = await db.delete(adminNotifications).where(eq(adminNotifications.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Project methods
  async getProjects(): Promise<Project[]> {
    return await db.select().from(projects);
  }

  async getProject(id: string): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
    return project;
  }

  async getProjectsByUserId(userId: string): Promise<Project[]> {
    return await db.select().from(projects).where(eq(projects.createdBy, userId));
  }

  async createProject(project: InsertProject & { createdBy?: string }): Promise<Project> {
    const [newProject] = await db.insert(projects).values(project).returning();
    return newProject;
  }

  async updateProject(id: string, project: Partial<InsertProject>): Promise<Project | undefined> {
    const [updated] = await db.update(projects).set(project).where(eq(projects.id, id)).returning();
    return updated;
  }

  async deleteProject(id: string): Promise<boolean> {
    const result = await db.delete(projects).where(eq(projects.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Customer methods
  async getCustomers(): Promise<Customer[]> {
    return await db.select().from(customers);
  }

  async getCustomer(id: string): Promise<Customer | undefined> {
    const [customer] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
    return customer;
  }

  async createCustomer(customer: InsertCustomer): Promise<Customer> {
    const [newCustomer] = await db.insert(customers).values(customer as any).returning();
    return newCustomer;
  }

  async updateCustomer(id: string, customer: Partial<InsertCustomer>): Promise<Customer | undefined> {
    const [updated] = await db.update(customers).set(customer as any).where(eq(customers.id, id)).returning();
    return updated;
  }

  async deleteCustomer(id: string): Promise<boolean> {
    const result = await db.delete(customers).where(eq(customers.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Subcontractor methods
  async getSubcontractors(): Promise<Subcontractor[]> {
    return await db.select().from(subcontractors);
  }

  async getSubcontractor(id: string): Promise<Subcontractor | undefined> {
    const [subcontractor] = await db.select().from(subcontractors).where(eq(subcontractors.id, id)).limit(1);
    return subcontractor;
  }

  async createSubcontractor(subcontractor: InsertSubcontractor): Promise<Subcontractor> {
    const [newSubcontractor] = await db.insert(subcontractors).values(subcontractor as any).returning();
    return newSubcontractor;
  }

  async updateSubcontractor(id: string, subcontractor: Partial<InsertSubcontractor>): Promise<Subcontractor | undefined> {
    const [updated] = await db.update(subcontractors).set(subcontractor as any).where(eq(subcontractors.id, id)).returning();
    return updated;
  }

  async deleteSubcontractor(id: string): Promise<boolean> {
    const result = await db.delete(subcontractors).where(eq(subcontractors.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Transaction methods
  async getTransactions(): Promise<Transaction[]> {
    return await db.select().from(transactions);
  }

  async getTransaction(id: string): Promise<Transaction | undefined> {
    const [transaction] = await db.select().from(transactions).where(eq(transactions.id, id)).limit(1);
    return transaction;
  }

  async getTransactionByInvoiceNumber(invoiceNumber: string, excludeId?: string): Promise<Transaction | undefined> {
    const conditions = [eq(transactions.invoiceNumber, invoiceNumber)];
    if (excludeId) {
      conditions.push(ne(transactions.id, excludeId));
    }
    const [transaction] = await db.select().from(transactions)
      .where(and(...conditions))
      .limit(1);
    return transaction;
  }

  async createTransaction(transaction: InsertTransaction): Promise<Transaction> {
    const [newTransaction] = await db.insert(transactions).values(transaction).returning();
    return newTransaction;
  }

  async updateTransaction(id: string, transaction: Partial<InsertTransaction>): Promise<Transaction | undefined> {
    const [updated] = await db.update(transactions).set(transaction).where(eq(transactions.id, id)).returning();
    return updated;
  }

  async deleteTransaction(id: string): Promise<boolean> {
    const result = await db.delete(transactions).where(eq(transactions.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Site Diary methods
  async getSiteDiaryEntries(): Promise<SiteDiary[]> {
    return await db.select().from(siteDiary);
  }

  async getSiteDiaryEntry(id: string): Promise<SiteDiary | undefined> {
    const [entry] = await db.select().from(siteDiary).where(eq(siteDiary.id, id)).limit(1);
    return entry;
  }

  async getSiteDiaryByProjectAndDate(projectId: string, date: string): Promise<SiteDiary | undefined> {
    const [entry] = await db.select().from(siteDiary)
      .where(and(eq(siteDiary.projectId, projectId), eq(siteDiary.date, date)))
      .limit(1);
    return entry;
  }

  async createSiteDiaryEntry(entry: InsertSiteDiary): Promise<SiteDiary> {
    const [newEntry] = await db.insert(siteDiary).values(entry).returning();
    return newEntry;
  }

  async updateSiteDiaryEntry(id: string, entry: Partial<InsertSiteDiary>): Promise<SiteDiary | undefined> {
    const [updated] = await db.update(siteDiary).set(entry).where(eq(siteDiary.id, id)).returning();
    return updated;
  }

  async deleteSiteDiaryEntry(id: string): Promise<boolean> {
    const result = await db.delete(siteDiary).where(eq(siteDiary.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Timesheet methods
  async getTimesheets(): Promise<Timesheet[]> {
    return await db.select().from(timesheets);
  }

  async getTimesheet(id: string): Promise<Timesheet | undefined> {
    const [timesheet] = await db.select().from(timesheets).where(eq(timesheets.id, id)).limit(1);
    return timesheet;
  }

  async getTimesheetWorkerCount(projectId: string, date: string): Promise<number> {
    const result = await db
      .select({ total: sum(timesheets.workerCount) })
      .from(timesheets)
      .where(and(eq(timesheets.projectId, projectId), eq(timesheets.date, date)));
    return Number(result[0]?.total || 0);
  }

  async getTimesheetTotalHours(projectId: string, date: string): Promise<string> {
    const result = await db
      .select({ total: sum(timesheets.hours) })
      .from(timesheets)
      .where(and(eq(timesheets.projectId, projectId), eq(timesheets.date, date)));
    return result[0]?.total || "0";
  }

  async createTimesheet(timesheet: InsertTimesheet): Promise<Timesheet> {
    const [newTimesheet] = await db.insert(timesheets).values(timesheet).returning();
    return newTimesheet;
  }

  async updateTimesheet(id: string, timesheet: Partial<InsertTimesheet>): Promise<Timesheet | undefined> {
    const [updated] = await db.update(timesheets).set(timesheet).where(eq(timesheets.id, id)).returning();
    return updated;
  }

  async deleteTimesheet(id: string): Promise<boolean> {
    const result = await db.delete(timesheets).where(eq(timesheets.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Invoice methods
  async getInvoices(): Promise<Invoice[]> {
    return await db.select().from(invoices);
  }

  async getInvoice(id: string): Promise<Invoice | undefined> {
    const [invoice] = await db.select().from(invoices).where(eq(invoices.id, id)).limit(1);
    return invoice;
  }

  async getInvoiceByNumber(invoiceNumber: string, excludeId?: string): Promise<Invoice | undefined> {
    const conditions = [eq(invoices.invoiceNumber, invoiceNumber)];
    if (excludeId) {
      conditions.push(ne(invoices.id, excludeId));
    }
    const [invoice] = await db.select().from(invoices)
      .where(and(...conditions))
      .limit(1);
    return invoice;
  }

  async createInvoice(invoice: InsertInvoice): Promise<Invoice> {
    const [newInvoice] = await db.insert(invoices).values(invoice).returning();
    return newInvoice;
  }

  async updateInvoice(id: string, invoice: Partial<InsertInvoice>): Promise<Invoice | undefined> {
    const [updated] = await db.update(invoices).set(invoice).where(eq(invoices.id, id)).returning();
    return updated;
  }

  async deleteInvoice(id: string): Promise<boolean> {
    const result = await db.delete(invoices).where(eq(invoices.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Progress Payment methods
  async getProgressPayments(): Promise<ProgressPayment[]> {
    return await db.select().from(progressPayments);
  }

  async getProgressPayment(id: string): Promise<ProgressPayment | undefined> {
    const [payment] = await db.select().from(progressPayments).where(eq(progressPayments.id, id)).limit(1);
    return payment;
  }

  async createProgressPayment(payment: InsertProgressPayment): Promise<ProgressPayment> {
    const [newPayment] = await db.insert(progressPayments).values(payment).returning();
    return newPayment;
  }

  async updateProgressPayment(id: string, payment: Partial<InsertProgressPayment>): Promise<ProgressPayment | undefined> {
    const [updated] = await db.update(progressPayments).set(payment).where(eq(progressPayments.id, id)).returning();
    return updated;
  }

  async deleteProgressPayment(id: string): Promise<boolean> {
    const result = await db.delete(progressPayments).where(eq(progressPayments.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async getProgressPaymentsByProject(projectId: string): Promise<ProgressPayment[]> {
    return await db.select().from(progressPayments).where(eq(progressPayments.projectId, projectId));
  }

  async getProgressPaymentsByContract(contractId: string): Promise<ProgressPayment[]> {
    return await db.select().from(progressPayments).where(eq(progressPayments.contractId, contractId));
  }

  // Progress Payment Line Item methods
  async getProgressPaymentLineItems(progressPaymentId: string): Promise<ProgressPaymentLineItem[]> {
    return await db.select().from(progressPaymentLineItems).where(eq(progressPaymentLineItems.progressPaymentId, progressPaymentId));
  }

  async createProgressPaymentLineItem(item: InsertProgressPaymentLineItem): Promise<ProgressPaymentLineItem> {
    const [newItem] = await db.insert(progressPaymentLineItems).values(item).returning();
    return newItem;
  }

  async updateProgressPaymentLineItem(id: string, item: Partial<InsertProgressPaymentLineItem>): Promise<ProgressPaymentLineItem | undefined> {
    const [updated] = await db.update(progressPaymentLineItems).set(item).where(eq(progressPaymentLineItems.id, id)).returning();
    return updated;
  }

  async deleteProgressPaymentLineItem(id: string): Promise<boolean> {
    const result = await db.delete(progressPaymentLineItems).where(eq(progressPaymentLineItems.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async deleteProgressPaymentLineItemsByPayment(progressPaymentId: string): Promise<boolean> {
    const result = await db.delete(progressPaymentLineItems).where(eq(progressPaymentLineItems.progressPaymentId, progressPaymentId));
    return result.rowCount ? result.rowCount >= 0 : true;
  }

  // Task methods
  async getTasks(): Promise<Task[]> {
    return await db.select().from(tasks);
  }

  async getTask(id: string): Promise<Task | undefined> {
    const [task] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
    return task;
  }

  async createTask(task: InsertTask): Promise<Task> {
    const [newTask] = await db.insert(tasks).values(task).returning();
    return newTask;
  }

  async updateTask(id: string, task: Partial<InsertTask>): Promise<Task | undefined> {
    const [updated] = await db.update(tasks).set(task).where(eq(tasks.id, id)).returning();
    return updated;
  }

  async deleteTask(id: string): Promise<boolean> {
    const result = await db.delete(tasks).where(eq(tasks.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Budget Item methods
  async getBudgetItems(projectId?: string): Promise<BudgetItem[]> {
    if (projectId) {
      return await db.select().from(budgetItems).where(eq(budgetItems.projectId, projectId));
    }
    return await db.select().from(budgetItems);
  }

  async getBudgetItem(id: string): Promise<BudgetItem | undefined> {
    const [item] = await db.select().from(budgetItems).where(eq(budgetItems.id, id)).limit(1);
    return item;
  }

  async createBudgetItem(item: InsertBudgetItem): Promise<BudgetItem> {
    const [newItem] = await db.insert(budgetItems).values(item).returning();
    return newItem;
  }

  async updateBudgetItem(id: string, item: Partial<InsertBudgetItem>): Promise<BudgetItem | undefined> {
    const [updated] = await db.update(budgetItems).set(item).where(eq(budgetItems.id, id)).returning();
    return updated;
  }

  async deleteBudgetItem(id: string): Promise<boolean> {
    const result = await db.delete(budgetItems).where(eq(budgetItems.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Contract methods
  async getContracts(): Promise<Contract[]> {
    return await db.select().from(contracts);
  }

  async getContract(id: string): Promise<Contract | undefined> {
    const [contract] = await db.select().from(contracts).where(eq(contracts.id, id)).limit(1);
    return contract;
  }

  async createContract(contract: InsertContract): Promise<Contract> {
    const [newContract] = await db.insert(contracts).values(contract as any).returning();
    return newContract;
  }

  async updateContract(id: string, contract: Partial<InsertContract>): Promise<Contract | undefined> {
    const [updated] = await db.update(contracts).set(contract as any).where(eq(contracts.id, id)).returning();
    return updated;
  }

  async deleteContract(id: string): Promise<boolean> {
    // First delete all line items for this contract
    await db.delete(contractLineItems).where(eq(contractLineItems.contractId, id));
    const result = await db.delete(contracts).where(eq(contracts.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Contract Line Item methods
  async getContractLineItems(contractId: string): Promise<ContractLineItem[]> {
    return await db.select().from(contractLineItems).where(eq(contractLineItems.contractId, contractId));
  }

  async createContractLineItem(item: InsertContractLineItem): Promise<ContractLineItem> {
    const [lineItem] = await db.insert(contractLineItems).values(item).returning();
    return lineItem;
  }

  async updateContractLineItem(id: string, item: Partial<InsertContractLineItem>): Promise<ContractLineItem | undefined> {
    const [updated] = await db.update(contractLineItems).set(item).where(eq(contractLineItems.id, id)).returning();
    return updated;
  }

  async deleteContractLineItem(id: string): Promise<boolean> {
    const result = await db.delete(contractLineItems).where(eq(contractLineItems.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async deleteContractLineItemsByContract(contractId: string): Promise<boolean> {
    const result = await db.delete(contractLineItems).where(eq(contractLineItems.contractId, contractId));
    return true;
  }

  // Payment Plan methods
  async getPaymentPlans(): Promise<PaymentPlan[]> {
    return await db.select().from(paymentPlans);
  }

  async getPaymentPlan(id: string): Promise<PaymentPlan | undefined> {
    const [plan] = await db.select().from(paymentPlans).where(eq(paymentPlans.id, id)).limit(1);
    return plan;
  }

  async createPaymentPlan(plan: InsertPaymentPlan): Promise<PaymentPlan> {
    const [newPlan] = await db.insert(paymentPlans).values(plan).returning();
    return newPlan;
  }

  async updatePaymentPlan(id: string, plan: Partial<InsertPaymentPlan>): Promise<PaymentPlan | undefined> {
    const [updated] = await db.update(paymentPlans).set(plan).where(eq(paymentPlans.id, id)).returning();
    return updated;
  }

  async deletePaymentPlan(id: string): Promise<boolean> {
    const result = await db.delete(paymentPlans).where(eq(paymentPlans.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Document methods
  async getDocuments(projectId?: string): Promise<Document[]> {
    if (projectId) {
      return await db.select().from(documents).where(eq(documents.projectId, projectId));
    }
    return await db.select().from(documents);
  }

  async getDocument(id: string): Promise<Document | undefined> {
    const [doc] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
    return doc;
  }

  async createDocument(doc: InsertDocument): Promise<Document> {
    const [newDoc] = await db.insert(documents).values(doc).returning();
    return newDoc;
  }

  async updateDocument(id: string, doc: Partial<InsertDocument>): Promise<Document | undefined> {
    const [updated] = await db.update(documents).set(doc).where(eq(documents.id, id)).returning();
    return updated;
  }

  async deleteDocument(id: string): Promise<boolean> {
    const result = await db.delete(documents).where(eq(documents.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Subscription Request methods
  async getSubscriptionRequests(): Promise<SubscriptionRequest[]> {
    return await db.select().from(subscriptionRequests);
  }

  async getSubscriptionRequestsByUser(userId: string): Promise<SubscriptionRequest[]> {
    return await db.select().from(subscriptionRequests).where(eq(subscriptionRequests.userId, userId));
  }

  async getSubscriptionRequest(id: string): Promise<SubscriptionRequest | undefined> {
    const [request] = await db.select().from(subscriptionRequests).where(eq(subscriptionRequests.id, id)).limit(1);
    return request;
  }

  async createSubscriptionRequest(request: InsertSubscriptionRequest): Promise<SubscriptionRequest> {
    const [newRequest] = await db.insert(subscriptionRequests).values(request).returning();
    return newRequest;
  }

  async updateSubscriptionRequest(id: string, request: Partial<SubscriptionRequest>): Promise<SubscriptionRequest | undefined> {
    const [updated] = await db.update(subscriptionRequests).set(request).where(eq(subscriptionRequests.id, id)).returning();
    return updated;
  }

  // Enterprise Request methods
  async getEnterpriseRequests(): Promise<EnterpriseRequest[]> {
    return await db.select().from(enterpriseRequests);
  }

  async getEnterpriseRequestsByUser(userId: string): Promise<EnterpriseRequest[]> {
    return await db.select().from(enterpriseRequests).where(eq(enterpriseRequests.userId, userId));
  }

  async getEnterpriseRequest(id: string): Promise<EnterpriseRequest | undefined> {
    const [request] = await db.select().from(enterpriseRequests).where(eq(enterpriseRequests.id, id)).limit(1);
    return request;
  }

  async createEnterpriseRequest(request: InsertEnterpriseRequest): Promise<EnterpriseRequest> {
    const [newRequest] = await db.insert(enterpriseRequests).values(request).returning();
    return newRequest;
  }

  async updateEnterpriseRequest(id: string, request: Partial<EnterpriseRequest>): Promise<EnterpriseRequest | undefined> {
    const [updated] = await db.update(enterpriseRequests).set(request).where(eq(enterpriseRequests.id, id)).returning();
    return updated;
  }

  // Organization methods
  async getOrganization(id: string): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.id, id)).limit(1);
    return org;
  }

  async getOrganizationByOwner(ownerId: string): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.ownerId, ownerId)).limit(1);
    return org;
  }

  async createOrganization(org: InsertOrganization): Promise<Organization> {
    const [newOrg] = await db.insert(organizations).values(org).returning();
    return newOrg;
  }

  async updateOrganization(id: string, org: Partial<InsertOrganization>): Promise<Organization | undefined> {
    const [updated] = await db.update(organizations).set(org).where(eq(organizations.id, id)).returning();
    return updated;
  }

  // Organization Member methods
  async getOrganizationMembers(organizationId: string): Promise<OrganizationMember[]> {
    return await db.select().from(organizationMembers).where(eq(organizationMembers.organizationId, organizationId));
  }

  async getOrganizationMember(id: string): Promise<OrganizationMember | undefined> {
    const [member] = await db.select().from(organizationMembers).where(eq(organizationMembers.id, id)).limit(1);
    return member;
  }

  async getOrganizationMemberByUser(userId: string): Promise<OrganizationMember | undefined> {
    const [member] = await db.select().from(organizationMembers)
      .where(eq(organizationMembers.userId, userId))
      .limit(1);
    return member;
  }

  async getOrganizationMemberByOrgAndUser(organizationId: string, userId: string): Promise<OrganizationMember | undefined> {
    const [member] = await db.select().from(organizationMembers)
      .where(and(eq(organizationMembers.organizationId, organizationId), eq(organizationMembers.userId, userId)))
      .limit(1);
    return member;
  }

  async createOrganizationMember(member: InsertOrganizationMember): Promise<OrganizationMember> {
    const [newMember] = await db.insert(organizationMembers).values(member).returning();
    return newMember;
  }

  async updateOrganizationMember(id: string, member: Partial<InsertOrganizationMember>): Promise<OrganizationMember | undefined> {
    const [updated] = await db.update(organizationMembers).set(member).where(eq(organizationMembers.id, id)).returning();
    return updated;
  }

  async deleteOrganizationMember(id: string): Promise<boolean> {
    const result = await db.delete(organizationMembers).where(eq(organizationMembers.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async countOrganizationMembers(organizationId: string): Promise<number> {
    const members = await db.select().from(organizationMembers).where(eq(organizationMembers.organizationId, organizationId));
    return members.length;
  }

  // Invitation methods
  async getInvitations(organizationId: string): Promise<Invitation[]> {
    return await db.select().from(invitations).where(eq(invitations.organizationId, organizationId));
  }

  async getInvitation(id: string): Promise<Invitation | undefined> {
    const [invitation] = await db.select().from(invitations).where(eq(invitations.id, id)).limit(1);
    return invitation;
  }

  async getInvitationByToken(token: string): Promise<Invitation | undefined> {
    const [invitation] = await db.select().from(invitations).where(eq(invitations.token, token)).limit(1);
    return invitation;
  }

  async getInvitationByEmail(organizationId: string, email: string): Promise<Invitation | undefined> {
    const [invitation] = await db.select().from(invitations)
      .where(and(eq(invitations.organizationId, organizationId), eq(invitations.email, email)))
      .limit(1);
    return invitation;
  }

  async createInvitation(invitation: InsertInvitation): Promise<Invitation> {
    const [newInvitation] = await db.insert(invitations).values(invitation).returning();
    return newInvitation;
  }

  async updateInvitation(id: string, invitation: Partial<InsertInvitation>): Promise<Invitation | undefined> {
    const [updated] = await db.update(invitations).set(invitation).where(eq(invitations.id, id)).returning();
    return updated;
  }

  async deleteInvitation(id: string): Promise<boolean> {
    const result = await db.delete(invitations).where(eq(invitations.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async countPendingInvitations(organizationId: string): Promise<number> {
    const pending = await db.select().from(invitations)
      .where(and(eq(invitations.organizationId, organizationId), eq(invitations.status, "pending")));
    return pending.length;
  }

  async getCustomTypes(): Promise<CustomType[]> {
    return await db.select().from(customTypes);
  }

  async getCustomTypesByCategory(category: string): Promise<CustomType[]> {
    return await db.select().from(customTypes).where(eq(customTypes.category, category));
  }

  async createCustomType(data: InsertCustomType): Promise<CustomType> {
    const [customType] = await db.insert(customTypes).values(data).returning();
    return customType;
  }
}

export const storage = new DatabaseStorage();
