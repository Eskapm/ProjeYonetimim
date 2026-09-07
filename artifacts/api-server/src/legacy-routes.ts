import type { Express, Request, Response, NextFunction } from "express";
import express from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth } from "./auth";
import { db, progressPayments, progressPaymentLineItems, insertProjectSchema, insertCustomerSchema, insertCustomerBaseSchema, insertSubcontractorSchema, insertTransactionSchema, insertSiteDiarySchema, insertTimesheetSchema, insertInvoiceSchema, insertProgressPaymentSchema, insertProgressPaymentLineItemSchema, insertTaskSchema, insertBudgetItemSchema, insertContractSchema, insertContractLineItemSchema, insertPaymentPlanSchema, insertDocumentSchema, insertOrganizationSchema, insertOrganizationMemberSchema, insertInvitationSchema, defaultRolePermissions, insertCustomTypeSchema } from "@workspace/db";
import { ZodError } from "zod";
import { eq } from "drizzle-orm";
import { sendInvitationEmail } from "./email";
import { nanoid } from "nanoid";
import { DEMO_LIMITS, getDemoLimitMessage, type DemoLimitKey } from "./shared/demoLimits";
import multer from "multer";
import path from "path";
import fs from "fs";
import { createHmac, timingSafeEqual } from "crypto";

const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const fileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, uniqueSuffix + ext);
  },
});

const upload = multer({
  storage: fileStorage,
  limits: { fileSize: 50 * 1024 * 1024 },
});

function signUploadReference(filename: string, organizationId: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is required for uploaded files");
  return createHmac("sha256", secret)
    .update(`${organizationId}:${filename}`)
    .digest("hex");
}

function parseUploadReference(fileUrl: string): {
  filename: string;
  organizationId: string;
  valid: boolean;
} | null {
  try {
    const parsed = new URL(fileUrl, "http://local");
    if (!parsed.pathname.startsWith("/uploads/")) return null;
    const filename = path.basename(parsed.pathname);
    const organizationId = parsed.searchParams.get("owner") ?? "";
    const signature = parsed.searchParams.get("sig") ?? "";
    if (!filename || !organizationId || !signature) return null;
    const expected = signUploadReference(filename, organizationId);
    const actualBuffer = Buffer.from(signature, "hex");
    const expectedBuffer = Buffer.from(expected, "hex");
    return {
      filename,
      organizationId,
      valid:
        actualBuffer.length === expectedBuffer.length &&
        timingSafeEqual(actualBuffer, expectedBuffer),
    };
  } catch {
    return null;
  }
}

function isAuthorizedUploadReference(fileUrl: string, organizationId?: string | null): boolean {
  const reference = parseUploadReference(fileUrl);
  if (!reference?.valid) return false;
  return !organizationId || reference.organizationId === organizationId;
}

function isLegacyUploadReference(fileUrl: string): boolean {
  try {
    const parsed = new URL(fileUrl, "http://local");
    return parsed.pathname.startsWith("/uploads/") && !parsed.searchParams.has("sig");
  } catch {
    return false;
  }
}

function isExternalDocumentUrl(fileUrl: string): boolean {
  try {
    const parsed = new URL(fileUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function isAuthorizedDocumentFileReference(fileUrl: string, organizationId?: string | null): boolean {
  return isExternalDocumentUrl(fileUrl) || isAuthorizedUploadReference(fileUrl, organizationId);
}

function createUploadReference(filename: string, organizationId: string): string {
  const signature = signUploadReference(filename, organizationId);
  return `/uploads/${filename}?owner=${encodeURIComponent(organizationId)}&sig=${signature}`;
}

// Authentication middleware - Giriş yapmayan kullanıcıları engeller
function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    return res.status(401).send("Giriş yapmanız gerekiyor");
  }
  next();
}

// Admin middleware - Sadece admin kullanıcıları
function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    return res.status(401).send("Giriş yapmanız gerekiyor");
  }
  const user = req.user as any;
  if (user.role !== "admin") {
    return res.status(403).send("Bu işlem için yetkiniz yok");
  }
  next();
}

// Subscriber veya Admin middleware - tüm kullanıcılar için okuma izni, demo dahil
function requireSubscriber(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    return res.status(401).send("Giriş yapmanız gerekiyor");
  }
  // Demo kullanıcılar dahil tüm giriş yapmış kullanıcılar okuyabilir
  next();
}

// Modül erişim kontrolü middleware factory
type ModuleName = "projects" | "transactions" | "invoices" | "customers" | "subcontractors" | "contracts" | "progressPayments" | "budgetItems" | "siteDiary" | "timesheets" | "tasks" | "documents" | "paymentPlans" | "reports";
type PermissionAction = "view" | "create" | "edit" | "delete";

function requireModulePermission(moduleName: ModuleName, action: PermissionAction) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.isAuthenticated()) {
      return res.status(401).send("Giriş yapmanız gerekiyor");
    }
    
    const user = req.user as any;
    
    // Admin her şeyi yapabilir
    if (user.role === "admin") {
      return next();
    }
    
    // Organizasyona üye olmayan subscriber/demo kullanıcılar tüm izinlere sahip
    const membership = await storage.getOrganizationMemberByUser(user.id);
    if (!membership) {
      // Demo kullanıcı kontrolü - sadece yazma işlemlerinde
      if (user.role === "demo" && action !== "view") {
        return res.status(403).json({ 
          message: "Demo hesapla bu işlemi yapamazsınız. Tam erişim için abonelik satın alın.",
          upgradeRequired: true
        });
      }
      return next();
    }
    
    // Organizasyon üyesi için izin kontrolü
    const rolePermissions = defaultRolePermissions[membership.role as keyof typeof defaultRolePermissions];
    if (!rolePermissions) {
      return res.status(403).send("Geçersiz rol");
    }
    
    const modulePermission = rolePermissions[moduleName];
    if (!modulePermission || !modulePermission[action]) {
      return res.status(403).send(`Bu modül için ${action === "view" ? "görüntüleme" : action === "create" ? "oluşturma" : action === "edit" ? "düzenleme" : "silme"} yetkiniz yok`);
    }
    
    next();
  };
}

// Yazma işlemleri için middleware - demo kullanıcıları tamamen engeller
function requireWriteAccess(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    return res.status(401).send("Giriş yapmanız gerekiyor");
  }
  const user = req.user as any;
  if (user.role === "demo") {
    return res.status(403).json({ 
      message: "Demo hesapla bu işlemi yapamazsınız. Tam erişim için abonelik satın alın.",
      upgradeRequired: true
    });
  }
  next();
}

// Demo kullanıcılar için sınırlı yazma erişimi
async function requireDemoLimitedWrite(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    return res.status(401).send("Giriş yapmanız gerekiyor");
  }
  const user = req.user as any;
  // Admin ve subscriber'lar için sınırsız erişim
  if (user.role === "admin" || user.role === "subscriber") {
    return next();
  }
  // Demo kullanıcılar için izin ver (limit kontrolü route içinde yapılacak)
  next();
}

// Her istekte kullanıcının organizasyonunu çözer ve req.organizationId'ye yazar.
// Demo kullanıcılar için organizationId null kalır (onlar zaten createdBy ile izole ediliyor).
// Admin kendi organizasyonu olsa da veri erişiminde kısıtlanmadığı için (bkz. requireModulePermission)
// bu alan admin akışlarında route bazında opsiyonel olarak kullanılır.
async function attachOrganizationScope(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    return res.status(401).send("Giriş yapmanız gerekiyor");
  }
  const user = req.user as any;
  try {
    if (user.role === "admin") {
      const supportMode = (req.session as any).supportMode;
      if (supportMode?.active) {
        // Destek modu açık: kısıtsız erişim + her istek loglanır
        console.log(
          `[DESTEK MODU] kullanıcı=${user.username} yöntem=${req.method} yol=${req.path} ` +
          `zaman=${new Date().toISOString()} ip=${req.ip}`
        );
        (req as any).organizationId = null;
      } else {
        // Varsayılan: admin kendi organizasyonunun verisini görür
        (req as any).organizationId = await storage.getOrCreateOrganizationIdForUser(user);
      }
    } else {
      (req as any).organizationId = await storage.getOrCreateOrganizationIdForUser(user);
    }
    next();
  } catch (err) {
    console.error("Organizasyon çözümleme hatası:", err);
    res.status(500).json({ message: "Organizasyon bilgisi alınamadı." });
  }
}

// Demo limit kontrolü yardımcı fonksiyonu
async function checkDemoLimit(user: any, limitKey: DemoLimitKey, currentCount: number): Promise<{ allowed: boolean; error?: any }> {
  if (user.role === "admin" || user.role === "subscriber") {
    return { allowed: true };
  }
  
  const limit = DEMO_LIMITS[limitKey];
  if (currentCount >= limit) {
    return {
      allowed: false,
      error: {
        message: getDemoLimitMessage(limitKey),
        upgradeRequired: true,
        limitType: limitKey,
        currentCount,
        limit
      }
    };
  }
  return { allowed: true };
}

// Helper: Bir kullanıcının belirli bir organizasyonda yazma izni olan proje ID'lerini döner.
// - System admin (role="admin") için null döner (kısıtsız erişim).
// - Organizasyon sahibi (üyelik kaydı olmayan subscriber) veya "owner" rolündeki üyeler için tüm org projeleri döner.
// - "allowedProjectIds" ayarlanmış diğer üyeler için yalnızca izin verilen projeler döner (org kapsamıyla kesişim).
// - "allowedProjectIds" ayarlanmamış üyeler için tüm org projeleri döner (geriye dönük uyumluluk).
async function getWritableProjectIds(user: any, organizationId: string | null): Promise<string[] | null> {
  if (user.role === "admin" || !organizationId) return null;

  const orgProjectIds = await storage.getProjectIdsForOrganization(organizationId);

  const membership = await storage.getOrganizationMemberByUser(user.id);
  // Org sahibi (üyelik kaydı yok) veya owner rolü: tüm org projeleri
  if (!membership || membership.role === "owner") return orgProjectIds;

  // Diğer üyeler: allowedProjectIds ayarlanmışsa kesiştir
  const allowed = membership.allowedProjectIds as string[] | null;
  if (allowed && allowed.length > 0) {
    return orgProjectIds.filter(id => allowed.includes(id));
  }

  // allowedProjectIds ayarlanmamış: tüm org projeleri (geriye dönük uyumluluk)
  return orgProjectIds;
}

// Helper: Hakediş ödemelerini güncelle (linkedProgressPaymentId'ye bağlı gelirlerden)
async function updateProgressPaymentFromLinkedTransactions(progressPaymentId: string) {
  try {
    const progressPayment = await storage.getProgressPayment(progressPaymentId);
    if (!progressPayment) return;
    
    // Bu hakedişe bağlı tüm gelir işlemlerini bul
    const allTransactions = await storage.getTransactions();
    const linkedIncomes = allTransactions.filter(
      t => t.linkedProgressPaymentId === progressPaymentId && t.type === "Gelir"
    );
    
    // Toplam tahsil edilen tutarı hesapla
    const totalReceived = linkedIncomes.reduce(
      (sum, t) => sum + parseFloat(t.amount as string || "0"), 
      0
    );
    
    // Net ödeme tutarını al (hakediş toplam tutarı)
    const netPayment = parseFloat(progressPayment.netPayment as string || "0");
    
    // Durumu belirle
    let newStatus: "Bekliyor" | "Kısmi Ödendi" | "Ödendi";
    if (totalReceived <= 0) {
      newStatus = "Bekliyor";
    } else if (totalReceived >= netPayment) {
      newStatus = "Ödendi";
    } else {
      newStatus = "Kısmi Ödendi";
    }
    
    // Hakediş güncelle
    await storage.updateProgressPayment(progressPaymentId, {
      receivedAmount: totalReceived.toFixed(2),
      status: newStatus
    });
    
    console.log(`Hakediş ${progressPaymentId} güncellendi: Tahsil=${totalReceived.toFixed(2)}, Durum=${newStatus}`);
  } catch (error) {
    console.error("Hakediş ödeme güncellemesi hatası:", error);
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication routes: /api/register, /api/login, /api/logout, /api/user
  setupAuth(app);

  // ─── Destek Modu (Support Mode) ───────────────────────────────────────────
  // Admin varsayılan olarak kendi org'una kısıtlıdır.
  // Destek modunu açarak tüm organizasyonların verilerine erişebilir; her istek loglanır.

  app.get("/api/admin/support-mode", requireAdmin, (req, res) => {
    const sm = (req.session as any).supportMode;
    res.json({
      active: sm?.active ?? false,
      activatedAt: sm?.activatedAt ?? null,
    });
  });

  app.post("/api/admin/support-mode", requireAdmin, (req, res) => {
    const { active } = req.body as { active: boolean };
    const user = req.user as any;
    const ts = new Date().toISOString();

    if (active) {
      (req.session as any).supportMode = { active: true, activatedAt: ts };
      console.log(`[DESTEK MODU AÇILDI] kullanıcı=${user.username} zaman=${ts} ip=${req.ip}`);
    } else {
      (req.session as any).supportMode = { active: false };
      console.log(`[DESTEK MODU KAPATILDI] kullanıcı=${user.username} zaman=${ts} ip=${req.ip}`);
    }

    req.session.save(() => res.json({ active: active ?? false }));
  });
  // ──────────────────────────────────────────────────────────────────────────

  // File upload endpoint
  app.post("/api/upload", requireSubscriber, requireWriteAccess, attachOrganizationScope, upload.single("file"), (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "Dosya yüklenmedi" });
      }
      const organizationId = (req as any).organizationId as string | null;
      if (!organizationId) {
        fs.unlinkSync(req.file.path);
        return res.status(403).json({ error: "Dosya yüklemek için organizasyon kapsamı gerekli" });
      }
      const fileUrl = createUploadReference(req.file.filename, organizationId);
      res.json({
        fileUrl,
        fileName: req.file.originalname,
        fileType: req.file.mimetype,
        fileSize: req.file.size,
      });
    } catch (error) {
      res.status(500).json({ error: "Dosya yüklenirken hata oluştu" });
    }
  });

  // Project routes - Sadece aboneler ve adminler erişebilir
  app.get("/api/projects", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;

      // Demo kullanıcılar sadece kendi projelerini görebilir
      if (user.role === "demo") {
        const projects = await storage.getProjectsByUserId(user.id);
        return res.json(projects);
      }

      const projects = await storage.getProjects((req as any).organizationId);
      res.json(projects);
    } catch (error) {
      res.status(500).send("Projeler yüklenirken hata oluştu");
    }
  });

  app.get("/api/projects/:id", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const project = await storage.getProject(req.params.id as string, (req as any).organizationId);
      if (!project) {
        return res.status(404).send("Proje bulunamadı");
      }

      // Demo kullanıcılar sadece kendi projelerine erişebilir
      if (user.role === "demo" && project.createdBy !== user.id) {
        return res.status(403).json({
          message: "Demo hesapla bu projeye erişemezsiniz.",
          upgradeRequired: true
        });
      }

      res.json(project);
    } catch (error) {
      res.status(500).send("Proje yüklenirken hata oluştu");
    }
  });

  app.post("/api/projects", requireSubscriber, requireDemoLimitedWrite, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;

      // Demo kullanıcılar için proje limiti kontrolü
      if (user.role === "demo") {
        const existingProjects = await storage.getProjectsByUserId(user.id);
        const limitCheck = await checkDemoLimit(user, "projects", existingProjects.length);
        if (!limitCheck.allowed) {
          return res.status(403).json(limitCheck.error);
        }
      }

      const validatedData = insertProjectSchema.parse(req.body);
      // Projeye kullanıcı ID'si ve organizasyon ekle
      const projectData = { ...validatedData, createdBy: user.id, organizationId: (req as any).organizationId };
      const project = await storage.createProject(projectData);
      res.status(201).json(project);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz proje verisi");
      }
      res.status(500).send("Proje oluşturulurken hata oluştu");
    }
  });

  app.patch("/api/projects/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const validatedData = insertProjectSchema.partial().parse(req.body);
      const project = await storage.updateProject(req.params.id as string, validatedData, (req as any).organizationId);
      if (!project) {
        return res.status(404).send("Proje bulunamadı");
      }
      res.json(project);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz proje verisi");
      }
      res.status(500).send("Proje güncellenirken hata oluştu");
    }
  });

  app.delete("/api/projects/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const success = await storage.deleteProject(req.params.id as string, (req as any).organizationId);
      if (!success) {
        return res.status(404).send("Proje bulunamadı");
      }
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("Proje silinirken hata oluştu");
    }
  });

  // Customer routes
  app.get("/api/customers", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const customers = await storage.getCustomers((req as any).organizationId);
      res.json(customers);
    } catch (error) {
      res.status(500).send("Müşteriler yüklenirken hata oluştu");
    }
  });

  app.get("/api/customers/:id", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const customer = await storage.getCustomer(req.params.id as string, (req as any).organizationId);
      if (!customer) {
        return res.status(404).send("Müşteri bulunamadı");
      }
      res.json(customer);
    } catch (error) {
      res.status(500).send("Müşteri yüklenirken hata oluştu");
    }
  });

  app.post("/api/customers", requireSubscriber, requireDemoLimitedWrite, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;

      // Demo kullanıcılar için müşteri limiti kontrolü
      if (user.role === "demo") {
        const existingCustomers = await storage.getCustomers(organizationId);
        const limitCheck = await checkDemoLimit(user, "customers", existingCustomers.length);
        if (!limitCheck.allowed) {
          return res.status(403).json(limitCheck.error);
        }
      }

      const validatedData = insertCustomerSchema.parse(req.body);
      const customer = await storage.createCustomer({ ...validatedData, organizationId });
      res.status(201).json(customer);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz müşteri verisi");
      }
      res.status(500).send("Müşteri oluşturulurken hata oluştu");
    }
  });

  app.patch("/api/customers/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const validatedData = insertCustomerBaseSchema.partial().parse(req.body);
      const customer = await storage.updateCustomer(req.params.id as string, validatedData, (req as any).organizationId);
      if (!customer) {
        return res.status(404).send("Müşteri bulunamadı");
      }
      res.json(customer);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz müşteri verisi");
      }
      res.status(500).send("Müşteri güncellenirken hata oluştu");
    }
  });

  app.delete("/api/customers/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const success = await storage.deleteCustomer(req.params.id as string, (req as any).organizationId);
      if (!success) {
        return res.status(404).send("Müşteri bulunamadı");
      }
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("Müşteri silinirken hata oluştu");
    }
  });

  // Subcontractor routes
  app.get("/api/subcontractors", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const subcontractors = await storage.getSubcontractors((req as any).organizationId);
      res.json(subcontractors);
    } catch (error) {
      res.status(500).send("Taşeronlar yüklenirken hata oluştu");
    }
  });

  app.get("/api/subcontractors/:id", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const subcontractor = await storage.getSubcontractor(req.params.id as string, (req as any).organizationId);
      if (!subcontractor) {
        return res.status(404).send("Taşeron bulunamadı");
      }
      res.json(subcontractor);
    } catch (error) {
      res.status(500).send("Taşeron yüklenirken hata oluştu");
    }
  });

  app.post("/api/subcontractors", requireSubscriber, requireDemoLimitedWrite, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;

      // Demo kullanıcılar için taşeron limiti kontrolü
      if (user.role === "demo") {
        const existingSubcontractors = await storage.getSubcontractors(organizationId);
        const limitCheck = await checkDemoLimit(user, "subcontractors", existingSubcontractors.length);
        if (!limitCheck.allowed) {
          return res.status(403).json(limitCheck.error);
        }
      }

      const validatedData = insertSubcontractorSchema.parse(req.body);
      const subcontractor = await storage.createSubcontractor({ ...validatedData, organizationId });
      res.status(201).json(subcontractor);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz taşeron verisi");
      }
      res.status(500).send("Taşeron oluşturulurken hata oluştu");
    }
  });

  app.patch("/api/subcontractors/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const validatedData = insertSubcontractorSchema.partial().parse(req.body);
      const subcontractor = await storage.updateSubcontractor(req.params.id as string, validatedData, (req as any).organizationId);
      if (!subcontractor) {
        return res.status(404).send("Taşeron bulunamadı");
      }
      res.json(subcontractor);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz taşeron verisi");
      }
      res.status(500).send("Taşeron güncellenirken hata oluştu");
    }
  });

  app.delete("/api/subcontractors/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const success = await storage.deleteSubcontractor(req.params.id as string, (req as any).organizationId);
      if (!success) {
        return res.status(404).send("Taşeron bulunamadı");
      }
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("Taşeron silinirken hata oluştu");
    }
  });

  // Transaction routes
  app.get("/api/transactions", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const projectIdFilter = req.query.projectId as string | undefined;
      const organizationId = (req as any).organizationId;

      let transactions: Awaited<ReturnType<typeof storage.getTransactions>>;
      if (user.role === "demo") {
        // Demo kullanıcılar sadece kendi projelerine ait işlemleri görebilir
        const userProjects = await storage.getProjectsByUserId(user.id);
        const userProjectIds = userProjects.map(p => p.id);
        transactions = await storage.getTransactions(userProjectIds);
      } else if (organizationId) {
        // Subscriber: sadece kendi organizasyonuna ait projelerin işlemleri
        const orgProjectIds = await storage.getProjectIdsForOrganization(organizationId);
        transactions = await storage.getTransactions(orgProjectIds);
      } else {
        // Admin: kısıtlama yok
        transactions = await storage.getTransactions();
      }

      if (projectIdFilter) {
        transactions = transactions.filter(t => String(t.projectId) === String(projectIdFilter));
      }
      
      res.json(transactions);
    } catch (error) {
      res.status(500).send("İşlemler yüklenirken hata oluştu");
    }
  });

  app.post("/api/transactions", requireSubscriber, requireDemoLimitedWrite, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      const validatedData = insertTransactionSchema.parse(req.body);

      // Organizasyon üyesi için: işlemin bağlandığı proje kendi yazma kapsamında mı kontrolü
      if (organizationId && validatedData.projectId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        if (writableIds && !writableIds.includes(validatedData.projectId)) {
          return res.status(403).send("Bu projeye işlem ekleme yetkiniz yok.");
        }
      }
      
      // Demo kullanıcılar için kontroller
      if (user.role === "demo") {
        // Proje kontrolü
        if (!validatedData.projectId) {
          return res.status(403).json({
            message: "Demo hesapla proje seçmeden işlem ekleyemezsiniz.",
            upgradeRequired: true
          });
        }
        const project = await storage.getProject(validatedData.projectId);
        if (!project || project.createdBy !== user.id) {
          return res.status(403).json({
            message: "Demo hesapla sadece kendi projenize işlem ekleyebilirsiniz.",
            upgradeRequired: true
          });
        }
        
        // Toplam işlem limiti kontrolü
        const userTransactions = await storage.getTransactions([project.id]);
        const limitCheck = await checkDemoLimit(user, "transactions", userTransactions.length);
        if (!limitCheck.allowed) {
          return res.status(403).json(limitCheck.error);
        }
      }
      
      // Fatura numarası mükerrer kontrolü
      if (validatedData.invoiceNumber) {
        const existingTransaction = await storage.getTransactionByInvoiceNumber(validatedData.invoiceNumber);
        if (existingTransaction) {
          return res.status(409).send("Bu fatura numarası ile zaten bir işlem kaydı bulunmaktadır.");
        }
        const existingInvoice = await storage.getInvoiceByNumber(validatedData.invoiceNumber);
        if (existingInvoice) {
          return res.status(409).send("Bu fatura numarası ile zaten bir fatura kaydı bulunmaktadır.");
        }
      }
      
      const transaction = await storage.createTransaction(validatedData);
      
      // Fatura numarası varsa faturalara da otomatik ekle
      if (validatedData.invoiceNumber && validatedData.projectId) {
        try {
          const invoiceType = validatedData.type === "Gelir" ? "Satış" : "Alış";
          const amount = parseFloat(validatedData.amount as string);
          const taxRate = 20; // Varsayılan KDV oranı
          const subtotal = amount / (1 + taxRate / 100);
          const taxAmount = amount - subtotal;
          
          await storage.createInvoice({
            invoiceNumber: validatedData.invoiceNumber,
            type: invoiceType,
            projectId: validatedData.projectId,
            customerId: validatedData.customerId || null,
            subcontractorId: validatedData.subcontractorId || null,
            date: validatedData.date,
            subtotal: subtotal.toFixed(2),
            taxRate: taxRate.toString(),
            taxAmount: taxAmount.toFixed(2),
            total: amount.toFixed(2),
            status: "Ödendi",
            paidAmount: amount.toFixed(2),
            description: validatedData.description,
          });
        } catch (invoiceError) {
          // Fatura oluşturma hatası transaction'ı etkilemesin
          console.error("Fatura otomatik oluşturulamadı:", invoiceError);
        }
      }
      
      // Hakedişe bağlı gelir ise hakediş tahsilatını güncelle
      if (validatedData.linkedProgressPaymentId && validatedData.type === "Gelir") {
        await updateProgressPaymentFromLinkedTransactions(validatedData.linkedProgressPaymentId);
      }
      
      res.status(201).json(transaction);
    } catch (error: any) {
      console.error("Transaction create error:", error);
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz işlem verisi");
      }
      res.status(500).send("İşlem oluşturulurken hata oluştu: " + (error.message || "Bilinmeyen hata"));
    }
  });

  app.patch("/api/transactions/:id", requireSubscriber, requireDemoLimitedWrite, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      const validatedData = insertTransactionSchema.partial().parse(req.body);

      // Organizasyon üyesi için: sadece yazma kapsamındaki projelerin işlemlerine erişebilir
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }

      const currentTransaction = await storage.getTransaction(req.params.id as string, scopeProjectIds);
      
      if (!currentTransaction) {
        return res.status(404).send("İşlem bulunamadı");
      }

      // Kullanıcı işlemi başka bir organizasyonun projesine taşıyamaz
      if (scopeProjectIds && validatedData.projectId && !scopeProjectIds.includes(validatedData.projectId)) {
        return res.status(403).send("Bu projeye işlem atayamazsınız.");
      }
      
      // Demo kullanıcılar sadece kendi projelerine ait işlemleri düzenleyebilir
      if (user.role === "demo") {
        // Mevcut işlem projeli olmalı
        if (!currentTransaction.projectId) {
          return res.status(403).json({
            message: "Demo hesapla projesiz işlemleri düzenleyemezsiniz.",
            upgradeRequired: true
          });
        }
        
        // Mevcut proje sahiplik kontrolü
        const currentProject = await storage.getProject(currentTransaction.projectId);
        if (!currentProject || currentProject.createdBy !== user.id) {
          return res.status(403).json({
            message: "Demo hesapla sadece kendi projenizin işlemlerini düzenleyebilirsiniz.",
            upgradeRequired: true
          });
        }
        
        // Demo kullanıcı projectId'yi null yapamaz veya başka projeye atayamaz
        if (validatedData.projectId === null) {
          return res.status(403).json({
            message: "Demo hesapla proje bağlantısını kaldıramazsınız.",
            upgradeRequired: true
          });
        }
        
        // Eğer projectId değişiyorsa, yeni proje de sahip olmalı
        if (validatedData.projectId && validatedData.projectId !== currentTransaction.projectId) {
          const newProject = await storage.getProject(validatedData.projectId);
          if (!newProject || newProject.createdBy !== user.id) {
            return res.status(403).json({
              message: "Demo hesapla işlemi başka bir projeye taşıyamazsınız.",
              upgradeRequired: true
            });
          }
        }
      }
      
      // Fatura numarası mükerrer kontrolü - sadece fatura numarası DEĞİŞİYORSA kontrol et
      const isNewInvoiceNumber = validatedData.invoiceNumber && 
        (!currentTransaction.invoiceNumber || currentTransaction.invoiceNumber !== validatedData.invoiceNumber);
      
      if (isNewInvoiceNumber) {
        const existingTransaction = await storage.getTransactionByInvoiceNumber(validatedData.invoiceNumber!, req.params.id as string);
        if (existingTransaction) {
          return res.status(409).send("Bu fatura numarası ile zaten bir işlem kaydı bulunmaktadır.");
        }
        const existingInvoice = await storage.getInvoiceByNumber(validatedData.invoiceNumber!);
        if (existingInvoice) {
          return res.status(409).send("Bu fatura numarası ile zaten bir fatura kaydı bulunmaktadır.");
        }
      }
      
      const transaction = await storage.updateTransaction(req.params.id as string, validatedData, scopeProjectIds);
      if (!transaction) {
        return res.status(404).send("İşlem bulunamadı");
      }
      
      // Yeni fatura numarası eklendiyse faturayı otomatik oluştur
      if (isNewInvoiceNumber && transaction.projectId) {
        try {
          const invoiceType = transaction.type === "Gelir" ? "Satış" : "Alış";
          const amount = parseFloat(transaction.amount as string);
          const taxRate = 20;
          const subtotal = amount / (1 + taxRate / 100);
          const taxAmount = amount - subtotal;
          
          await storage.createInvoice({
            invoiceNumber: transaction.invoiceNumber!,
            type: invoiceType,
            projectId: transaction.projectId,
            customerId: transaction.customerId || null,
            subcontractorId: transaction.subcontractorId || null,
            date: transaction.date,
            subtotal: subtotal.toFixed(2),
            taxRate: taxRate.toString(),
            taxAmount: taxAmount.toFixed(2),
            total: amount.toFixed(2),
            status: "Ödendi",
            paidAmount: amount.toFixed(2),
            description: transaction.description,
          });
        } catch (invoiceError) {
          console.error("Fatura otomatik oluşturulamadı:", invoiceError);
        }
      }
      
      // Hakedişe bağlı gelir güncellemesi - eski ve yeni hakediş için güncelle
      if (transaction.type === "Gelir") {
        // Eski hakediş bağlantısı varsa güncelle
        if (currentTransaction.linkedProgressPaymentId) {
          await updateProgressPaymentFromLinkedTransactions(currentTransaction.linkedProgressPaymentId);
        }
        // Yeni/değişen hakediş bağlantısı varsa güncelle
        if (transaction.linkedProgressPaymentId && 
            transaction.linkedProgressPaymentId !== currentTransaction.linkedProgressPaymentId) {
          await updateProgressPaymentFromLinkedTransactions(transaction.linkedProgressPaymentId);
        }
      }
      
      res.json(transaction);
    } catch (error: any) {
      console.error("Transaction update error:", error);
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz işlem verisi");
      }
      res.status(500).send("İşlem güncellenirken hata oluştu");
    }
  });

  app.delete("/api/transactions/:id", requireSubscriber, requireDemoLimitedWrite, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;

      // Organizasyon kapsamı: üyenin yazma kapsamındaki projelerin işlemlerine erişebilir
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }

      const transaction = await storage.getTransaction(req.params.id as string, scopeProjectIds);
      
      if (!transaction) {
        return res.status(404).send("İşlem bulunamadı");
      }
      
      // Demo kullanıcılar sadece kendi projelerine ait işlemleri silebilir
      if (user.role === "demo") {
        if (!transaction.projectId) {
          return res.status(403).json({
            message: "Demo hesapla projesiz işlemleri silemezsiniz.",
            upgradeRequired: true
          });
        }
        const project = await storage.getProject(transaction.projectId);
        if (!project || project.createdBy !== user.id) {
          return res.status(403).json({
            message: "Demo hesapla sadece kendi projenizin işlemlerini silebilirsiniz.",
            upgradeRequired: true
          });
        }
      }
      
      // Hakediş bağlantısını önce sakla (silmeden önce)
      const linkedProgressPaymentId = transaction.linkedProgressPaymentId;
      const transactionType = transaction.type;
      
      const success = await storage.deleteTransaction(req.params.id as string, scopeProjectIds);
      if (!success) {
        return res.status(404).send("İşlem bulunamadı");
      }
      
      // Hakedişe bağlı gelir silindiyse hakediş tahsilatını güncelle
      if (linkedProgressPaymentId && transactionType === "Gelir") {
        await updateProgressPaymentFromLinkedTransactions(linkedProgressPaymentId);
      }
      
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("İşlem silinirken hata oluştu");
    }
  });

  // Site Diary routes
  app.get("/api/site-diary", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      const scopeProjectIds = organizationId
        ? await storage.getProjectIdsForOrganization(organizationId)
        : undefined;
      const entries = await storage.getSiteDiaryEntries(scopeProjectIds);
      res.json(entries);
    } catch (error) {
      res.status(500).send("Şantiye defteri yüklenirken hata oluştu");
    }
  });

  app.post("/api/site-diary", requireSubscriber, requireDemoLimitedWrite, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      const validatedData = insertSiteDiarySchema.parse(req.body);

      // Organizasyon üyesi yazma kapsamındaki projelere şantiye defteri ekleyebilir
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        if (writableIds && !writableIds.includes(validatedData.projectId)) {
          return res.status(403).send("Bu projeye şantiye defteri ekleyemezsiniz.");
        }
      }
      
      // Demo kullanıcılar için şantiye günlüğü limiti kontrolü (proje başına)
      if (user.role === "demo") {
        const allEntries = await storage.getSiteDiaryEntries();
        const projectEntries = allEntries.filter(e => e.projectId === validatedData.projectId);
        const limitCheck = await checkDemoLimit(user, "siteDiaryEntries", projectEntries.length);
        if (!limitCheck.allowed) {
          return res.status(403).json(limitCheck.error);
        }
      }
      
      // Normalize date to YYYY-MM-DD format for consistent duplicate checking
      const normalizedDate = typeof validatedData.date === 'string' 
        ? validatedData.date.split("T")[0] 
        : new Date(validatedData.date).toISOString().slice(0, 10);
      
      // Check for duplicate entry (same project and date)
      const existingEntry = await storage.getSiteDiaryByProjectAndDate(
        validatedData.projectId,
        normalizedDate
      );
      
      if (existingEntry) {
        return res.status(409).send("Bu proje için bu tarihte zaten bir şantiye defteri kaydı bulunmaktadır. Her proje için günde yalnızca bir şantiye defteri oluşturulabilir.");
      }
      
      // Store with normalized date
      const entry = await storage.createSiteDiaryEntry({
        ...validatedData,
        date: normalizedDate
      });
      res.status(201).json(entry);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz şantiye defteri verisi");
      }
      res.status(500).send("Şantiye defteri oluşturulurken hata oluştu");
    }
  });

  app.patch("/api/site-diary/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const validatedData = insertSiteDiarySchema.partial().parse(req.body);
      if (scopeProjectIds && validatedData.projectId !== undefined && !scopeProjectIds.includes(validatedData.projectId ?? "")) {
        return res.status(403).send("Bu projeye şantiye defterini taşıyamazsınız.");
      }
      const entry = await storage.updateSiteDiaryEntry(req.params.id as string, validatedData, scopeProjectIds);
      if (!entry) {
        return res.status(404).send("Şantiye defteri kaydı bulunamadı");
      }
      res.json(entry);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz şantiye defteri verisi");
      }
      res.status(500).send("Şantiye defteri güncellenirken hata oluştu");
    }
  });

  app.delete("/api/site-diary/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const success = await storage.deleteSiteDiaryEntry(req.params.id as string, scopeProjectIds);
      if (!success) {
        return res.status(404).send("Şantiye defteri kaydı bulunamadı");
      }
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("Şantiye defteri silinirken hata oluştu");
    }
  });

  // Timesheet (Puantaj) routes
  app.get("/api/timesheets", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      const scopeProjectIds = organizationId
        ? await storage.getProjectIdsForOrganization(organizationId)
        : undefined;
      const timesheets = await storage.getTimesheets(scopeProjectIds);
      res.json(timesheets);
    } catch (error) {
      res.status(500).send("Puantaj kayıtları yüklenirken hata oluştu");
    }
  });

  // Helper function to normalize date to YYYY-MM-DD format (handles both string and Date objects)
  function normalizeDate(date: string | Date): string {
    if (typeof date === 'string') {
      return date.split("T")[0];
    }
    return date.toISOString().slice(0, 10);
  }

  // Helper function to update site diary when timesheet changes
  async function updateSiteDiaryFromTimesheets(projectId: string, date: string | Date) {
    try {
      const normalizedDate = normalizeDate(date);
      
      const siteDiaryEntry = await storage.getSiteDiaryByProjectAndDate(projectId, normalizedDate);
      if (siteDiaryEntry) {
        const totalWorkers = await storage.getTimesheetWorkerCount(projectId, normalizedDate);
        const totalHours = await storage.getTimesheetTotalHours(projectId, normalizedDate);
        await storage.updateSiteDiaryEntry(siteDiaryEntry.id, { 
          totalWorkers: totalWorkers || 0, 
          totalHours: totalHours || "0" 
        });
      }
    } catch (error) {
      console.error("Şantiye defteri güncellenirken hata:", error);
    }
  }

  app.post("/api/timesheets", requireSubscriber, requireDemoLimitedWrite, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      const validatedData = insertTimesheetSchema.parse(req.body);

      // Organizasyon üyesi yazma kapsamındaki projelere puantaj ekleyebilir
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        if (writableIds && !writableIds.includes(validatedData.projectId)) {
          return res.status(403).send("Bu projeye puantaj ekleyemezsiniz.");
        }
      }
      
      // Demo kullanıcılar için puantaj limiti kontrolü (proje başına)
      if (user.role === "demo") {
        const allTimesheets = await storage.getTimesheets();
        const projectTimesheets = allTimesheets.filter(t => t.projectId === validatedData.projectId);
        const limitCheck = await checkDemoLimit(user, "timesheets", projectTimesheets.length);
        if (!limitCheck.allowed) {
          return res.status(403).json(limitCheck.error);
        }
      }
      
      const timesheet = await storage.createTimesheet(validatedData);
      
      // Auto-update site diary with new worker count
      await updateSiteDiaryFromTimesheets(validatedData.projectId, validatedData.date);
      
      res.status(201).json(timesheet);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz puantaj verisi");
      }
      res.status(500).send("Puantaj kaydı oluşturulurken hata oluştu");
    }
  });

  app.patch("/api/timesheets/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }

      // Get original timesheet to know old project/date
      const originalTimesheet = await storage.getTimesheet(req.params.id as string, scopeProjectIds);
      if (!originalTimesheet) {
        return res.status(404).send("Puantaj kaydı bulunamadı");
      }
      
      const validatedData = insertTimesheetSchema.partial().parse(req.body);
      if (scopeProjectIds && validatedData.projectId && !scopeProjectIds.includes(validatedData.projectId)) {
        return res.status(403).send("Bu projeye puantaj taşıyamazsınız.");
      }
      const timesheet = await storage.updateTimesheet(req.params.id as string, validatedData, scopeProjectIds);
      if (!timesheet) {
        return res.status(404).send("Puantaj kaydı bulunamadı");
      }
      
      // Auto-update site diary with new worker count
      await updateSiteDiaryFromTimesheets(timesheet.projectId, timesheet.date);
      
      // If project or date changed, also update old project/date's site diary
      if (originalTimesheet && 
          (originalTimesheet.projectId !== timesheet.projectId || originalTimesheet.date !== timesheet.date)) {
        await updateSiteDiaryFromTimesheets(originalTimesheet.projectId, originalTimesheet.date);
      }
      
      res.json(timesheet);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz puantaj verisi");
      }
      res.status(500).send("Puantaj kaydı güncellenirken hata oluştu");
    }
  });

  app.delete("/api/timesheets/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }

      // Get timesheet before deleting to know project/date
      const timesheet = await storage.getTimesheet(req.params.id as string, scopeProjectIds);
      if (!timesheet) {
        return res.status(404).send("Puantaj kaydı bulunamadı");
      }
      
      const success = await storage.deleteTimesheet(req.params.id as string, scopeProjectIds);
      if (!success) {
        return res.status(404).send("Puantaj kaydı bulunamadı");
      }
      
      // Auto-update site diary after deletion
      if (timesheet) {
        await updateSiteDiaryFromTimesheets(timesheet.projectId, timesheet.date);
      }
      
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("Puantaj kaydı silinirken hata oluştu");
    }
  });

  // Get worker count from timesheets for a specific project and date
  app.get("/api/timesheets/worker-count", requireSubscriber, async (req, res) => {
    try {
      const { projectId, date } = req.query;
      if (!projectId || !date) {
        return res.status(400).send("Proje ID ve tarih gereklidir");
      }
      const workerCount = await storage.getTimesheetWorkerCount(
        projectId as string,
        date as string
      );
      res.json({ workerCount });
    } catch (error) {
      res.status(500).send("İşçi sayısı alınırken hata oluştu");
    }
  });

  // Invoice routes
  app.get("/api/invoices", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scope: { projectIds: string[]; customerIds: string[]; subcontractorIds: string[] } | undefined;
      if (user.role === "subscriber" && organizationId) {
        scope = await storage.getInvoiceScopeForOrganization(organizationId);
      }
      const invoices = await storage.getInvoices(scope);
      res.json(invoices);
    } catch (error) {
      res.status(500).send("Faturalar yüklenirken hata oluştu");
    }
  });

  app.post("/api/invoices", requireSubscriber, requireDemoLimitedWrite, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      const validatedData = insertInvoiceSchema.parse(req.body);

      // Organizasyon üyesi kendi organizasyonuna ait olmayan bir proje/müşteri/taşerona fatura ekleyemez
      if (organizationId) {
        const scope = await storage.getInvoiceScopeForOrganization(organizationId);
        if (validatedData.projectId && !scope.projectIds.includes(validatedData.projectId)) {
          return res.status(403).send("Bu projeye fatura ekleyemezsiniz.");
        }
        if (validatedData.customerId && !scope.customerIds.includes(validatedData.customerId)) {
          return res.status(403).send("Bu müşteriye fatura ekleyemezsiniz.");
        }
        if (validatedData.subcontractorId && !scope.subcontractorIds.includes(validatedData.subcontractorId)) {
          return res.status(403).send("Bu taşerona fatura ekleyemezsiniz.");
        }
        // Proje bazlı üye erişim kontrolü
        if (validatedData.projectId) {
          const writableIds = await getWritableProjectIds(user, organizationId);
          if (writableIds && !writableIds.includes(validatedData.projectId)) {
            return res.status(403).send("Bu projeye fatura ekleyemezsiniz.");
          }
        }
      }
      
      // Demo kullanıcılar için fatura limiti kontrolü
      if (user.role === "demo") {
        const existingInvoices = await storage.getInvoices();
        const limitCheck = await checkDemoLimit(user, "invoices", existingInvoices.length);
        if (!limitCheck.allowed) {
          return res.status(403).json(limitCheck.error);
        }
      }
      
      // Fatura numarası mükerrer kontrolü
      const existingInvoice = await storage.getInvoiceByNumber(validatedData.invoiceNumber);
      if (existingInvoice) {
        return res.status(409).send("Bu fatura numarası ile zaten bir fatura kaydı bulunmaktadır.");
      }
      const existingTransaction = await storage.getTransactionByInvoiceNumber(validatedData.invoiceNumber);
      if (existingTransaction) {
        return res.status(409).send("Bu fatura numarası ile zaten bir işlem kaydı bulunmaktadır.");
      }
      
      const invoice = await storage.createInvoice(validatedData);
      
      // Fatura oluşturulduğunda işlem kaydına da ekle
      if (validatedData.projectId) {
        try {
          const transactionType = validatedData.type === "Satış" ? "Gelir" : "Gider";
          const incomeKind = validatedData.type === "Satış" ? "Hakediş Ödemesi" : null;
          const expenseKind = validatedData.type === "Alış" ? "Malzeme Alımı" : null;
          
          await storage.createTransaction({
            projectId: validatedData.projectId,
            type: transactionType,
            amount: validatedData.total,
            date: validatedData.date,
            description: validatedData.description || `Fatura: ${validatedData.invoiceNumber}`,
            invoiceNumber: validatedData.invoiceNumber,
            customerId: validatedData.customerId || null,
            subcontractorId: validatedData.subcontractorId || null,
            incomeKind,
            expenseKind,
            isGrubu: validatedData.type === "Alış" ? "Kaba İmalat" : null,
            rayicGrubu: validatedData.type === "Alış" ? "Malzeme" : null,
          });
        } catch (transactionError) {
          // İşlem oluşturma hatası faturayı etkilemesin
          console.error("İşlem otomatik oluşturulamadı:", transactionError);
        }
      }
      
      res.status(201).json(invoice);
    } catch (error: any) {
      if (error instanceof ZodError) {
        console.error("Invoice validation error:", error.errors);
        return res.status(400).send(error.message || "Geçersiz fatura verisi");
      }
      console.error("Invoice creation error:", error);
      res.status(500).send("Fatura oluşturulurken hata oluştu");
    }
  });

  app.patch("/api/invoices/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scope: { projectIds: string[]; customerIds: string[]; subcontractorIds: string[] } | undefined;
      if (organizationId) {
        scope = await storage.getInvoiceScopeForOrganization(organizationId);
      }
      const validatedData = insertInvoiceSchema.partial().parse(req.body);
      if (scope) {
        if (validatedData.projectId && !scope.projectIds.includes(validatedData.projectId)) {
          return res.status(403).send("Bu projeye fatura taşıyamazsınız.");
        }
        if (validatedData.customerId && !scope.customerIds.includes(validatedData.customerId)) {
          return res.status(403).send("Bu müşteriye fatura atayamazsınız.");
        }
        if (validatedData.subcontractorId && !scope.subcontractorIds.includes(validatedData.subcontractorId)) {
          return res.status(403).send("Bu taşerona fatura atayamazsınız.");
        }
        // Proje bazlı üye erişim kontrolü
        if (validatedData.projectId) {
          const writableIds = await getWritableProjectIds(user, organizationId);
          if (writableIds && !writableIds.includes(validatedData.projectId)) {
            return res.status(403).send("Bu projeye fatura taşıyamazsınız.");
          }
        }
      }
      
      // Fatura numarası mükerrer kontrolü - sadece fatura numarası DEĞİŞİYORSA kontrol et
      if (validatedData.invoiceNumber) {
        const currentInvoice = await storage.getInvoice(req.params.id as string, scope);
        // Fatura numarası değişiyorsa mükerrer kontrolü yap
        if (currentInvoice && currentInvoice.invoiceNumber !== validatedData.invoiceNumber) {
          const existingInvoice = await storage.getInvoiceByNumber(validatedData.invoiceNumber, req.params.id as string);
          if (existingInvoice) {
            return res.status(409).send("Bu fatura numarası ile zaten bir fatura kaydı bulunmaktadır.");
          }
          const existingTransaction = await storage.getTransactionByInvoiceNumber(validatedData.invoiceNumber);
          if (existingTransaction) {
            return res.status(409).send("Bu fatura numarası ile zaten bir işlem kaydı bulunmaktadır.");
          }
        }
      }
      
      const invoice = await storage.updateInvoice(req.params.id as string, validatedData, scope);
      if (!invoice) {
        return res.status(404).send("Fatura bulunamadı");
      }
      res.json(invoice);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz fatura verisi");
      }
      res.status(500).send("Fatura güncellenirken hata oluştu");
    }
  });

  app.delete("/api/invoices/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scope: { projectIds: string[]; customerIds: string[]; subcontractorIds: string[] } | undefined;
      if (organizationId) {
        scope = await storage.getInvoiceScopeForOrganization(organizationId);
      }
      const success = await storage.deleteInvoice(req.params.id as string, scope);
      if (!success) {
        return res.status(404).send("Fatura bulunamadı");
      }
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("Fatura silinirken hata oluştu");
    }
  });

  // Task routes (İş Programı Görevleri)
  app.get("/api/tasks", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (user.role === "subscriber" && organizationId) {
        scopeProjectIds = await storage.getProjectIdsForOrganization(organizationId);
      }
      const tasks = await storage.getTasks(scopeProjectIds);
      res.json(tasks);
    } catch (error) {
      res.status(500).send("Görevler yüklenirken hata oluştu");
    }
  });

  app.post("/api/tasks", requireSubscriber, requireDemoLimitedWrite, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      
      // Demo kullanıcılar için görev limiti kontrolü
      if (user.role === "demo") {
        const existingTasks = await storage.getTasks();
        const limitCheck = await checkDemoLimit(user, "tasks", existingTasks.length);
        if (!limitCheck.allowed) {
          return res.status(403).json(limitCheck.error);
        }
      }
      
      const validatedData = insertTaskSchema.parse(req.body);

      // Üye yazma kapsamındaki projelere görev ekleyebilir
      if (organizationId && validatedData.projectId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        if (writableIds && !writableIds.includes(validatedData.projectId)) {
          return res.status(403).send("Bu projeye görev ekleyemezsiniz.");
        }
      }

      const task = await storage.createTask(validatedData);
      res.status(201).json(task);
    } catch (error: any) {
      if (error instanceof ZodError) {
        console.error("Task validation error:", error.errors);
        return res.status(400).send(error.message || "Geçersiz görev verisi");
      }
      console.error("Task creation error:", error);
      res.status(500).send("Görev oluşturulurken hata oluştu");
    }
  });

  app.patch("/api/tasks/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }

      const validatedData = insertTaskSchema.partial().parse(req.body);
      if (scopeProjectIds && validatedData.projectId && !scopeProjectIds.includes(validatedData.projectId)) {
        return res.status(403).send("Bu projeye görev taşıyamazsınız.");
      }
      const task = await storage.updateTask(req.params.id as string, validatedData, scopeProjectIds);
      if (!task) {
        return res.status(404).send("Görev bulunamadı");
      }
      res.json(task);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz görev verisi");
      }
      res.status(500).send("Görev güncellenirken hata oluştu");
    }
  });

  app.delete("/api/tasks/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const success = await storage.deleteTask(req.params.id as string, scopeProjectIds);
      if (!success) {
        return res.status(404).send("Görev bulunamadı");
      }
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("Görev silinirken hata oluştu");
    }
  });

  // Progress Payment routes (Hakediş)
  app.get("/api/progress-payments", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (user.role === "subscriber" && organizationId) {
        scopeProjectIds = await storage.getProjectIdsForOrganization(organizationId);
      }
      const payments = await storage.getProgressPayments(scopeProjectIds);
      res.json(payments);
    } catch (error) {
      res.status(500).send("Hakediş kayıtları yüklenirken hata oluştu");
    }
  });

  // Proje bazında sözleşmeleri getir (hakediş için otomatik değer çekme)
  app.get("/api/progress-payments/contract-info/:projectId", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      if (user.role === "subscriber" && organizationId) {
        const scopeProjectIds = await storage.getProjectIdsForOrganization(organizationId);
        if (!scopeProjectIds.includes(req.params.projectId as string)) {
          return res.status(403).send("Bu projeye erişemezsiniz.");
        }
      }
      const contracts = await storage.getContracts();
      const projectContracts = contracts.filter(c => c.projectId === req.params.projectId as string);
      res.json(projectContracts);
    } catch (error) {
      res.status(500).send("Sözleşme bilgileri yüklenirken hata oluştu");
    }
  });

  // Hakediş için önceki kümülatif miktarları getir (birim fiyatlı)
  app.get("/api/progress-payments/previous-quantities/:contractId", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const organizationId = (req as any).organizationId as string | null;
      const scopeProjectIds = organizationId
        ? await storage.getProjectIdsForOrganization(organizationId)
        : undefined;
      const contract = await storage.getContract(req.params.contractId as string, scopeProjectIds);
      if (!contract) {
        return res.status(404).send("Sözleşme bulunamadı");
      }
      const payments = await storage.getProgressPaymentsByContract(req.params.contractId as string);
      const previousQuantities: Record<string, string> = {};
      
      // Her sözleşme iş kalemi için tüm önceki hakediş miktarlarını topla
      for (const payment of payments) {
        const lineItems = await storage.getProgressPaymentLineItems(payment.id);
        for (const item of lineItems) {
          const key = item.contractLineItemId || item.itemName;
          const prev = parseFloat(previousQuantities[key] || "0");
          previousQuantities[key] = (prev + parseFloat(item.currentQuantity)).toString();
        }
      }
      
      res.json(previousQuantities);
    } catch (error) {
      res.status(500).send("Önceki hakediş miktarları yüklenirken hata oluştu");
    }
  });

  app.post("/api/progress-payments", requireSubscriber, requireDemoLimitedWrite, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      
      // Demo kullanıcılar için hakediş limiti kontrolü
      if (user.role === "demo") {
        const existingPayments = await storage.getProgressPayments();
        const limitCheck = await checkDemoLimit(user, "hakedis", existingPayments.length);
        if (!limitCheck.allowed) {
          return res.status(403).json(limitCheck.error);
        }
      }
      
      const rawLineItems = Array.isArray(req.body.lineItems) ? req.body.lineItems : null;
      const { lineItems: _lineItems, ...paymentBody } = req.body;
      const validatedData = insertProgressPaymentSchema.parse(paymentBody);

      // Organizasyon üyesi yazma kapsamındaki projelere hakediş ekleyebilir
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        if (writableIds && !writableIds.includes(validatedData.projectId)) {
          return res.status(403).send("Bu projeye hakediş ekleyemezsiniz.");
        }
      }

      const payment = rawLineItems
        ? await db.transaction(async (tx) => {
            const [created] = await tx.insert(progressPayments).values(validatedData).returning();
            for (const rawItem of rawLineItems) {
              const item = insertProgressPaymentLineItemSchema.parse({
                ...rawItem,
                progressPaymentId: created.id,
              });
              await tx.insert(progressPaymentLineItems).values(item);
            }
            return created;
          })
        : await storage.createProgressPayment(validatedData);
      
      // Seçilen transaction'ların progressPaymentId'sini güncelle
      if (payment && validatedData.transactionIds && Array.isArray(validatedData.transactionIds)) {
        const transactionIds = validatedData.transactionIds as string[];
        for (const transactionId of transactionIds) {
          await storage.updateTransaction(transactionId, { progressPaymentId: payment.id });
        }
      }
      
      res.status(201).json(payment);
    } catch (error: any) {
      if (error instanceof ZodError) {
        console.error("Progress payment validation error:", error.errors);
        return res.status(400).send(error.message || "Geçersiz hakediş verisi");
      }
      console.error("Progress payment creation error:", error);
      res.status(500).send("Hakediş oluşturulurken hata oluştu");
    }
  });

  app.patch("/api/progress-payments/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const rawLineItems = Array.isArray(req.body.lineItems) ? req.body.lineItems : null;
      const { lineItems: _lineItems, ...paymentBody } = req.body;
      const validatedData = insertProgressPaymentSchema.partial().parse(paymentBody);
      if (scopeProjectIds && validatedData.projectId && !scopeProjectIds.includes(validatedData.projectId)) {
        return res.status(403).send("Bu projeye hakediş taşıyamazsınız.");
      }
      
      const oldPayment = await storage.getProgressPayment(req.params.id as string, scopeProjectIds);
      if (!oldPayment) {
        return res.status(404).send("Hakediş bulunamadı");
      }

      let payment;
      if (rawLineItems) {
        payment = await db.transaction(async (tx) => {
          const [updated] = await tx
            .update(progressPayments)
            .set(validatedData)
            .where(eq(progressPayments.id, req.params.id as string))
            .returning();
          if (!updated) throw new Error("Hakediş bulunamadı");
          await tx
            .delete(progressPaymentLineItems)
            .where(eq(progressPaymentLineItems.progressPaymentId, req.params.id as string));
          for (const rawItem of rawLineItems) {
            const item = insertProgressPaymentLineItemSchema.parse({
              ...rawItem,
              progressPaymentId: req.params.id as string,
            });
            await tx.insert(progressPaymentLineItems).values(item);
          }
          return updated;
        });
      }

      // Eğer transactionIds değişiyorsa, eski ve yeni ID'leri karşılaştır
      if (validatedData.transactionIds && Array.isArray(validatedData.transactionIds)) {
        if (oldPayment && oldPayment.transactionIds && Array.isArray(oldPayment.transactionIds)) {
          const oldIds = oldPayment.transactionIds as string[];
          const newIds = validatedData.transactionIds as string[];
          
          // Eski transaction'ların progressPaymentId'sini null yap
          for (const oldId of oldIds) {
            if (!newIds.includes(oldId)) {
              await storage.updateTransaction(oldId, { progressPaymentId: null });
            }
          }
          
          // Yeni transaction'ların progressPaymentId'sini güncelle
          for (const newId of newIds) {
            await storage.updateTransaction(newId, { progressPaymentId: req.params.id as string });
          }
        } else {
          // İlk defa transactionIds ekleniyor
          const newIds = validatedData.transactionIds as string[];
          for (const newId of newIds) {
            await storage.updateTransaction(newId, { progressPaymentId: req.params.id as string });
          }
        }
      }
      
      payment ??= await storage.updateProgressPayment(req.params.id as string, validatedData, scopeProjectIds);
      if (!payment) {
        return res.status(404).send("Hakediş bulunamadı");
      }
      res.json(payment);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz hakediş verisi");
      }
      res.status(500).send("Hakediş güncellenirken hata oluştu");
    }
  });

  // Hakediş onaylandığında otomatik gelir/gider işlemi oluştur
  app.post("/api/progress-payments/:id/approve", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const payment = await storage.getProgressPayment(req.params.id as string, scopeProjectIds);
      if (!payment) {
        return res.status(404).send("Hakediş bulunamadı");
      }

      // Zaten işlem oluşturulmuş mu kontrol et
      if (payment.linkedTransactionId) {
        return res.status(400).send("Bu hakediş için zaten işlem oluşturulmuş");
      }

      const project = await storage.getProject(payment.projectId);
      if (!project) {
        return res.status(404).send("Proje bulunamadı");
      }

      const paymentDirection = payment.paymentDirection || "Müşteriye";
      
      // Yöne göre zorunlu alan kontrolleri
      if (paymentDirection === "Müşteriye") {
        // Müşteri için customerId zorunlu değil, projeden alınabilir
        const customerId = payment.customerId || project.customerId;
        if (!customerId) {
          return res.status(400).send("Müşteriye hakediş için müşteri seçilmeli veya proje müşterisi tanımlı olmalıdır");
        }
      } else {
        // Taşeron/Tedarikçi için subcontractorId zorunlu
        if (!payment.subcontractorId) {
          return res.status(400).send("Taşeron/Tedarikçiye hakediş için taşeron/tedarikçi seçilmelidir");
        }
      }

      // Sözleşme seçilmişse proje eşleşmesini kontrol et
      if (payment.contractId) {
        const contract = await storage.getContract(payment.contractId);
        if (!contract) {
          return res.status(400).send("Seçilen sözleşme bulunamadı");
        }
        if (contract.projectId !== payment.projectId) {
          return res.status(400).send("Seçilen sözleşme bu projeye ait değil");
        }
      }

      const netPayment = parseFloat(payment.netPayment || payment.amount);
      
      let transactionData: any;

      if (paymentDirection === "Müşteriye") {
        // Müşteriye hakediş = Gelir işlemi
        transactionData = {
          projectId: payment.projectId,
          date: payment.date,
          type: "Gelir",
          amount: netPayment.toString(),
          incomeKind: "Hakediş Ödemesi",
          customerId: payment.customerId || project.customerId,
          linkedProgressPaymentId: payment.id,
          description: `${payment.paymentNumber}. Hakediş - ${payment.description}`,
          paymentMethod: null,
          isGrubu: null,
          rayicGrubu: null,
        };
      } else {
        // Taşeron/Tedarikçiye hakediş = Gider işlemi
        transactionData = {
          projectId: payment.projectId,
          date: payment.date,
          type: "Gider",
          amount: netPayment.toString(),
          expenseKind: "Taşeron Ödemesi",
          subcontractorId: payment.subcontractorId,
          progressPaymentId: payment.id,
          description: `${payment.paymentNumber}. Hakediş - ${payment.description}`,
          paymentMethod: null,
          isGrubu: "Genel Giderler ve Endirekt Giderler",
          rayicGrubu: "İşçilik",
        };
      }

      // İşlemi oluştur
      const transaction = await storage.createTransaction(transactionData);

      // Hakediş kaydını güncelle
      const updatedPayment = await storage.updateProgressPayment(payment.id, {
        linkedTransactionId: transaction.id,
        status: "Ödendi",
        receivedAmount: netPayment.toString(),
      });

      res.json({ payment: updatedPayment, transaction });
    } catch (error: any) {
      console.error("Progress payment approval error:", error);
      res.status(500).send("Hakediş onaylanırken hata oluştu");
    }
  });

  app.delete("/api/progress-payments/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      // Hakediş silinmeden önce bağlı transaction'ları al
      const payment = await storage.getProgressPayment(req.params.id as string, scopeProjectIds);
      if (!payment) {
        return res.status(404).send("Hakediş bulunamadı");
      }
      
      // Transaction'ların progressPaymentId'sini null yap
      if (payment && payment.transactionIds && Array.isArray(payment.transactionIds)) {
        const transactionIds = payment.transactionIds as string[];
        for (const transactionId of transactionIds) {
          await storage.updateTransaction(transactionId, { progressPaymentId: null });
        }
      }
      
      // Hakediş iş kalemlerini sil
      await storage.deleteProgressPaymentLineItemsByPayment(req.params.id as string);
      
      const success = await storage.deleteProgressPayment(req.params.id as string, scopeProjectIds);
      if (!success) {
        return res.status(404).send("Hakediş bulunamadı");
      }
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("Hakediş silinirken hata oluştu");
    }
  });

  // Progress Payment Line Items routes (Birim Fiyatlı hakediş kalemleri)
  // Not: line item'ların kendi projectId'si yok; erişim üst hakediş kaydı üzerinden kontrol edilir.
  app.get("/api/progress-payments/:paymentId/line-items", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const organizationId = (req as any).organizationId;
      const scopeProjectIds = organizationId
        ? await storage.getProjectIdsForOrganization(organizationId)
        : undefined;
      const payment = await storage.getProgressPayment(req.params.paymentId as string, scopeProjectIds);
      if (!payment) {
        return res.status(404).send("Hakediş bulunamadı");
      }
      const items = await storage.getProgressPaymentLineItems(req.params.paymentId as string);
      res.json(items);
    } catch (error) {
      res.status(500).send("Hakediş iş kalemleri yüklenirken hata oluştu");
    }
  });

  app.post("/api/progress-payments/:paymentId/line-items", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const payment = await storage.getProgressPayment(req.params.paymentId as string, scopeProjectIds);
      if (!payment) {
        return res.status(404).send("Hakediş bulunamadı");
      }
      const validatedData = insertProgressPaymentLineItemSchema.parse({
        ...req.body,
        progressPaymentId: req.params.paymentId as string
      });
      const item = await storage.createProgressPaymentLineItem(validatedData);
      res.status(201).json(item);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz iş kalemi verisi");
      }
      res.status(500).send("Hakediş iş kalemi oluşturulurken hata oluştu");
    }
  });

  app.post("/api/progress-payments/:paymentId/line-items/bulk", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const payment = await storage.getProgressPayment(req.params.paymentId as string, scopeProjectIds);
      if (!payment) {
        return res.status(404).send("Hakediş bulunamadı");
      }
      const { items } = req.body;
      if (!Array.isArray(items)) {
        return res.status(400).send("İş kalemleri dizisi gerekli");
      }
      
      const createdItems = [];
      for (const item of items) {
        const validatedData = insertProgressPaymentLineItemSchema.parse({
          ...item,
          progressPaymentId: req.params.paymentId as string
        });
        const created = await storage.createProgressPaymentLineItem(validatedData);
        createdItems.push(created);
      }
      
      res.status(201).json(createdItems);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz iş kalemi verisi");
      }
      res.status(500).send("Hakediş iş kalemleri oluşturulurken hata oluştu");
    }
  });

  app.delete("/api/progress-payments/:paymentId/line-items", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const payment = await storage.getProgressPayment(req.params.paymentId as string, scopeProjectIds);
      if (!payment) {
        return res.status(404).send("Hakediş bulunamadı");
      }
      await storage.deleteProgressPaymentLineItemsByPayment(req.params.paymentId as string);
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("Hakediş iş kalemleri silinirken hata oluştu");
    }
  });

  // Budget Item routes
  app.get("/api/budget-items", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      const projectId = req.query.projectId as string | undefined;
      let scopeProjectIds: string[] | undefined;
      if (user.role === "subscriber" && organizationId) {
        scopeProjectIds = await storage.getProjectIdsForOrganization(organizationId);
      }
      const items = await storage.getBudgetItems(projectId, scopeProjectIds);
      res.json(items);
    } catch (error) {
      res.status(500).send("Bütçe kalemleri yüklenirken hata oluştu");
    }
  });

  app.get("/api/budget-items/:id", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (user.role === "subscriber" && organizationId) {
        scopeProjectIds = await storage.getProjectIdsForOrganization(organizationId);
      }
      const item = await storage.getBudgetItem(req.params.id as string, scopeProjectIds);
      if (!item) {
        return res.status(404).send("Bütçe kalemi bulunamadı");
      }
      res.json(item);
    } catch (error) {
      res.status(500).send("Bütçe kalemi yüklenirken hata oluştu");
    }
  });

  app.post("/api/budget-items", requireSubscriber, requireDemoLimitedWrite, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      const validatedData = insertBudgetItemSchema.parse(req.body);

      // Organizasyon üyesi yazma kapsamındaki projelere bütçe kalemi ekleyebilir
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        if (writableIds && !writableIds.includes(validatedData.projectId)) {
          return res.status(403).send("Bu projeye bütçe kalemi ekleyemezsiniz.");
        }
      }
      
      // Demo kullanıcılar için bütçe kalemi limiti kontrolü (proje başına)
      if (user.role === "demo") {
        const allItems = await storage.getBudgetItems(validatedData.projectId);
        const limitCheck = await checkDemoLimit(user, "budgetItems", allItems.length);
        if (!limitCheck.allowed) {
          return res.status(403).json(limitCheck.error);
        }
      }
      
      const item = await storage.createBudgetItem(validatedData);
      res.status(201).json(item);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz bütçe kalemi verisi");
      }
      res.status(500).send("Bütçe kalemi oluşturulurken hata oluştu");
    }
  });

  app.patch("/api/budget-items/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const validatedData = insertBudgetItemSchema.partial().parse(req.body);
      if (scopeProjectIds && validatedData.projectId && !scopeProjectIds.includes(validatedData.projectId)) {
        return res.status(403).send("Bu projeye bütçe kalemi taşıyamazsınız.");
      }
      const item = await storage.updateBudgetItem(req.params.id as string, validatedData, scopeProjectIds);
      if (!item) {
        return res.status(404).send("Bütçe kalemi bulunamadı");
      }
      res.json(item);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz bütçe kalemi verisi");
      }
      res.status(500).send("Bütçe kalemi güncellenirken hata oluştu");
    }
  });

  app.delete("/api/budget-items/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const success = await storage.deleteBudgetItem(req.params.id as string, scopeProjectIds);
      if (!success) {
        return res.status(404).send("Bütçe kalemi bulunamadı");
      }
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("Bütçe kalemi silinirken hata oluştu");
    }
  });

  // Contract routes
  app.get("/api/contracts", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (user.role === "subscriber" && organizationId) {
        scopeProjectIds = await storage.getProjectIdsForOrganization(organizationId);
      }
      const contracts = await storage.getContracts(scopeProjectIds);
      res.json(contracts);
    } catch (error) {
      res.status(500).send("Sözleşmeler yüklenirken hata oluştu");
    }
  });

  app.get("/api/contracts/:id", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (user.role === "subscriber" && organizationId) {
        scopeProjectIds = await storage.getProjectIdsForOrganization(organizationId);
      }
      const contract = await storage.getContract(req.params.id as string, scopeProjectIds);
      if (!contract) {
        return res.status(404).send("Sözleşme bulunamadı");
      }
      res.json(contract);
    } catch (error) {
      res.status(500).send("Sözleşme yüklenirken hata oluştu");
    }
  });

  app.post("/api/contracts", requireSubscriber, requireDemoLimitedWrite, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      
      // Demo kullanıcılar için sözleşme limiti kontrolü
      if (user.role === "demo") {
        const existingContracts = await storage.getContracts();
        const limitCheck = await checkDemoLimit(user, "contracts", existingContracts.length);
        if (!limitCheck.allowed) {
          return res.status(403).json(limitCheck.error);
        }
      }
      
      const validatedData = insertContractSchema.parse(req.body);

      // Üye yazma kapsamındaki projelere sözleşme ekleyebilir
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        if (writableIds && !writableIds.includes(validatedData.projectId)) {
          return res.status(403).send("Bu projeye sözleşme ekleyemezsiniz.");
        }
      }

      const contract = await storage.createContract(validatedData);
      res.status(201).json(contract);
    } catch (error: any) {
      if (error instanceof ZodError) {
        console.error("Contract validation error:", JSON.stringify(error.errors));
        return res.status(400).json({ message: "Geçersiz sözleşme verisi", errors: error.errors });
      }
      console.error("Contract creation error:", error);
      res.status(500).send("Sözleşme oluşturulurken hata oluştu");
    }
  });

  app.patch("/api/contracts/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const validatedData = insertContractSchema.partial().parse(req.body);
      if (scopeProjectIds && validatedData.projectId && !scopeProjectIds.includes(validatedData.projectId)) {
        return res.status(403).send("Bu projeye sözleşme taşıyamazsınız.");
      }
      const contract = await storage.updateContract(req.params.id as string, validatedData, scopeProjectIds);
      if (!contract) {
        return res.status(404).send("Sözleşme bulunamadı");
      }
      res.json(contract);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz sözleşme verisi");
      }
      res.status(500).send("Sözleşme güncellenirken hata oluştu");
    }
  });

  app.delete("/api/contracts/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const success = await storage.deleteContract(req.params.id as string, scopeProjectIds);
      if (!success) {
        return res.status(404).send("Sözleşme bulunamadı");
      }
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("Sözleşme silinirken hata oluştu");
    }
  });

  // Contract Line Item routes
  // Not: contract line item'ların kendi projectId'si yok; erişim kontrolü üst sözleşme
  // kaydı üzerinden yapılır (getContract ile organizasyon kapsamına alınır).
  app.get("/api/contracts/:contractId/line-items", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (user.role === "subscriber" && organizationId) {
        scopeProjectIds = await storage.getProjectIdsForOrganization(organizationId);
      }
      const contract = await storage.getContract(req.params.contractId as string, scopeProjectIds);
      if (!contract) {
        return res.status(404).send("Sözleşme bulunamadı");
      }
      const items = await storage.getContractLineItems(req.params.contractId as string);
      res.json(items);
    } catch (error) {
      res.status(500).send("İş kalemleri yüklenirken hata oluştu");
    }
  });

  app.post("/api/contracts/:contractId/line-items", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const contract = await storage.getContract(req.params.contractId as string, scopeProjectIds);
      if (!contract) {
        return res.status(404).send("Sözleşme bulunamadı");
      }
      const validatedData = insertContractLineItemSchema.parse({
        ...req.body,
        contractId: req.params.contractId as string
      });
      const item = await storage.createContractLineItem(validatedData);
      res.status(201).json(item);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz iş kalemi verisi");
      }
      res.status(500).send("İş kalemi oluşturulurken hata oluştu");
    }
  });

  app.patch("/api/contract-line-items/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const validatedData = insertContractLineItemSchema.partial().parse(req.body);
      const item = await storage.updateContractLineItem(req.params.id as string, validatedData);
      if (!item) {
        return res.status(404).send("İş kalemi bulunamadı");
      }
      if (scopeProjectIds) {
        const parentContract = await storage.getContract(item.contractId, scopeProjectIds);
        if (!parentContract) {
          return res.status(404).send("İş kalemi bulunamadı");
        }
      }
      res.json(item);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz iş kalemi verisi");
      }
      res.status(500).send("İş kalemi güncellenirken hata oluştu");
    }
  });

  app.delete("/api/contract-line-items/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const success = await storage.deleteContractLineItem(req.params.id as string);
      if (!success) {
        return res.status(404).send("İş kalemi bulunamadı");
      }
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("İş kalemi silinirken hata oluştu");
    }
  });

  app.delete("/api/contracts/:contractId/line-items", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const contract = await storage.getContract(req.params.contractId as string, scopeProjectIds);
      if (!contract) {
        return res.status(404).send("Sözleşme bulunamadı");
      }
      await storage.deleteContractLineItemsByContract(req.params.contractId as string);
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("İş kalemleri silinirken hata oluştu");
    }
  });

  // Custom Types routes
  app.get("/api/custom-types", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      const types = await storage.getCustomTypes(user.role === "subscriber" ? organizationId : null);
      res.json(types);
    } catch (error) {
      res.status(500).send("Özel türler yüklenirken hata oluştu");
    }
  });

  app.post("/api/custom-types", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      const validatedData = insertCustomTypeSchema.parse(req.body);
      const scopeOrgId = user.role === "subscriber" ? organizationId : null;
      const existing = await storage.getCustomTypesByCategory(validatedData.category, scopeOrgId);
      if (existing.some(t => t.value === validatedData.value)) {
        return res.status(409).json({ message: "Bu tür zaten mevcut" });
      }
      const customType = await storage.createCustomType({
        ...validatedData,
        organizationId: user.role === "subscriber" ? organizationId : null,
      });
      res.status(201).json(customType);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Geçersiz veri", errors: error.errors });
      }
      res.status(500).send("Özel tür oluşturulurken hata oluştu");
    }
  });

  // Payment Plan routes
  app.get("/api/payment-plans", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (user.role === "subscriber" && organizationId) {
        scopeProjectIds = await storage.getProjectIdsForOrganization(organizationId);
      }
      const plans = await storage.getPaymentPlans(scopeProjectIds);
      res.json(plans);
    } catch (error) {
      res.status(500).send("Ödeme planları yüklenirken hata oluştu");
    }
  });

  app.get("/api/payment-plans/:id", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (user.role === "subscriber" && organizationId) {
        scopeProjectIds = await storage.getProjectIdsForOrganization(organizationId);
      }
      const plan = await storage.getPaymentPlan(req.params.id as string, scopeProjectIds);
      if (!plan) {
        return res.status(404).send("Ödeme planı bulunamadı");
      }
      res.json(plan);
    } catch (error) {
      res.status(500).send("Ödeme planı yüklenirken hata oluştu");
    }
  });

  app.post("/api/payment-plans", requireSubscriber, requireDemoLimitedWrite, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      const validatedData = insertPaymentPlanSchema.parse(req.body);

      // Üye yazma kapsamındaki projelere ödeme planı ekleyebilir
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        if (writableIds && !writableIds.includes(validatedData.projectId)) {
          return res.status(403).send("Bu projeye ödeme planı ekleyemezsiniz.");
        }
      }
      
      // Demo kullanıcılar için ödeme planı limiti kontrolü
      if (user.role === "demo") {
        const allPlans = await storage.getPaymentPlans();
        const limitCheck = await checkDemoLimit(user, "paymentPlans", allPlans.length);
        if (!limitCheck.allowed) {
          return res.status(403).json(limitCheck.error);
        }
      }
      
      const plan = await storage.createPaymentPlan(validatedData);
      res.status(201).json(plan);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz ödeme planı verisi");
      }
      res.status(500).send("Ödeme planı oluşturulurken hata oluştu");
    }
  });

  app.patch("/api/payment-plans/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const validatedData = insertPaymentPlanSchema.partial().parse(req.body);
      if (scopeProjectIds && validatedData.projectId && !scopeProjectIds.includes(validatedData.projectId)) {
        return res.status(403).send("Bu projeye ödeme planı taşıyamazsınız.");
      }
      const plan = await storage.updatePaymentPlan(req.params.id as string, validatedData, scopeProjectIds);
      if (!plan) {
        return res.status(404).send("Ödeme planı bulunamadı");
      }
      res.json(plan);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz ödeme planı verisi");
      }
      res.status(500).send("Ödeme planı güncellenirken hata oluştu");
    }
  });

  app.delete("/api/payment-plans/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const success = await storage.deletePaymentPlan(req.params.id as string, scopeProjectIds);
      if (!success) {
        return res.status(404).send("Ödeme planı bulunamadı");
      }
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("Ödeme planı silinirken hata oluştu");
    }
  });

  // Document routes
  app.get("/api/documents", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const organizationId = (req as any).organizationId;
      const projectId = req.query.projectId as string | undefined;
      const scopeProjectIds = organizationId
        ? await storage.getProjectIdsForOrganization(organizationId)
        : undefined;
      const docs = await storage.getDocuments(projectId, scopeProjectIds);
      res.json(docs);
    } catch (error) {
      res.status(500).send("Dökümanlar yüklenirken hata oluştu");
    }
  });

  app.get("/api/documents/:id", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const organizationId = (req as any).organizationId;
      const scopeProjectIds = organizationId
        ? await storage.getProjectIdsForOrganization(organizationId)
        : undefined;
      const doc = await storage.getDocument(req.params.id as string, scopeProjectIds);
      if (!doc) {
        return res.status(404).send("Döküman bulunamadı");
      }
      res.json(doc);
    } catch (error) {
      res.status(500).send("Döküman yüklenirken hata oluştu");
    }
  });

  app.get("/api/documents/:id/download", requireSubscriber, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      const scopeProjectIds = organizationId
        ? await storage.getProjectIdsForOrganization(organizationId)
        : undefined;
      const doc = await storage.getDocument(req.params.id as string, scopeProjectIds);
      if (!doc?.fileUrl) {
        return res.status(404).send("Döküman bulunamadı");
      }

      if (isExternalDocumentUrl(doc.fileUrl)) {
        res.setHeader("Referrer-Policy", "no-referrer");
        return res.redirect(302, doc.fileUrl);
      }

      let storedName: string;
      const reference = parseUploadReference(doc.fileUrl);
      if (reference?.valid && (!organizationId || reference.organizationId === organizationId)) {
        storedName = reference.filename;
      } else if (isLegacyUploadReference(doc.fileUrl)) {
        storedName = path.basename(new URL(doc.fileUrl, "http://local").pathname);
        if (organizationId) {
          await storage.updateDocument(
            doc.id,
            { fileUrl: createUploadReference(storedName, organizationId) },
            scopeProjectIds,
          );
        }
      } else {
        return res.status(404).send("Döküman bulunamadı");
      }
      const filePath = path.join(uploadDir, storedName);
      if (!fs.existsSync(filePath)) {
        return res.status(404).send("Döküman dosyası bulunamadı");
      }

      const extension = path.extname(storedName);
      const downloadName = `${doc.name || "dokuman"}${extension}`;
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.download(filePath, downloadName);
    } catch {
      res.status(500).send("Döküman indirilirken hata oluştu");
    }
  });

  app.post("/api/documents", requireSubscriber, requireDemoLimitedWrite, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      const validatedData = insertDocumentSchema.parse(req.body);
      if (!isAuthorizedDocumentFileReference(validatedData.fileUrl, organizationId)) {
        return res.status(400).send("Geçersiz veya başka organizasyona ait dosya");
      }

      // Üye yazma kapsamındaki projelere döküman ekleyebilir
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        if (writableIds && !writableIds.includes(validatedData.projectId)) {
          return res.status(403).send("Bu projeye döküman ekleyemezsiniz.");
        }
      }
      
      // Demo kullanıcılar için döküman limiti kontrolü
      if (user.role === "demo") {
        const allDocs = await storage.getDocuments();
        const limitCheck = await checkDemoLimit(user, "documents", allDocs.length);
        if (!limitCheck.allowed) {
          return res.status(403).json(limitCheck.error);
        }
      }
      
      const doc = await storage.createDocument(validatedData);
      res.status(201).json(doc);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz döküman verisi");
      }
      res.status(500).send("Döküman oluşturulurken hata oluştu");
    }
  });

  app.patch("/api/documents/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const validatedData = insertDocumentSchema.partial().parse(req.body);
      if (validatedData.fileUrl && !isAuthorizedDocumentFileReference(validatedData.fileUrl, organizationId)) {
        const existing = await storage.getDocument(req.params.id as string, scopeProjectIds);
        if (!existing || validatedData.fileUrl !== existing.fileUrl || !isLegacyUploadReference(existing.fileUrl)) {
          return res.status(400).send("Geçersiz veya başka organizasyona ait dosya");
        }
        if (organizationId) {
          const filename = path.basename(new URL(existing.fileUrl, "http://local").pathname);
          validatedData.fileUrl = createUploadReference(filename, organizationId);
        }
      }
      if (scopeProjectIds && validatedData.projectId && !scopeProjectIds.includes(validatedData.projectId)) {
        return res.status(403).send("Bu projeye döküman taşıyamazsınız.");
      }
      const doc = await storage.updateDocument(req.params.id as string, validatedData, scopeProjectIds);
      if (!doc) {
        return res.status(404).send("Döküman bulunamadı");
      }
      res.json(doc);
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).send(error.message || "Geçersiz döküman verisi");
      }
      res.status(500).send("Döküman güncellenirken hata oluştu");
    }
  });

  app.delete("/api/documents/:id", requireSubscriber, requireWriteAccess, attachOrganizationScope, async (req, res) => {
    try {
      const user = req.user as any;
      const organizationId = (req as any).organizationId;
      let scopeProjectIds: string[] | undefined;
      if (organizationId) {
        const writableIds = await getWritableProjectIds(user, organizationId);
        scopeProjectIds = writableIds ?? undefined;
      }
      const success = await storage.deleteDocument(req.params.id as string, scopeProjectIds);
      if (!success) {
        return res.status(404).send("Döküman bulunamadı");
      }
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("Döküman silinirken hata oluştu");
    }
  });

  // =====================
  // Subscription Routes
  // =====================

  // Kullanıcının kendi abonelik taleplerini görüntüleme
  app.get("/api/subscription-requests", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;
      const requests = await storage.getSubscriptionRequestsByUser(user.id);
      res.json(requests);
    } catch (error) {
      res.status(500).send("Abonelik talepleri yüklenirken hata oluştu");
    }
  });

  // Yeni abonelik talebi oluşturma
  app.post("/api/subscription-requests", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;
      
      // Bekleyen talep kontrolü
      const existingRequests = await storage.getSubscriptionRequestsByUser(user.id);
      const pendingRequest = existingRequests.find(r => r.status === "Bekliyor");
      if (pendingRequest) {
        return res.status(400).send("Zaten bekleyen bir abonelik talebiniz var");
      }
      
      const { plan, period, amount, notes } = req.body;
      
      const request = await storage.createSubscriptionRequest({
        userId: user.id,
        plan,
        period,
        amount,
        notes,
        status: "Bekliyor",
      });
      
      res.status(201).json(request);
    } catch (error) {
      res.status(500).send("Abonelik talebi oluşturulurken hata oluştu");
    }
  });

  // Abonelik talebini iptal etme (sadece kendi talebi)
  app.patch("/api/subscription-requests/:id/cancel", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;
      const request = await storage.getSubscriptionRequest(req.params.id as string);
      
      if (!request) {
        return res.status(404).send("Abonelik talebi bulunamadı");
      }
      
      if (request.userId !== user.id) {
        return res.status(403).send("Bu talebi iptal etme yetkiniz yok");
      }
      
      if (request.status !== "Bekliyor") {
        return res.status(400).send("Sadece bekleyen talepler iptal edilebilir");
      }
      
      const updated = await storage.updateSubscriptionRequest(req.params.id as string, {
        status: "İptal",
      });
      
      res.json(updated);
    } catch (error) {
      res.status(500).send("Abonelik talebi iptal edilirken hata oluştu");
    }
  });

  // =====================
  // Admin Routes
  // =====================

  // Admin Notifications
  app.get("/api/admin/notifications", requireAdmin, async (req, res) => {
    try {
      const notifications = await storage.getAdminNotifications();
      res.json(notifications);
    } catch (error) {
      res.status(500).send("Bildirimler yüklenirken hata oluştu");
    }
  });

  app.get("/api/admin/notifications/unread", requireAdmin, async (req, res) => {
    try {
      const notifications = await storage.getUnreadAdminNotifications();
      res.json(notifications);
    } catch (error) {
      res.status(500).send("Bildirimler yüklenirken hata oluştu");
    }
  });

  app.patch("/api/admin/notifications/:id/read", requireAdmin, async (req, res) => {
    try {
      const notification = await storage.markNotificationAsRead(req.params.id as string);
      if (!notification) {
        return res.status(404).send("Bildirim bulunamadı");
      }
      res.json(notification);
    } catch (error) {
      res.status(500).send("Bildirim güncellenirken hata oluştu");
    }
  });

  app.delete("/api/admin/notifications/:id", requireAdmin, async (req, res) => {
    try {
      const success = await storage.deleteAdminNotification(req.params.id as string);
      if (!success) {
        return res.status(404).send("Bildirim bulunamadı");
      }
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("Bildirim silinirken hata oluştu");
    }
  });

  // User Management (Admin only)
  app.get("/api/admin/users", requireAdmin, async (req, res) => {
    try {
      const users = await storage.getUsers();
      // Remove passwords from response
      const usersWithoutPasswords = users.map(({ password, ...user }) => user);
      res.json(usersWithoutPasswords);
    } catch (error) {
      res.status(500).send("Kullanıcılar yüklenirken hata oluştu");
    }
  });

  app.patch("/api/admin/users/:id/role", requireAdmin, async (req, res) => {
    try {
      const { role } = req.body;
      if (!["admin", "subscriber", "demo"].includes(role)) {
        return res.status(400).send("Geçersiz rol");
      }
      const user = await storage.updateUser(req.params.id as string, { role });
      if (!user) {
        return res.status(404).send("Kullanıcı bulunamadı");
      }
      const { password, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      res.status(500).send("Kullanıcı güncellenirken hata oluştu");
    }
  });

  app.patch("/api/admin/users/:id/subscription", requireAdmin, async (req, res) => {
    try {
      const { subscriptionExpiresAt } = req.body;
      const user = await storage.updateUser(req.params.id as string, { 
        role: "subscriber",
        subscriptionExpiresAt: subscriptionExpiresAt ? new Date(subscriptionExpiresAt) : null 
      } as any);
      if (!user) {
        return res.status(404).send("Kullanıcı bulunamadı");
      }
      const { password, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      res.status(500).send("Abonelik güncellenirken hata oluştu");
    }
  });

  app.delete("/api/admin/users/:id", requireAdmin, async (req, res) => {
    try {
      // Admin kendini silemez
      const user = req.user as any;
      if (user.id === req.params.id as string) {
        return res.status(400).send("Kendi hesabınızı silemezsiniz");
      }
      const success = await storage.deleteUser(req.params.id as string);
      if (!success) {
        return res.status(404).send("Kullanıcı bulunamadı");
      }
      res.sendStatus(204);
    } catch (error) {
      res.status(500).send("Kullanıcı silinirken hata oluştu");
    }
  });

  // Subscription Request Management (Admin only)
  app.get("/api/admin/subscription-requests", requireAdmin, async (req, res) => {
    try {
      const requests = await storage.getSubscriptionRequests();
      // Kullanıcı bilgilerini ekle
      const users = await storage.getUsers();
      const requestsWithUsers = requests.map(request => {
        const user = users.find(u => u.id === request.userId);
        return {
          ...request,
          user: user ? { 
            id: user.id, 
            username: user.username, 
            fullName: user.fullName,
            email: user.email,
            companyName: user.companyName
          } : null
        };
      });
      res.json(requestsWithUsers);
    } catch (error) {
      res.status(500).send("Abonelik talepleri yüklenirken hata oluştu");
    }
  });

  // Abonelik talebini onayla
  app.patch("/api/admin/subscription-requests/:id/approve", requireAdmin, async (req, res) => {
    try {
      const admin = req.user as any;
      const request = await storage.getSubscriptionRequest(req.params.id as string);
      
      if (!request) {
        return res.status(404).send("Abonelik talebi bulunamadı");
      }
      
      if (request.status !== "Bekliyor") {
        return res.status(400).send("Bu talep zaten işlenmiş");
      }
      
      // Admin kendi talebini onaylayamaz
      if (request.userId === admin.id) {
        return res.status(400).send("Kendi abonelik talebinizi onaylayamazsınız");
      }
      
      const { adminNotes } = req.body;
      
      // Abonelik süresini hesapla
      const now = new Date();
      const endDate = new Date(now);
      if (request.period === "yearly") {
        endDate.setFullYear(endDate.getFullYear() + 1);
      } else {
        endDate.setMonth(endDate.getMonth() + 1);
      }
      
      // Kullanıcıyı subscriber yap
      await storage.updateUser(request.userId, {
        role: "subscriber",
        subscriptionPlan: request.plan,
        subscriptionStartDate: now,
        subscriptionEndDate: endDate,
      } as any);
      
      // Talebi güncelle
      const updated = await storage.updateSubscriptionRequest(req.params.id as string, {
        status: "Onaylandı",
        adminNotes,
        processedBy: admin.id,
        processedAt: now,
      });
      
      res.json(updated);
    } catch (error) {
      res.status(500).send("Abonelik talebi onaylanırken hata oluştu");
    }
  });

  // Abonelik talebini reddet
  app.patch("/api/admin/subscription-requests/:id/reject", requireAdmin, async (req, res) => {
    try {
      const admin = req.user as any;
      const request = await storage.getSubscriptionRequest(req.params.id as string);
      
      if (!request) {
        return res.status(404).send("Abonelik talebi bulunamadı");
      }
      
      if (request.status !== "Bekliyor") {
        return res.status(400).send("Bu talep zaten işlenmiş");
      }
      
      // Admin kendi talebini reddedemez
      if (request.userId === admin.id) {
        return res.status(400).send("Kendi abonelik talebinizi reddedemezsiniz");
      }
      
      const { adminNotes } = req.body;
      
      const updated = await storage.updateSubscriptionRequest(req.params.id as string, {
        status: "Reddedildi",
        adminNotes,
        processedBy: admin.id,
        processedAt: new Date(),
      });
      
      res.json(updated);
    } catch (error) {
      res.status(500).send("Abonelik talebi reddedilirken hata oluştu");
    }
  });

  // =====================
  // Enterprise Request Routes
  // =====================

  // Enterprise talebi oluştur
  app.post("/api/enterprise-requests", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;
      
      // Kullanıcının zaten bekleyen talebi var mı kontrol et
      const existingRequests = await storage.getEnterpriseRequestsByUser(user.id);
      const hasPending = existingRequests.some(r => r.status === "Bekliyor");
      
      if (hasPending) {
        return res.status(400).send("Zaten bekleyen bir Enterprise talebiniz bulunmaktadır");
      }
      
      const newRequest = await storage.createEnterpriseRequest({
        userId: user.id,
        status: "Bekliyor",
      });
      
      // Admin bildirimi oluştur
      const fullUser = await storage.getUser(user.id);
      await storage.createAdminNotification({
        type: "enterprise_request",
        userId: user.id,
        title: "Yeni Enterprise Talebi",
        message: `${fullUser?.fullName || user.username} kullanıcısı Enterprise plan talebi oluşturdu. E-posta: ${fullUser?.email || "-"}, Firma: ${fullUser?.companyName || "-"}`,
      });
      
      res.status(201).json(newRequest);
    } catch (error) {
      res.status(500).send("Enterprise talebi oluşturulurken hata oluştu");
    }
  });

  // Kullanıcının kendi enterprise taleplerini getir
  app.get("/api/enterprise-requests", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;
      const requests = await storage.getEnterpriseRequestsByUser(user.id);
      res.json(requests);
    } catch (error) {
      res.status(500).send("Enterprise talepleri yüklenirken hata oluştu");
    }
  });

  // Admin: Tüm enterprise taleplerini getir
  app.get("/api/admin/enterprise-requests", requireAdmin, async (req, res) => {
    try {
      const requests = await storage.getEnterpriseRequests();
      
      // Kullanıcı bilgilerini ekle
      const requestsWithUser = await Promise.all(requests.map(async (request) => {
        const user = await storage.getUser(request.userId);
        return {
          ...request,
          user: user ? {
            id: user.id,
            username: user.username,
            fullName: user.fullName,
            email: user.email,
            companyName: user.companyName,
            city: user.city,
            country: user.country,
          } : null,
        };
      }));
      
      res.json(requestsWithUser);
    } catch (error) {
      res.status(500).send("Enterprise talepleri yüklenirken hata oluştu");
    }
  });

  // Admin: Enterprise talebini işle (durumu güncelle)
  app.patch("/api/admin/enterprise-requests/:id", requireAdmin, async (req, res) => {
    try {
      const admin = req.user as any;
      const { status, adminNotes } = req.body;
      
      const request = await storage.getEnterpriseRequest(req.params.id as string);
      if (!request) {
        return res.status(404).send("Enterprise talebi bulunamadı");
      }
      
      const updated = await storage.updateEnterpriseRequest(req.params.id as string, {
        status,
        adminNotes,
        processedBy: admin.id,
        processedAt: new Date(),
      });
      
      res.json(updated);
    } catch (error) {
      res.status(500).send("Enterprise talebi güncellenirken hata oluştu");
    }
  });

  // =============================================
  // Organizasyon (Firma) Yönetimi API
  // =============================================

  // Kullanıcının organizasyonunu getir
  app.get("/api/organization", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;
      const membership = await storage.getOrganizationMemberByUser(user.id);
      
      if (!membership) {
        return res.json(null);
      }
      
      const organization = await storage.getOrganization(membership.organizationId);
      if (!organization) {
        return res.json(null);
      }
      
      res.json({
        organization,
        membership,
      });
    } catch (error) {
      res.status(500).send("Organizasyon bilgileri yüklenirken hata oluştu");
    }
  });

  // Yeni organizasyon oluştur
  app.post("/api/organizations", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;
      
      // Sadece Pro veya Enterprise kullanıcılar organizasyon oluşturabilir
      if (user.role !== "subscriber" && user.role !== "admin") {
        return res.status(403).send("Organizasyon oluşturmak için Pro veya Enterprise plana sahip olmanız gerekiyor");
      }
      
      // Kullanıcı zaten bir organizasyona üyeyse
      const existingMembership = await storage.getOrganizationMemberByUser(user.id);
      if (existingMembership) {
        return res.status(400).send("Zaten bir organizasyona üyesiniz");
      }
      
      const data = insertOrganizationSchema.parse({
        ...req.body,
        ownerId: user.id,
      });
      
      const organization = await storage.createOrganization(data);
      
      // Oluşturan kullanıcıyı owner olarak ekle
      await storage.createOrganizationMember({
        organizationId: organization.id,
        userId: user.id,
        role: "owner",
      });
      
      res.json(organization);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json(error.errors);
      }
      res.status(500).send("Organizasyon oluşturulurken hata oluştu");
    }
  });

  // Organizasyon güncelle
  app.patch("/api/organizations/:id", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;
      const organization = await storage.getOrganization(req.params.id as string);
      
      if (!organization) {
        return res.status(404).send("Organizasyon bulunamadı");
      }
      
      // Sadece owner güncelleyebilir
      const membership = await storage.getOrganizationMemberByUser(user.id);
      if (!membership || membership.organizationId !== organization.id || membership.role !== "owner") {
        return res.status(403).send("Bu işlem için yetkiniz yok");
      }
      
      const updated = await storage.updateOrganization(req.params.id as string, req.body);
      res.json(updated);
    } catch (error) {
      res.status(500).send("Organizasyon güncellenirken hata oluştu");
    }
  });

  // Organizasyon üyelerini getir
  app.get("/api/organizations/:id/members", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;
      const membership = await storage.getOrganizationMemberByUser(user.id);
      
      if (!membership || membership.organizationId !== req.params.id as string) {
        return res.status(403).send("Bu organizasyona erişim yetkiniz yok");
      }
      
      const members = await storage.getOrganizationMembers(req.params.id as string);
      
      // Kullanıcı bilgilerini ekle
      const membersWithUser = await Promise.all(members.map(async (member) => {
        const memberUser = await storage.getUser(member.userId);
        return {
          ...member,
          user: memberUser ? {
            id: memberUser.id,
            username: memberUser.username,
            fullName: memberUser.fullName,
            email: memberUser.email,
          } : null,
        };
      }));
      
      res.json(membersWithUser);
    } catch (error) {
      res.status(500).send("Üyeler yüklenirken hata oluştu");
    }
  });

  // Üye rolünü güncelle
  app.patch("/api/organizations/:orgId/members/:memberId", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;
      const membership = await storage.getOrganizationMemberByUser(user.id);
      
      if (!membership || membership.organizationId !== req.params.orgId) {
        return res.status(403).send("Bu organizasyona erişim yetkiniz yok");
      }
      
      // Sadece owner veya project_manager rol değiştirebilir
      if (membership.role !== "owner" && membership.role !== "project_manager") {
        return res.status(403).send("Rol değiştirmek için yetkiniz yok");
      }
      
      const targetMember = await storage.getOrganizationMember(req.params.memberId as string);
      if (!targetMember) {
        return res.status(404).send("Üye bulunamadı");
      }
      
      // Hedef üyenin aynı organizasyonda olup olmadığını kontrol et
      if (targetMember.organizationId !== req.params.orgId) {
        return res.status(403).send("Bu üye sizin organizasyonunuzda değil");
      }
      
      // Owner rolünü sadece owner değiştirebilir
      if (targetMember.role === "owner" && membership.role !== "owner") {
        return res.status(403).send("Owner rolünü değiştirmek için yetkiniz yok");
      }
      
      // Birisi başka birini owner yapamaz
      if (req.body.role === "owner" && membership.role !== "owner") {
        return res.status(403).send("Owner rolü atamak için yetkiniz yok");
      }
      
      const updateData: Partial<{ role: string; allowedProjectIds: string[] | null }> = {};
      if (req.body.role !== undefined) updateData.role = req.body.role;
      if (req.body.allowedProjectIds !== undefined) updateData.allowedProjectIds = req.body.allowedProjectIds;
      
      const updated = await storage.updateOrganizationMember(req.params.memberId as string, updateData as any);
      res.json(updated);
    } catch (error) {
      res.status(500).send("Üye rolü güncellenirken hata oluştu");
    }
  });

  // Üye çıkar
  app.delete("/api/organizations/:orgId/members/:memberId", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;
      const membership = await storage.getOrganizationMemberByUser(user.id);
      
      if (!membership || membership.organizationId !== req.params.orgId) {
        return res.status(403).send("Bu organizasyona erişim yetkiniz yok");
      }
      
      const targetMember = await storage.getOrganizationMember(req.params.memberId as string);
      if (!targetMember) {
        return res.status(404).send("Üye bulunamadı");
      }
      
      // Hedef üyenin aynı organizasyonda olup olmadığını kontrol et
      if (targetMember.organizationId !== req.params.orgId) {
        return res.status(403).send("Bu üye sizin organizasyonunuzda değil");
      }
      
      // Owner kendini çıkaramaz
      if (targetMember.role === "owner") {
        return res.status(403).send("Owner organizasyondan çıkarılamaz");
      }
      
      // Sadece owner veya project_manager üye çıkarabilir
      if (membership.role !== "owner" && membership.role !== "project_manager") {
        return res.status(403).send("Üye çıkarmak için yetkiniz yok");
      }
      
      await storage.deleteOrganizationMember(req.params.memberId as string);
      res.json({ message: "Üye başarıyla çıkarıldı" });
    } catch (error) {
      res.status(500).send("Üye çıkarılırken hata oluştu");
    }
  });

  // =============================================
  // Davet Sistemi API
  // =============================================

  // Davet gönder
  app.post("/api/organizations/:id/invitations", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;
      const membership = await storage.getOrganizationMemberByUser(user.id);
      
      if (!membership || membership.organizationId !== req.params.id as string) {
        return res.status(403).send("Bu organizasyona erişim yetkiniz yok");
      }
      
      // Sadece owner veya project_manager davet gönderebilir
      if (membership.role !== "owner" && membership.role !== "project_manager") {
        return res.status(403).send("Davet göndermek için yetkiniz yok");
      }
      
      const organization = await storage.getOrganization(req.params.id as string);
      if (!organization) {
        return res.status(404).send("Organizasyon bulunamadı");
      }
      
      // Plan limitini kontrol et
      const members = await storage.getOrganizationMembers(req.params.id as string);
      const pendingInvitations = await storage.getInvitations(req.params.id as string);
      const pendingCount = pendingInvitations.filter(i => i.status === "Bekliyor").length;
      
      // Pro plan: 5 kullanıcı, Enterprise: sınırsız
      if (organization.plan === "pro" && members.length + pendingCount >= 5) {
        return res.status(403).send("Pro planında maksimum 5 kullanıcı olabilir. Enterprise plana yükseltin.");
      }
      
      const token = nanoid(32);
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7); // 7 gün geçerli
      
      const invitationData = insertInvitationSchema.parse({
        organizationId: req.params.id as string,
        email: req.body.email,
        role: req.body.role || "field_staff",
        invitedBy: user.id,
        token,
        expiresAt,
      });
      
      const invitation = await storage.createInvitation(invitationData);
      
      // E-posta gönder
      await sendInvitationEmail({
        inviteeEmail: req.body.email,
        inviterName: user.fullName || user.username,
        organizationName: organization.name,
        roleName: req.body.role || "field_staff",
        inviteToken: token,
        expiresAt,
      });
      
      res.json(invitation);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json(error.errors);
      }
      console.error("Davet gönderme hatası:", error);
      res.status(500).send("Davet gönderilirken hata oluştu");
    }
  });

  // Organizasyon davetlerini getir
  app.get("/api/organizations/:id/invitations", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;
      const membership = await storage.getOrganizationMemberByUser(user.id);
      
      if (!membership || membership.organizationId !== req.params.id as string) {
        return res.status(403).send("Bu organizasyona erişim yetkiniz yok");
      }
      
      const invitations = await storage.getInvitations(req.params.id as string);
      res.json(invitations);
    } catch (error) {
      res.status(500).send("Davetler yüklenirken hata oluştu");
    }
  });

  // Davet iptal et
  app.delete("/api/invitations/:id", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;
      const invitation = await storage.getInvitation(req.params.id as string);
      
      if (!invitation) {
        return res.status(404).send("Davet bulunamadı");
      }
      
      const membership = await storage.getOrganizationMemberByUser(user.id);
      if (!membership || membership.organizationId !== invitation.organizationId) {
        return res.status(403).send("Bu daveti iptal etme yetkiniz yok");
      }
      
      await storage.deleteInvitation(req.params.id as string);
      res.json({ message: "Davet iptal edildi" });
    } catch (error) {
      res.status(500).send("Davet iptal edilirken hata oluştu");
    }
  });

  // Davet kabul et (token ile)
  app.post("/api/invitations/accept", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;
      const { token } = req.body;
      
      const invitation = await storage.getInvitationByToken(token);
      
      if (!invitation) {
        return res.status(404).send("Geçersiz veya süresi dolmuş davet");
      }
      
      if (invitation.status !== "Bekliyor") {
        return res.status(400).send("Bu davet zaten kullanılmış");
      }
      
      if (new Date(invitation.expiresAt) < new Date()) {
        return res.status(400).send("Davet süresi dolmuş");
      }
      
      // E-posta eşleşme kontrolü - davet edilen e-posta ile giriş yapan kullanıcının e-postası eşleşmeli
      if (invitation.email.toLowerCase() !== (user.email || "").toLowerCase()) {
        return res.status(403).send("Bu davet sizin e-posta adresinize gönderilmemiş. Davet edilen e-posta adresi ile giriş yapın.");
      }
      
      // Kullanıcı zaten bir organizasyona üyeyse
      const existingMembership = await storage.getOrganizationMemberByUser(user.id);
      if (existingMembership) {
        return res.status(400).send("Zaten bir organizasyona üyesiniz");
      }
      
      // Üyelik oluştur
      await storage.createOrganizationMember({
        organizationId: invitation.organizationId,
        userId: user.id,
        role: invitation.role,
      });
      
      // Daveti kabul edildi olarak işaretle
      await storage.updateInvitation(invitation.id, {
        status: "Kabul Edildi",
        acceptedAt: new Date(),
      });
      
      const organization = await storage.getOrganization(invitation.organizationId);
      
      res.json({
        message: "Daveti başarıyla kabul ettiniz",
        organization,
      });
    } catch (error) {
      console.error("Davet kabul hatası:", error);
      res.status(500).send("Davet kabul edilirken hata oluştu");
    }
  });

  // Davet bilgilerini getir (token ile, giriş yapmadan)
  app.get("/api/invitations/token/:token", async (req, res) => {
    try {
      const invitation = await storage.getInvitationByToken(req.params.token as string);
      
      if (!invitation) {
        return res.status(404).send("Geçersiz davet");
      }
      
      const organization = await storage.getOrganization(invitation.organizationId);
      const inviter = await storage.getUser(invitation.invitedBy);
      
      res.json({
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        status: invitation.status,
        expiresAt: invitation.expiresAt,
        organizationName: organization?.name,
        inviterName: inviter?.fullName || inviter?.username,
      });
    } catch (error) {
      res.status(500).send("Davet bilgileri yüklenirken hata oluştu");
    }
  });

  // Kullanıcı izinlerini getir
  app.get("/api/permissions", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;
      const membership = await storage.getOrganizationMemberByUser(user.id);
      
      if (!membership) {
        // Organizasyona üye değilse varsayılan izinler
        return res.json({
          role: user.role,
          permissions: defaultRolePermissions.owner, // Admin/subscriber için tüm izinler
        });
      }
      
      const permissions = defaultRolePermissions[membership.role as keyof typeof defaultRolePermissions];
      
      res.json({
        role: membership.role,
        organizationId: membership.organizationId,
        permissions,
      });
    } catch (error) {
      res.status(500).send("İzinler yüklenirken hata oluştu");
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
