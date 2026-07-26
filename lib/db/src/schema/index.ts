import { sql } from "drizzle-orm";
import { pgTable, text, varchar, decimal, date, timestamp, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// İş Grupları enum
export const isGrubuEnum = [
  "Kaba İmalat",
  "İnce İmalat",
  "Mekanik Tesisat",
  "Elektrik Tesisat",
  "Çevre Düzenlemesi ve Altyapı",
  "Genel Giderler ve Endirekt Giderler"
] as const;

// Rayiç Grupları enum
export const rayicGrubuEnum = [
  "Malzeme",
  "İşçilik",
  "Makine Ekipman",
  "Paket",
  "Genel Giderler ve Endirekt Giderler"
] as const;

// Proje durumları
export const projectStatusEnum = ["Planlama", "Devam Ediyor", "Tamamlandı", "Askıda"] as const;

// Görev durumları
export const taskStatusEnum = ["Beklemede", "Devam Ediyor", "Tamamlandı", "İptal"] as const;

// İşlem tipleri
export const transactionTypeEnum = ["Gelir", "Gider"] as const;

// Gelir türleri (sadece Gelir işlemleri için)
export const incomeKindEnum = [
  "Avans Ödemesi",
  "Hakediş Ödemesi",
  "Teminat İadesi",
  "Fiyat Farkı"
] as const;

// Gider türleri (sadece Gider işlemleri için)
export const expenseKindEnum = [
  "Malzeme Alımı",
  "İşçilik Ödemesi",
  "Taşeron Ödemesi",
  "Kira Gideri",
  "Yakıt Gideri",
  "Vergi/Harç",
  "Sigorta",
  "Diğer Giderler"
] as const;

// Ödeme yöntemleri
export const paymentMethodEnum = [
  "Nakit",
  "Havale/EFT",
  "Çek",
  "Kredi Kartı"
] as const;

// Fatura tipleri
export const invoiceTypeEnum = ["Alış", "Satış"] as const;

// Fatura durumları
export const invoiceStatusEnum = ["Ödenmedi", "Kısmi Ödendi", "Ödendi"] as const;

// Sözleşme tipleri
export const contractTypeEnum = ["Anahtar Teslim", "Maliyet + Kar", "Birim Fiyatlı"] as const;

// KDV oranları
export const vatRateEnum = [0, 1, 10, 20] as const;

// Hakediş durumları
export const progressPaymentStatusEnum = ["Bekliyor", "Kısmi Ödendi", "Ödendi"] as const;

// Hakediş yönü (kime yapılıyor)
export const progressPaymentDirectionEnum = ["Müşteriye", "Taşeron/Tedarikçiye"] as const;

// Bütçe kalemi durumları
export const budgetItemStatusEnum = ["Başlamadı", "Devam Ediyor", "Tamamlandı"] as const;

// Projeler tablosu
export const projects = pgTable("projects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  location: text("location"),
  area: decimal("area", { precision: 10, scale: 2 }),
  startDate: date("start_date"),
  endDate: date("end_date"),
  status: text("status").notNull().default("Planlama"),
  description: text("description"),
  notes: text("notes"),
  customerId: varchar("customer_id"),
  contractId: varchar("contract_id"), // Bağlı müşteri sözleşmesi
  contractType: text("contract_type"),
  contractAmount: decimal("contract_amount", { precision: 15, scale: 2 }),
  profitMargin: decimal("profit_margin", { precision: 5, scale: 2 }),
  advancePayment: decimal("advance_payment", { precision: 15, scale: 2 }).default("0"),
  advanceDeductionRate: decimal("advance_deduction_rate", { precision: 5, scale: 2 }).default("0"),
  createdBy: varchar("created_by"), // Projeyi oluşturan kullanıcı ID'si
  organizationId: varchar("organization_id"), // Verinin ait olduğu organizasyon (izolasyon için)
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
  createdBy: true,
  organizationId: true,
});

export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;

// İletişim kişisi tipi
export interface ContactPerson {
  name: string;
  phone?: string;
  email?: string;
  title?: string; // Ünvan (Müdür, Şef, vb.)
}

// Müşteriler tablosu
export const customers = pgTable("customers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").default(""),
  companyName: text("company_name"),
  contactPerson: text("contact_person"),
  phone: text("phone"),
  email: text("email"),
  address: text("address"),
  contacts: jsonb("contacts").$type<ContactPerson[]>().default([]),
  organizationId: varchar("organization_id"), // Verinin ait olduğu organizasyon (izolasyon için)
  createdAt: timestamp("created_at").defaultNow(),
});

const baseInsertCustomerSchema = createInsertSchema(customers).omit({
  id: true,
  createdAt: true,
  organizationId: true,
});

export const insertCustomerBaseSchema = baseInsertCustomerSchema.extend({
  name: z.string().optional().default(""),
  companyName: z.string().optional().default(""),
  contacts: z.array(z.object({
    name: z.string(),
    phone: z.string().optional(),
    email: z.string().optional(),
    title: z.string().optional(),
  })).optional().default([]),
});

export const insertCustomerSchema = insertCustomerBaseSchema.refine(
  (data) => (data.name && data.name.trim().length > 0) || (data.companyName && data.companyName.trim().length > 0),
  { message: "Ad Soyad veya Firma Adı alanlarından en az biri doldurulmalıdır", path: ["name"] }
);

export type InsertCustomer = z.infer<typeof insertCustomerSchema>;
export type Customer = typeof customers.$inferSelect;

// Taşeron/Tedarikçi türleri
export const supplierTypeEnum = ["Taşeron", "Tedarikçi"] as const;

// Taşeronlar ve Tedarikçiler tablosu
export const subcontractors = pgTable("subcontractors", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  type: text("type").default("Taşeron"), // Taşeron veya Tedarikçi
  contactPerson: text("contact_person"), // Geriye uyumluluk için tutuldu
  phone: text("phone"),
  email: text("email"),
  address: text("address"),
  specialty: text("specialty"),
  contacts: jsonb("contacts").$type<ContactPerson[]>().default([]),
  organizationId: varchar("organization_id"), // Verinin ait olduğu organizasyon (izolasyon için)
  createdAt: timestamp("created_at").defaultNow(),
});

const baseInsertSubcontractorSchema = createInsertSchema(subcontractors).omit({
  id: true,
  createdAt: true,
  organizationId: true,
});

export const insertSubcontractorSchema = baseInsertSubcontractorSchema.extend({
  type: z.string().optional().default("Taşeron"),
  contacts: z.array(z.object({
    name: z.string(),
    phone: z.string().optional(),
    email: z.string().optional(),
    title: z.string().optional(),
  })).optional().default([]),
});

export type InsertSubcontractor = z.infer<typeof insertSubcontractorSchema>;
export type Subcontractor = typeof subcontractors.$inferSelect;

// Gelir/Gider işlemleri tablosu
export const transactions = pgTable("transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull(),
  type: text("type").notNull(),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  date: date("date").notNull(),
  description: text("description"),
  // Gider için kategoriler (Gelir için opsiyonel)
  isGrubu: text("is_grubu"),
  rayicGrubu: text("rayic_grubu"),
  invoiceNumber: text("invoice_number"),
  // Gider için taşeron/tedarikçi bağlantısı
  subcontractorId: varchar("subcontractor_id"),
  // Hangi hakedişe dahil edildiği (gider için)
  progressPaymentId: varchar("progress_payment_id"),
  // Gelir için yeni alanlar
  incomeKind: text("income_kind"), // Avans, Hakediş, Teminat İadesi, Fiyat Farkı
  customerId: varchar("customer_id"), // Gelir için müşteri bağlantısı
  linkedProgressPaymentId: varchar("linked_progress_payment_id"), // Hakediş ödemesi için bağlantı
  // Hem Gelir hem Gider için ortak alanlar
  paymentMethod: text("payment_method"), // Nakit, Havale/EFT, Çek, Kredi Kartı
  checkDueDate: date("check_due_date"), // Çek için vade tarihi
  receiptNumber: text("receipt_number"), // Makbuz/Dekont numarası
  // Gider için türü
  expenseKind: text("expense_kind"), // Malzeme Alımı, İşçilik Ödemesi, Taşeron Ödemesi, vb.
  createdAt: timestamp("created_at").defaultNow(),
});

// Helper to convert empty strings to null for optional fields
const emptyStringToNull = z.string().transform(val => val === "" ? null : val).nullable().optional();

export const insertTransactionSchema = createInsertSchema(transactions).omit({
  id: true,
  createdAt: true,
}).extend({
  subcontractorId: emptyStringToNull,
  customerId: emptyStringToNull,
  linkedProgressPaymentId: emptyStringToNull,
  isGrubu: emptyStringToNull,
  rayicGrubu: emptyStringToNull,
  incomeKind: emptyStringToNull,
  expenseKind: emptyStringToNull,
  paymentMethod: emptyStringToNull,
  checkDueDate: emptyStringToNull,
  receiptNumber: emptyStringToNull,
  invoiceNumber: emptyStringToNull,
});

export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type Transaction = typeof transactions.$inferSelect;

// Extended type for transactions with project, subcontractor and customer information
export interface TransactionWithProject extends Transaction {
  projectName: string;
  subcontractorName?: string;
  customerName?: string;
  linkedProgressPaymentNumber?: number;
}

// Faturalar tablosu
export const invoices = pgTable("invoices", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  invoiceNumber: text("invoice_number").notNull(),
  type: text("type").notNull(), // Alış veya Satış
  projectId: varchar("project_id"), // Optional - fatura bir projeye bağlı olabilir
  customerId: varchar("customer_id"), // Satış faturası için müşteri
  subcontractorId: varchar("subcontractor_id"), // Alış faturası için taşeron
  date: date("date").notNull(),
  dueDate: date("due_date"), // Vade tarihi
  subtotal: decimal("subtotal", { precision: 12, scale: 2 }).notNull(), // KDV hariç tutar
  taxRate: decimal("tax_rate", { precision: 5, scale: 2 }).notNull().default("20"), // KDV oranı (%)
  taxAmount: decimal("tax_amount", { precision: 12, scale: 2 }).notNull(), // KDV tutarı
  total: decimal("total", { precision: 12, scale: 2 }).notNull(), // KDV dahil toplam
  status: text("status").notNull().default("Ödenmedi"), // Ödeme durumu
  paidAmount: decimal("paid_amount", { precision: 12, scale: 2 }).default("0"), // Ödenen tutar
  description: text("description"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertInvoiceSchema = createInsertSchema(invoices).omit({
  id: true,
  createdAt: true,
});

export type InsertInvoice = z.infer<typeof insertInvoiceSchema>;
export type Invoice = typeof invoices.$inferSelect;

// İş programı görevleri tablosu
export const tasks = pgTable("tasks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id"), // Nullable - görev projeye bağlı olmayabilir
  title: text("title").notNull(),
  description: text("description"),
  startDate: date("start_date"),
  dueDate: date("due_date"),
  status: text("status").notNull().default("Beklemede"), // Beklemede, Devam Ediyor, Tamamlandı, İptal
  priority: text("priority").default("Orta"), // Düşük, Orta, Yüksek, Acil
  progress: integer("progress").notNull().default(0), // 0-100 arası ilerleme yüzdesi
  assignedTo: text("assigned_to"),
  checklist: jsonb("checklist").default(sql`'[]'::jsonb`), // Alt görevler [{id: string, text: string, completed: boolean}]
  createdAt: timestamp("created_at").defaultNow(),
});

export const taskPriorityEnum = ["Düşük", "Orta", "Yüksek", "Acil"] as const;

export const insertTaskSchema = createInsertSchema(tasks).omit({
  id: true,
  createdAt: true,
});

export type InsertTask = z.infer<typeof insertTaskSchema>;
export type Task = typeof tasks.$inferSelect;

// Checklist item type
export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
}

// Bütçe kalemleri tablosu
export const budgetItems = pgTable("budget_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  quantity: decimal("quantity", { precision: 10, scale: 2 }).notNull(),
  unit: text("unit").notNull(),
  unitPrice: decimal("unit_price", { precision: 12, scale: 2 }).notNull(),
  isGrubu: text("is_grubu").notNull(),
  rayicGrubu: text("rayic_grubu").notNull(),
  startDate: date("start_date"),
  endDate: date("end_date"),
  status: text("status").notNull().default("Başlamadı"),
  progress: integer("progress").notNull().default(0), // 0-100 arası yüzde
  actualQuantity: decimal("actual_quantity", { precision: 10, scale: 2 }),
  actualUnitPrice: decimal("actual_unit_price", { precision: 12, scale: 2 }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertBudgetItemSchema = createInsertSchema(budgetItems).omit({
  id: true,
  createdAt: true,
});

export type InsertBudgetItem = z.infer<typeof insertBudgetItemSchema>;
export type BudgetItem = typeof budgetItems.$inferSelect;

// Kullanıcı rolleri
export const userRoleEnum = ["admin", "subscriber", "demo"] as const;

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  fullName: text("full_name"),
  email: text("email").unique(),
  companyName: text("company_name"),
  country: text("country"),
  city: text("city"),
  phone: text("phone"),
  role: text("role").notNull().default("demo"), // admin, subscriber, demo
  subscriptionPlan: text("subscription_plan"), // monthly, yearly, starter, pro, enterprise
  subscriptionStartDate: timestamp("subscription_start_date"),
  subscriptionEndDate: timestamp("subscription_end_date"),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  failedAttempts: integer("failed_attempts").default(0), // Başarısız giriş sayısı
  lockedUntil: timestamp("locked_until"), // Hesap kilitleme süresi
  createdAt: timestamp("created_at").defaultNow(),
});

// Şifre sıfırlama token tablosu
export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  tokenHash: text("token_hash").notNull(), // Token hash olarak saklanır
  expiresAt: timestamp("expires_at").notNull(),
  consumedAt: timestamp("consumed_at"), // Kullanıldığında işaretlenir
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPasswordResetTokenSchema = createInsertSchema(passwordResetTokens).omit({
  id: true,
  createdAt: true,
});

export type InsertPasswordResetToken = z.infer<typeof insertPasswordResetTokenSchema>;
export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  fullName: true,
  email: true,
  companyName: true,
  country: true,
  city: true,
  phone: true,
  role: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Public user type (without password) - safe to send to client
export type PublicUser = Omit<User, "password">;

// Şifre politikası validasyonu
export const passwordSchema = z.string()
  .min(6, "Şifre en az 6 karakter olmalıdır")
  .regex(/[A-Z]/, "Şifre en az bir büyük harf içermelidir")
  .regex(/[a-z]/, "Şifre en az bir küçük harf içermelidir")
  .regex(/[0-9]/, "Şifre en az bir rakam içermelidir")
  .regex(/[!@#$%^&*(),.?":{}|<>_\-+=\[\]\\\/~`]/, "Şifre en az bir özel karakter içermelidir");

// Kayıt formu için genişletilmiş şema
export const registerUserSchema = z.object({
  username: z.string().min(3, "Kullanıcı adı en az 3 karakter olmalıdır").regex(/^[a-zA-Z0-9_]+$/, "Kullanıcı adı sadece harf, rakam ve alt çizgi içerebilir"),
  fullName: z.string().min(2, "Ad Soyad en az 2 karakter olmalıdır"),
  email: z.string().email("Geçerli bir e-posta adresi girin"),
  phone: z.string().min(10, "Telefon numarası en az 10 karakter olmalıdır"),
  password: passwordSchema,
  confirmPassword: z.string(),
  companyName: z.string().optional(),
  country: z.string().min(1, "Ülke seçimi zorunludur"),
  city: z.string().min(1, "Şehir girilmesi zorunludur"),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Şifreler eşleşmiyor",
  path: ["confirmPassword"],
});

export type RegisterUser = z.infer<typeof registerUserSchema>;

// Admin bildirimleri tablosu (yeni kayıtlar için)
export const adminNotifications = pgTable("admin_notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  type: text("type").notNull().default("new_registration"), // new_registration, subscription_request, etc.
  userId: varchar("user_id").notNull(),
  title: text("title").notNull(),
  message: text("message"),
  isRead: text("is_read").notNull().default("false"),
  readAt: timestamp("read_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAdminNotificationSchema = createInsertSchema(adminNotifications).omit({
  id: true,
  createdAt: true,
});

export type InsertAdminNotification = z.infer<typeof insertAdminNotificationSchema>;
export type AdminNotification = typeof adminNotifications.$inferSelect;

// Modül erişim haritası
export const moduleAccessMap = {
  demo: ["dashboard", "profile"], // Demo kullanıcılar sadece gösterge paneli ve profil görebilir
  subscriber: ["dashboard", "projects", "transactions", "invoices", "customers", "subcontractors", "contracts", "progress-payments", "budget", "tasks", "timesheets", "site-diary", "reports", "profile"],
  admin: ["dashboard", "projects", "transactions", "invoices", "customers", "subcontractors", "contracts", "progress-payments", "budget", "tasks", "timesheets", "site-diary", "reports", "profile", "admin", "users"],
} as const;

// Puantaj (Günlük işçi çalışma kayıtları) tablosu
export const timesheets = pgTable("timesheets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull(),
  subcontractorId: varchar("subcontractor_id"),
  date: date("date").notNull(),
  isGrubu: text("is_grubu").notNull(),
  workerCount: integer("worker_count").notNull(),
  hours: decimal("hours", { precision: 5, scale: 2 }).notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertTimesheetSchema = createInsertSchema(timesheets).omit({
  id: true,
  createdAt: true,
});

export type InsertTimesheet = z.infer<typeof insertTimesheetSchema>;
export type Timesheet = typeof timesheets.$inferSelect;

// Şantiye Defteri (Günlük şantiye raporları) tablosu
export const siteDiary = pgTable("site_diary", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull(),
  date: date("date").notNull(),
  weather: text("weather"),
  workDone: text("work_done").notNull(),
  materialsUsed: text("materials_used"),
  totalWorkers: integer("total_workers"),
  totalHours: decimal("total_hours", { precision: 10, scale: 2 }), // Toplam adam-saat (puantajdan otomatik hesaplanır)
  issues: text("issues"),
  notes: text("notes"),
  photos: text("photos").array(), // Yapılan işlerin fotoğrafları (URL'ler)
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSiteDiarySchema = createInsertSchema(siteDiary).omit({
  id: true,
  createdAt: true,
});

export type InsertSiteDiary = z.infer<typeof insertSiteDiarySchema>;
export type SiteDiary = typeof siteDiary.$inferSelect;

// Hakediş (Progress Payments) tablosu
export const progressPayments = pgTable("progress_payments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull(),
  paymentNumber: integer("payment_number").notNull(),
  date: date("date").notNull(),
  description: text("description").notNull(),
  // Hakediş yönü: Müşteriye veya Taşeron/Tedarikçiye
  paymentDirection: text("payment_direction").notNull().default("Müşteriye"),
  // İlişkili sözleşme
  contractId: varchar("contract_id"),
  // Sözleşme türü (otomatik doldurulur)
  contractType: text("contract_type"),
  // Müşteri veya Taşeron/Tedarikçi
  customerId: varchar("customer_id"),
  subcontractorId: varchar("subcontractor_id"),
  workCompleted: text("work_completed"),
  transactionIds: jsonb("transaction_ids").default(sql`'[]'::jsonb`), // Seçilen gider transaction ID'leri
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  // Maliyet + Kar sözleşmeleri için kar oranı
  contractorFeeRate: decimal("contractor_fee_rate", { precision: 5, scale: 2 }).default("0"),
  grossAmount: decimal("gross_amount", { precision: 15, scale: 2 }),
  advanceDeductionRate: decimal("advance_deduction_rate", { precision: 5, scale: 2 }).default("0"),
  advanceDeduction: decimal("advance_deduction", { precision: 15, scale: 2 }).default("0"),
  netPayment: decimal("net_payment", { precision: 15, scale: 2 }),
  receivedAmount: decimal("received_amount", { precision: 15, scale: 2 }).default("0"),
  status: text("status").notNull().default("Bekliyor"),
  dueDate: date("due_date"),
  notes: text("notes"),
  // Onaylandığında oluşturulan işlem ID'si
  linkedTransactionId: varchar("linked_transaction_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertProgressPaymentSchema = createInsertSchema(progressPayments).omit({
  id: true,
  createdAt: true,
});

export type InsertProgressPayment = z.infer<typeof insertProgressPaymentSchema>;
export type ProgressPayment = typeof progressPayments.$inferSelect;

// Birim Fiyatlı Hakediş İş Kalemleri tablosu
export const progressPaymentLineItems = pgTable("progress_payment_line_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  progressPaymentId: varchar("progress_payment_id").notNull(),
  contractLineItemId: varchar("contract_line_item_id"), // Sözleşme iş kalemine referans
  sequenceNo: integer("sequence_no").notNull(),
  itemName: text("item_name").notNull(),
  unit: text("unit").notNull(),
  contractQuantity: decimal("contract_quantity", { precision: 15, scale: 3 }).notNull(), // Sözleşme miktarı
  previousQuantity: decimal("previous_quantity", { precision: 15, scale: 3 }).default("0"), // Önceki hakedişlerdeki toplam miktar
  currentQuantity: decimal("current_quantity", { precision: 15, scale: 3 }).notNull(), // Bu hakedişte yapılan miktar
  cumulativeQuantity: decimal("cumulative_quantity", { precision: 15, scale: 3 }).notNull(), // Kümülatif toplam
  unitPrice: decimal("unit_price", { precision: 15, scale: 2 }).notNull(),
  currentTotal: decimal("current_total", { precision: 15, scale: 2 }).notNull(), // Bu hakedişin tutarı
  cumulativeTotal: decimal("cumulative_total", { precision: 15, scale: 2 }).notNull(), // Kümülatif tutar
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertProgressPaymentLineItemSchema = createInsertSchema(progressPaymentLineItems).omit({
  id: true,
  createdAt: true,
});

export type InsertProgressPaymentLineItem = z.infer<typeof insertProgressPaymentLineItemSchema>;
export type ProgressPaymentLineItem = typeof progressPaymentLineItems.$inferSelect;

// Sözleşme durumları
export const contractStatusEnum = ["Taslak", "Aktif", "Tamamlandı", "İptal"] as const;

// Sözleşmeler tablosu
// Sözleşme tarafı türleri
export const contractPartyTypeEnum = ["Müşteri", "Taşeron/Tedarikçi"] as const;

export const contracts = pgTable("contracts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull(),
  partyType: text("party_type").notNull().default("Müşteri"), // Müşteri veya Taşeron/Tedarikçi
  relatedPartyId: varchar("related_party_id"), // Müşteri veya Taşeron ID'si
  contractNumber: text("contract_number"), // Sözleşme numarası
  title: text("title").notNull(),
  contractType: text("contract_type"), // Anahtar Teslim, Maliyet + Kar, Birim Fiyatlı
  totalAmount: decimal("total_amount", { precision: 15, scale: 2 }).notNull(),
  startDate: date("start_date"),
  endDate: date("end_date"),
  signDate: date("sign_date"), // İmza tarihi
  status: text("status").notNull().default("Taslak"),
  advancePaymentRate: decimal("advance_payment_rate", { precision: 5, scale: 2 }).default("0"),
  advanceDeductionRate: decimal("advance_deduction_rate", { precision: 5, scale: 2 }).default("0"), // Avans kesinti oranı
  retentionRate: decimal("retention_rate", { precision: 5, scale: 2 }).default("0"), // Teminat kesinti oranı
  profitMargin: decimal("profit_margin", { precision: 5, scale: 2 }).default("0"), // Maliyet + Kar için kar oranı (%)
  paymentMethod: text("payment_method"), // Ödeme yöntemi (Nakit, Havale/EFT, Çek, Kredi Kartı)
  description: text("description"),
  terms: text("terms"), // Sözleşme maddeleri
  notes: text("notes"),
  // Birim Fiyatlı sözleşme için ek alanlar
  isInvoiced: text("is_invoiced").default("false"), // İş Faturalı mı?
  vatRate: integer("vat_rate").default(20), // KDV oranı (%)
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).default("0"), // Alt toplam (KDV hariç)
  vatAmount: decimal("vat_amount", { precision: 15, scale: 2 }).default("0"), // KDV tutarı
  createdAt: timestamp("created_at").defaultNow(),
});

// Sözleşme iş kalemleri (Birim Fiyatlı sözleşmeler için)
export const contractLineItems = pgTable("contract_line_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  contractId: varchar("contract_id").notNull(),
  sequenceNo: integer("sequence_no").notNull(), // Sıra No
  itemName: text("item_name").notNull(), // İş Kalemi
  unit: text("unit").notNull(), // Birim (m2, m3, adet, kg, vb.)
  quantity: decimal("quantity", { precision: 15, scale: 3 }).notNull(), // Miktar
  unitPrice: decimal("unit_price", { precision: 15, scale: 2 }).notNull(), // Birim Fiyat
  total: decimal("total", { precision: 15, scale: 2 }).notNull(), // Tutar (miktar * birim fiyat)
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertContractLineItemSchema = createInsertSchema(contractLineItems).omit({
  id: true,
  createdAt: true,
});

export type InsertContractLineItem = z.infer<typeof insertContractLineItemSchema>;
export type ContractLineItem = typeof contractLineItems.$inferSelect;

const baseInsertContractSchema = createInsertSchema(contracts).omit({
  id: true,
  createdAt: true,
});

export const insertContractSchema = baseInsertContractSchema.extend({
  partyType: z.string().optional().nullable().default("Müşteri"),
  relatedPartyId: z.string().optional().nullable(),
  isInvoiced: z.string().optional().nullable().default("false"),
  vatRate: z.number().optional().nullable().default(20),
  subtotal: z.string().optional().nullable().default("0"),
  vatAmount: z.string().optional().nullable().default("0"),
  profitMargin: z.string().optional().nullable().default("0"),
  contractNumber: z.string().optional().nullable(),
  contractType: z.string().optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  signDate: z.string().optional().nullable(),
  paymentMethod: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  terms: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export type InsertContract = z.infer<typeof insertContractSchema>;
export type Contract = typeof contracts.$inferSelect;

// Ödeme planı durumları
export const paymentPlanStatusEnum = ["Bekliyor", "Ödendi", "Gecikmiş", "İptal"] as const;

// Ödeme planı tablosu
export const paymentPlans = pgTable("payment_plans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull(),
  contractId: varchar("contract_id"), // Opsiyonel sözleşme bağlantısı
  title: text("title").notNull(),
  type: text("type").notNull(), // Gelir veya Gider
  plannedAmount: decimal("planned_amount", { precision: 15, scale: 2 }).notNull(),
  actualAmount: decimal("actual_amount", { precision: 15, scale: 2 }).default("0"),
  plannedDate: date("planned_date").notNull(),
  actualDate: date("actual_date"),
  status: text("status").notNull().default("Bekliyor"),
  description: text("description"),
  transactionId: varchar("transaction_id"), // Gerçekleşen ödeme ile bağlantı
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPaymentPlanSchema = createInsertSchema(paymentPlans).omit({
  id: true,
  createdAt: true,
});

export type InsertPaymentPlan = z.infer<typeof insertPaymentPlanSchema>;
export type PaymentPlan = typeof paymentPlans.$inferSelect;

// Döküman kategorileri
export const documentCategoryEnum = [
  "Sözleşme",
  "Proje",
  "Hakediş",
  "Fatura",
  "Teknik Çizim",
  "Fotoğraf",
  "Rapor",
  "Diğer"
] as const;

// Dökümanlar tablosu
export const documents = pgTable("documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull(),
  name: text("name").notNull(),
  category: text("category").notNull().default("Diğer"),
  fileUrl: text("file_url").notNull(),
  fileType: text("file_type"), // pdf, jpg, png, doc, etc.
  fileSize: integer("file_size"), // Bytes
  description: text("description"),
  uploadedBy: varchar("uploaded_by"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertDocumentSchema = createInsertSchema(documents).omit({
  id: true,
  createdAt: true,
});

export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type Document = typeof documents.$inferSelect;

// Abonelik talep durumları
export const subscriptionRequestStatusEnum = ["Bekliyor", "Onaylandı", "Reddedildi", "İptal"] as const;

// Abonelik planları
export const subscriptionPlanEnum = ["starter", "pro", "enterprise"] as const;

// Abonelik periyotları
export const subscriptionPeriodEnum = ["monthly", "yearly"] as const;

// Abonelik talepleri tablosu
export const subscriptionRequests = pgTable("subscription_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  plan: text("plan").notNull(), // starter, pro, enterprise
  period: text("period").notNull(), // monthly, yearly
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  status: text("status").notNull().default("Bekliyor"),
  notes: text("notes"), // Kullanıcı notu (havale açıklaması vb.)
  adminNotes: text("admin_notes"), // Admin notu
  processedBy: varchar("processed_by"), // Onaylayan admin
  processedAt: timestamp("processed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSubscriptionRequestSchema = createInsertSchema(subscriptionRequests).omit({
  id: true,
  processedBy: true,
  processedAt: true,
  createdAt: true,
});

export type InsertSubscriptionRequest = z.infer<typeof insertSubscriptionRequestSchema>;
export type SubscriptionRequest = typeof subscriptionRequests.$inferSelect;

// Enterprise talep durumları
export const enterpriseRequestStatusEnum = ["Bekliyor", "İletişime Geçildi", "Tamamlandı", "İptal"] as const;

// Enterprise talepleri tablosu
export const enterpriseRequests = pgTable("enterprise_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  status: text("status").notNull().default("Bekliyor"),
  adminNotes: text("admin_notes"),
  processedBy: varchar("processed_by"),
  processedAt: timestamp("processed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertEnterpriseRequestSchema = createInsertSchema(enterpriseRequests).omit({
  id: true,
  processedBy: true,
  processedAt: true,
  createdAt: true,
});

export type InsertEnterpriseRequest = z.infer<typeof insertEnterpriseRequestSchema>;
export type EnterpriseRequest = typeof enterpriseRequests.$inferSelect;

// Organizasyon (Firma) tablosu
export const organizations = pgTable("organizations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 255 }).notNull(),
  ownerId: varchar("owner_id").notNull(),
  plan: text("plan").notNull().default("starter"), // starter, pro, enterprise
  maxUsers: integer("max_users").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertOrganizationSchema = createInsertSchema(organizations).omit({
  id: true,
  createdAt: true,
});

export type InsertOrganization = z.infer<typeof insertOrganizationSchema>;
export type Organization = typeof organizations.$inferSelect;

// Organizasyon rolleri
export const organizationRoleEnum = ["owner", "project_manager", "site_supervisor", "accountant", "field_staff"] as const;

// Organizasyon üyeleri tablosu
export const organizationMembers = pgTable("organization_members", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(),
  userId: varchar("user_id").notNull(),
  role: text("role").notNull().default("field_staff"), // owner, project_manager, site_supervisor, accountant, field_staff
  // null = tüm projelere yazabilir (sahip/admin davranışı); dizi = yalnızca belirtilen projelere yazabilir
  allowedProjectIds: jsonb("allowed_project_ids").$type<string[] | null>().default(null),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertOrganizationMemberSchema = createInsertSchema(organizationMembers).omit({
  id: true,
  createdAt: true,
}).extend({
  allowedProjectIds: z.array(z.string()).nullable().optional(),
});

export type InsertOrganizationMember = z.infer<typeof insertOrganizationMemberSchema>;
export type OrganizationMember = typeof organizationMembers.$inferSelect;

// Davet durumları
export const invitationStatusEnum = ["pending", "accepted", "expired", "cancelled"] as const;

// Davet tablosu
export const invitations = pgTable("invitations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  role: text("role").notNull().default("field_staff"),
  token: varchar("token", { length: 64 }).notNull(),
  status: text("status").notNull().default("pending"),
  invitedBy: varchar("invited_by").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  acceptedAt: timestamp("accepted_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertInvitationSchema = createInsertSchema(invitations).omit({
  id: true,
  createdAt: true,
});

export type InsertInvitation = z.infer<typeof insertInvitationSchema>;
export type Invitation = typeof invitations.$inferSelect;

// Rol izinleri - Modül bazlı erişim matrisi
export const modulePermissions = {
  projects: { view: true, create: true, edit: true, delete: true },
  transactions: { view: true, create: true, edit: true, delete: true },
  invoices: { view: true, create: true, edit: true, delete: true },
  customers: { view: true, create: true, edit: true, delete: true },
  subcontractors: { view: true, create: true, edit: true, delete: true },
  contracts: { view: true, create: true, edit: true, delete: true },
  progressPayments: { view: true, create: true, edit: true, delete: true },
  budgetItems: { view: true, create: true, edit: true, delete: true },
  siteDiary: { view: true, create: true, edit: true, delete: true },
  timesheets: { view: true, create: true, edit: true, delete: true },
  tasks: { view: true, create: true, edit: true, delete: true },
  documents: { view: true, create: true, edit: true, delete: true },
  paymentPlans: { view: true, create: true, edit: true, delete: true },
  reports: { view: true, create: false, edit: false, delete: false },
} as const;

export type ModulePermission = { view: boolean; create: boolean; edit: boolean; delete: boolean };
export type ModuleName = keyof typeof modulePermissions;

// Önceden tanımlı rol izinleri
export const defaultRolePermissions: Record<string, Record<ModuleName, ModulePermission>> = {
  owner: {
    projects: { view: true, create: true, edit: true, delete: true },
    transactions: { view: true, create: true, edit: true, delete: true },
    invoices: { view: true, create: true, edit: true, delete: true },
    customers: { view: true, create: true, edit: true, delete: true },
    subcontractors: { view: true, create: true, edit: true, delete: true },
    contracts: { view: true, create: true, edit: true, delete: true },
    progressPayments: { view: true, create: true, edit: true, delete: true },
    budgetItems: { view: true, create: true, edit: true, delete: true },
    siteDiary: { view: true, create: true, edit: true, delete: true },
    timesheets: { view: true, create: true, edit: true, delete: true },
    tasks: { view: true, create: true, edit: true, delete: true },
    documents: { view: true, create: true, edit: true, delete: true },
    paymentPlans: { view: true, create: true, edit: true, delete: true },
    reports: { view: true, create: false, edit: false, delete: false },
  },
  project_manager: {
    projects: { view: true, create: true, edit: true, delete: false },
    transactions: { view: true, create: true, edit: true, delete: false },
    invoices: { view: true, create: true, edit: true, delete: false },
    customers: { view: true, create: true, edit: true, delete: false },
    subcontractors: { view: true, create: true, edit: true, delete: false },
    contracts: { view: true, create: true, edit: true, delete: false },
    progressPayments: { view: true, create: true, edit: true, delete: false },
    budgetItems: { view: true, create: true, edit: true, delete: false },
    siteDiary: { view: true, create: true, edit: true, delete: false },
    timesheets: { view: true, create: true, edit: true, delete: false },
    tasks: { view: true, create: true, edit: true, delete: true },
    documents: { view: true, create: true, edit: true, delete: false },
    paymentPlans: { view: true, create: true, edit: true, delete: false },
    reports: { view: true, create: false, edit: false, delete: false },
  },
  site_supervisor: {
    projects: { view: true, create: false, edit: false, delete: false },
    transactions: { view: false, create: false, edit: false, delete: false },
    invoices: { view: false, create: false, edit: false, delete: false },
    customers: { view: true, create: false, edit: false, delete: false },
    subcontractors: { view: true, create: false, edit: false, delete: false },
    contracts: { view: false, create: false, edit: false, delete: false },
    progressPayments: { view: true, create: false, edit: false, delete: false },
    budgetItems: { view: true, create: false, edit: false, delete: false },
    siteDiary: { view: true, create: true, edit: true, delete: true },
    timesheets: { view: true, create: true, edit: true, delete: true },
    tasks: { view: true, create: true, edit: true, delete: false },
    documents: { view: true, create: true, edit: false, delete: false },
    paymentPlans: { view: false, create: false, edit: false, delete: false },
    reports: { view: false, create: false, edit: false, delete: false },
  },
  accountant: {
    projects: { view: true, create: false, edit: false, delete: false },
    transactions: { view: true, create: true, edit: true, delete: true },
    invoices: { view: true, create: true, edit: true, delete: true },
    customers: { view: true, create: true, edit: true, delete: false },
    subcontractors: { view: true, create: true, edit: true, delete: false },
    contracts: { view: true, create: false, edit: false, delete: false },
    progressPayments: { view: true, create: true, edit: true, delete: false },
    budgetItems: { view: true, create: true, edit: true, delete: false },
    siteDiary: { view: false, create: false, edit: false, delete: false },
    timesheets: { view: true, create: false, edit: false, delete: false },
    tasks: { view: false, create: false, edit: false, delete: false },
    documents: { view: true, create: true, edit: false, delete: false },
    paymentPlans: { view: true, create: true, edit: true, delete: false },
    reports: { view: true, create: false, edit: false, delete: false },
  },
  field_staff: {
    projects: { view: true, create: false, edit: false, delete: false },
    transactions: { view: false, create: false, edit: false, delete: false },
    invoices: { view: false, create: false, edit: false, delete: false },
    customers: { view: false, create: false, edit: false, delete: false },
    subcontractors: { view: false, create: false, edit: false, delete: false },
    contracts: { view: false, create: false, edit: false, delete: false },
    progressPayments: { view: false, create: false, edit: false, delete: false },
    budgetItems: { view: false, create: false, edit: false, delete: false },
    siteDiary: { view: true, create: true, edit: false, delete: false },
    timesheets: { view: true, create: true, edit: false, delete: false },
    tasks: { view: true, create: false, edit: false, delete: false },
    documents: { view: true, create: false, edit: false, delete: false },
    paymentPlans: { view: false, create: false, edit: false, delete: false },
    reports: { view: false, create: false, edit: false, delete: false },
  },
};

export const customTypes = pgTable("custom_types", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  category: text("category").notNull(),
  value: text("value").notNull(),
  organizationId: varchar("organization_id"), // Verinin ait olduğu organizasyon (izolasyon için)
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCustomTypeSchema = createInsertSchema(customTypes).omit({
  id: true,
  createdAt: true,
  organizationId: true,
});

export type InsertCustomType = z.infer<typeof insertCustomTypeSchema>;
export type CustomType = typeof customTypes.$inferSelect;

// Rol Türkçe isimleri
export const roleDisplayNames: Record<string, string> = {
  owner: "Firma Yöneticisi",
  project_manager: "Proje Müdürü",
  site_supervisor: "Şantiye Şefi",
  accountant: "Muhasebeci",
  field_staff: "Saha Personeli",
};
