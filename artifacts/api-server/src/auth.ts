import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual, createHash } from "crypto";
import { promisify } from "util";
import cookieSignature from "cookie-signature";
import { storage } from "./storage";
import { User as SelectUser, registerUserSchema, passwordSchema } from "@workspace/db";
import { sendNewRegistrationNotification } from "./email";
import { authRateLimiter, sensitiveRateLimiter } from "./rateLimiter";

// Lockout ayarları
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 dakika
const RESET_TOKEN_EXPIRY_MS = 15 * 60 * 1000; // 15 dakika

declare global {
  namespace Express {
    interface User extends SelectUser {}
  }
}

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string) {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

// Reset token için hash fonksiyonu
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// Güvenli random token oluştur
function generateSecureToken(): string {
  return randomBytes(32).toString("hex");
}

export function setupAuth(app: Express) {
  const sessionSecret = process.env.SESSION_SECRET;
  if (!sessionSecret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET environment variable is required in production");
    }
    console.warn("WARNING: Using default SESSION_SECRET in development. Set SESSION_SECRET environment variable for production.");
  }

  const sessionSettings: session.SessionOptions = {
    secret: sessionSecret || "dev-secret-change-in-production",
    resave: false,
    saveUninitialized: false,
    store: storage.sessionStore,
    cookie: {
      // Mobil (Expo) web istemcisi farklı bir alan adından API'ye erişiyor;
      // cross-site istekte çerezin gönderilebilmesi için SameSite=None + Secure gerekli.
      // Replit'te dev ortamı da HTTPS proxy arkasında olduğundan secure: true güvenle çalışır.
      secure: true,
      httpOnly: true, // JavaScript ile cookie'ye erişimi engelle
      sameSite: "none",
      maxAge: 1000 * 60 * 60 * 24 * 7, // 7 gün
    },
  };

  app.set("trust proxy", 1);
  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  // Mobile clients cannot set the Cookie header (browsers block it as a forbidden header).
  // Instead, the mobile client sends the signed session cookie value via X-Auth-Token header.
  // We verify the signature, look up the session, and authenticate the request — exactly
  // the same security guarantees as the session cookie, just delivered via a custom header.
  app.use((req, _res, next) => {
    if (req.isAuthenticated()) return next();

    const token = req.headers["x-auth-token"];
    if (typeof token !== "string" || !token) return next();

    // Token format: "connect.sid=s%3A<urlEncodedSignedId>"
    const prefix = "connect.sid=";
    if (!token.startsWith(prefix)) return next();

    const cookieValue = decodeURIComponent(token.slice(prefix.length));
    if (!cookieValue.startsWith("s:")) return next();

    const secret = sessionSecret || "dev-secret-change-in-production";
    const unsigned = cookieSignature.unsign(cookieValue.slice(2), secret);
    if (!unsigned) return next();

    storage.sessionStore.get(unsigned, async (err, sessionData) => {
      if (err || !sessionData) return next();
      const userId = (sessionData as Record<string, any>)?.passport?.user;
      if (!userId) return next();
      try {
        const user = await storage.getUser(userId);
        if (user) req.user = user;
      } catch {
        // ignore — just proceed unauthenticated
      }
      next();
    });
  });

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        const user = await storage.getUserByUsername(username);
        
        if (!user) {
          return done(null, false, { message: "Kullanıcı adı veya şifre hatalı." });
        }

        // Hesap kilitli mi kontrol et
        if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
          const remainingMinutes = Math.ceil((new Date(user.lockedUntil).getTime() - Date.now()) / 60000);
          return done(null, false, { message: `Hesabınız kilitli. ${remainingMinutes} dakika sonra tekrar deneyin.` });
        }

        // Şifre doğrulama
        const isValid = await comparePasswords(password, user.password);
        
        if (!isValid) {
          // Başarısız deneme sayısını artır
          const newFailedAttempts = (user.failedAttempts || 0) + 1;
          
          if (newFailedAttempts >= MAX_FAILED_ATTEMPTS) {
            // Hesabı kilitle
            await storage.updateUserLockout(user.id, newFailedAttempts, new Date(Date.now() + LOCKOUT_DURATION_MS));
            return done(null, false, { message: `5 başarısız deneme. Hesabınız 15 dakika kilitlendi.` });
          } else {
            await storage.updateUserLockout(user.id, newFailedAttempts, null);
            const remaining = MAX_FAILED_ATTEMPTS - newFailedAttempts;
            return done(null, false, { message: `Kullanıcı adı veya şifre hatalı. ${remaining} deneme hakkınız kaldı.` });
          }
        }

        // Başarılı giriş - sayaçları sıfırla
        if (user.failedAttempts || user.lockedUntil) {
          await storage.updateUserLockout(user.id, 0, null);
        }

        return done(null, user);
      } catch (error) {
        return done(error);
      }
    }),
  );

  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser(async (id: string, done) => {
    const user = await storage.getUser(id);
    done(null, user);
  });

  // Kayıt sistemi
  app.post("/api/register", authRateLimiter, async (req, res) => {
    try {
      // Validate request body
      const validationResult = registerUserSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Geçersiz form verileri",
          errors: validationResult.error.flatten().fieldErrors 
        });
      }

      const { username, fullName, email, password, phone, companyName, country, city } = validationResult.data;

      // Kullanıcı adı kontrolü
      const existingUser = await storage.getUserByUsername(username);
      if (existingUser) {
        return res.status(400).json({ message: "Bu kullanıcı adı zaten kullanılıyor." });
      }

      // E-posta kontrolü
      const existingUserByEmail = await storage.getUserByEmail(email);
      if (existingUserByEmail) {
        return res.status(400).json({ message: "Bu e-posta adresi zaten kullanılıyor." });
      }

      const hashedPassword = await hashPassword(password);
      const user = await storage.createUser({
        username,
        password: hashedPassword,
        fullName,
        email,
        phone: phone || null,
        companyName: companyName || null,
        country,
        city,
        role: "demo", // Yeni kayıtlar demo rolünde başlar
      });

      // Admin bildirimi oluştur
      await storage.createAdminNotification({
        type: "new_registration",
        userId: user.id,
        title: "Yeni Üye Kaydı",
        message: `${fullName} (${email}) yeni bir hesap oluşturdu. Firma: ${companyName || "Belirtilmedi"}, Konum: ${city}, ${country}, Telefon: ${phone || "Belirtilmedi"}`,
        isRead: "false",
      });

      // E-posta bildirimi gönder (async, hata olursa kayıt iptal olmaz)
      sendNewRegistrationNotification({
        fullName,
        username,
        email,
        companyName,
        country,
        city,
        registeredAt: new Date(),
      }).catch((err) => {
        console.error("[EMAIL] Bildirim e-postası gönderilemedi:", err);
      });

      // Remove password from response
      const { password: _, ...userWithoutPassword } = user;
      res.status(201).json(userWithoutPassword);
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({ message: "Kayıt sırasında bir hata oluştu." });
    }
  });

  app.post("/api/login", authRateLimiter, (req, res, next) => {
    passport.authenticate("local", (err: any, user: any, info: any) => {
      if (err) {
        return res.status(500).json({ message: "Giriş sırasında hata oluştu." });
      }
      if (!user) {
        return res.status(401).json({ message: info?.message || "Kullanıcı adı veya şifre hatalı." });
      }
      req.logIn(user, (loginErr) => {
        if (loginErr) {
          return res.status(500).json({ message: "Oturum başlatılamadı." });
        }
        // Force-save the session so it exists in the store before we read the ID.
        req.session.save((saveErr) => {
          if (saveErr) {
            return res.status(500).json({ message: "Oturum kaydedilemedi." });
          }
          // React Native cannot read Set-Cookie headers via JavaScript (security restriction).
          // We construct the signed cookie value and include it in the response body so the
          // mobile client can persist it manually and send it as a Cookie header.
          const secret = sessionSecret || "dev-secret-change-in-production";
          const signed = "s:" + cookieSignature.sign(req.sessionID, secret);
          const _sessionCookie = `connect.sid=${encodeURIComponent(signed)}`;
          const { password: _, ...userWithoutPassword } = user;
          res.status(200).json({ ...userWithoutPassword, _sessionCookie });
        });
      });
    })(req, res, next);
  });

  app.post("/api/logout", (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      res.sendStatus(200);
    });
  });

  app.get("/api/user", (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const { password: _, ...userWithoutPassword } = req.user as any;
    res.json(userWithoutPassword);
  });

  // Kullanıcı adı kontrolü
  app.get("/api/check-username/:username", async (req, res) => {
    try {
      const { username } = req.params;
      
      if (!username || username.length < 3) {
        return res.json({ available: false, message: "Kullanıcı adı en az 3 karakter olmalı." });
      }

      const existingUser = await storage.getUserByUsername(username);
      
      if (existingUser) {
        return res.json({
          available: false,
          message: "Bu kullanıcı adı zaten kullanılıyor. Lütfen farklı bir kullanıcı adı seçin."
        });
      }

      res.json({ available: true, message: "Kullanıcı adı uygun." });
    } catch (error) {
      console.error("Username check error:", error);
      res.status(500).json({ available: false, message: "Kontrol sırasında hata oluştu." });
    }
  });

  // Şifre sıfırlama token oluştur
  app.post("/api/auth/forgot-password", sensitiveRateLimiter, async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ message: "E-posta adresi gereklidir." });
      }

      const user = await storage.getUserByEmail(email);
      
      // Güvenlik: Kullanıcı bulunamasa bile aynı mesajı döndür
      if (!user) {
        return res.json({ message: "Şifre sıfırlama bağlantısı e-posta adresinize gönderildi." });
      }

      // Token oluştur
      const token = generateSecureToken();
      const tokenHash = hashToken(token);
      const expiresAt = new Date(Date.now() + RESET_TOKEN_EXPIRY_MS);

      // Token'ı kaydet
      await storage.createPasswordResetToken({
        userId: user.id,
        tokenHash,
        expiresAt,
      });

      // TODO: E-posta gönderimi (Resend entegrasyonu ile)
      // Şimdilik sadece console'a yazdır
      console.log(`[PASSWORD RESET] Token for ${email}: ${token}`);
      console.log(`[PASSWORD RESET] Reset URL: /reset-password?token=${token}`);

      res.json({ message: "Şifre sıfırlama bağlantısı e-posta adresinize gönderildi." });
    } catch (error) {
      console.error("Forgot password error:", error);
      res.status(500).json({ message: "İşlem sırasında hata oluştu." });
    }
  });

  // Şifre sıfırlama
  app.post("/api/auth/reset-password", sensitiveRateLimiter, async (req, res) => {
    try {
      const { token, newPassword } = req.body;
      
      if (!token || !newPassword) {
        return res.status(400).json({ message: "Token ve yeni şifre gereklidir." });
      }

      // Şifre politikası kontrolü
      const passwordValidation = passwordSchema.safeParse(newPassword);
      if (!passwordValidation.success) {
        return res.status(400).json({ 
          message: "Şifre güvenlik gereksinimlerini karşılamıyor.",
          errors: passwordValidation.error.flatten().formErrors
        });
      }

      // Token'ı doğrula
      const tokenHash = hashToken(token);
      const resetToken = await storage.getPasswordResetToken(tokenHash);

      if (!resetToken) {
        return res.status(400).json({ message: "Geçersiz veya süresi dolmuş bağlantı." });
      }

      if (resetToken.consumedAt) {
        return res.status(400).json({ message: "Bu bağlantı daha önce kullanılmış." });
      }

      if (new Date(resetToken.expiresAt) < new Date()) {
        return res.status(400).json({ message: "Bağlantının süresi dolmuş. Yeni bir şifre sıfırlama isteği oluşturun." });
      }

      // Şifreyi güncelle
      const hashedPassword = await hashPassword(newPassword);
      await storage.updateUserPassword(resetToken.userId, hashedPassword);

      // Token'ı kullanıldı olarak işaretle
      await storage.consumePasswordResetToken(resetToken.id);

      // Lockout sayaçlarını sıfırla
      await storage.updateUserLockout(resetToken.userId, 0, null);

      res.json({ message: "Şifreniz başarıyla güncellendi. Giriş yapabilirsiniz." });
    } catch (error) {
      console.error("Reset password error:", error);
      res.status(500).json({ message: "İşlem sırasında hata oluştu." });
    }
  });

  // Ülke listesi
  app.get("/api/locations/countries", (req, res) => {
    const { sortedCountries } = require("./sharedLocations");
    res.json(sortedCountries.map((c: any) => ({ code: c.code, name: c.name })));
  });

  // Ülkeye göre şehirler
  app.get("/api/locations/countries/:name/cities", (req, res) => {
    const { getCitiesByCountry } = require("./sharedLocations");
    const cities = getCitiesByCountry(req.params.name);
    res.json(cities);
  });

  // GEÇICI: Production'da admin oluşturmak/sıfırlamak için acil durum endpoint'i
  // Bu endpoint kullanıldıktan sonra kaldırılmalıdır!
  app.post("/api/admin/emergency-reset", sensitiveRateLimiter, async (req, res) => {
    try {
      const { secret, newPassword } = req.body;
      
      // Secret kontrolü - EMERGENCY_RESET_SECRET env var ile korunuyor
      const expectedSecret = process.env.EMERGENCY_RESET_SECRET;
      if (!expectedSecret) {
        return res.status(403).json({ message: "Emergency reset devre dışı." });
      }
      
      if (secret !== expectedSecret) {
        return res.status(403).json({ message: "Geçersiz secret." });
      }
      
      if (!newPassword || newPassword.length < 8) {
        return res.status(400).json({ message: "Şifre en az 8 karakter olmalıdır." });
      }
      
      // Admin kullanıcısını bul veya oluştur
      let adminUser = await storage.getUserByUsername("admin");
      const hashedPassword = await hashPassword(newPassword);
      
      if (!adminUser) {
        // Admin yoksa oluştur
        adminUser = await storage.createUser({
          username: "admin",
          password: hashedPassword,
          email: "admin@eskayapi.com",
          fullName: "Sistem Yöneticisi",
          role: "admin",
          country: "Türkiye",
          city: "İstanbul",
        });
        console.log("[EMERGENCY RESET] Admin kullanıcısı oluşturuldu.");
        res.json({ message: "Admin kullanıcısı oluşturuldu.", success: true, created: true });
      } else {
        // Şifreyi güncelle
        await storage.updateUserPassword(adminUser.id, hashedPassword);
        // Lockout sayaçlarını sıfırla
        await storage.updateUserLockout(adminUser.id, 0, null);
        console.log("[EMERGENCY RESET] Admin şifresi güncellendi.");
        res.json({ message: "Admin şifresi başarıyla güncellendi.", success: true, created: false });
      }
    } catch (error) {
      console.error("Emergency reset error:", error);
      res.status(500).json({ message: "İşlem sırasında hata oluştu." });
    }
  });
}
