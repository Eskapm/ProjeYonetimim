# Eska Yapı İnşaat Proje Yönetim Sistemi

## Overview

This project is a comprehensive construction project management system developed for Eska Yapı Mühendislik İnşaat Emlak Turizm ve Ticaret Limited Şirketi. Its primary purpose is to streamline the management of construction projects, encompassing financial tracking, site diary maintenance, subcontractor and customer relationship management, and Turkish tax calculations. The system features a fully Turkish interface designed with Material Design principles adapted for enterprise construction management, aiming to provide an efficient and professional tool for the construction industry.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework**: React 18+ with TypeScript (Vite).
**UI Component Library**: shadcn/ui built on Radix UI primitives with custom styling.
**Design System**: Material Design adapted for construction management, custom theme (light/dark modes via Tailwind CSS, HSL-based color system), Inter/Roboto fonts, Turkish language interface, print-friendly layouts, and monospaced fonts for financial figures.
**State Management**: TanStack Query for server state, React Context for authentication, local component state for UI.
**Routing**: Wouter for client-side routing with protected routes.

### Backend Architecture

**Runtime**: Node.js with Express.js.
**Language**: TypeScript with ES modules.
**API Pattern**: RESTful API (`/api` prefix).
**Session Management**: Express sessions (MemoryStore for dev, connect-pg-simple for prod), Passport.js with LocalStrategy, scrypt for password hashing.
**Storage Interface**: Abstracted `IStorage` layer; currently uses DatabaseStorage with PostgreSQL/Neon via Drizzle ORM.
**Key Design Decisions**: Storage abstraction, middleware for logging, environment variable-based session secrets, credential-based authentication, dev-only registration.

### Data Schema

**Database ORM**: Drizzle ORM for PostgreSQL.
**Core Entities**: Projects, Transactions (income/expense), Tasks, Subcontractors, Customers, Site Diary Entries, Budget Items, Timesheets, Invoices (sales/purchase).
**Categorization System**: İş Grubu (Work Groups) and Rayiç Grubu (Cost Groups) with predefined categories for standardization.
**Key Design Decisions**: Enum-based categorization, decimal precision for financial data, UUID primary keys, Drizzle-Zod for schema validation.

### Business Logic Layer

**Turkish Tax Calculations**: Isolated module (`shared/taxCalculations.ts`) for KDV (VAT), progressive income tax, and corporate tax calculations. Supports year-specific tax brackets and provides comprehensive tax summaries.

### Development Environment

**Build System**: Vite (frontend) and esbuild (backend).
**Code Quality**: TypeScript strict mode, path aliases, ESM.
**Development Features**: Replit-specific plugins (error overlay, dev banner), HMR via Vite, request logging middleware.

### Feature Specifications

*   **Hakediş Modülü (Progress Payment Module)**: Advanced features include an Avans Takip Sistemi (Advance Tracking System) for real-time advance calculation and deduction, and kurumsal yazdırma formatı (corporate printing format) for detailed progress payment reports. Redesigned with a transaction-based system allowing selection of expense transactions for payment calculation, with detailed view dialogs.
*   **İş Programı (Work Schedule) Module**: Complete implementation with tasks table (title, description, project linkage, dates, status, priority, progress, assignedTo, checklist). Features a summary dashboard, advanced filtering, sorting, task cards with progress bars, and a comprehensive task form dialog.
*   **Hakediş Module - Advanced Financial Calculations**: Integration of `contractorFeeRate`, `grossAmount`, `advanceDeductionRate`, `advanceDeduction`, and `netPayment` fields. Real-time auto-calculation of these values within the form.
*   **Reports Module**: Multi-level filtering system for Financial, Operational, Project, and Progress Payment Reports. Includes financial summary cards, tax calculations, trend charts, and detailed tables.
*   **Bütçe-Keşif (Budget-Exploration) Print Feature**: Print functionality for budget items with optimized table layouts.
*   **Project Detail Page**: Fetches and displays real project data from the API.
*   **Transactions Module - Advanced Filtering**: İş Grubu and Rayiç Grubu dual-filter system with real-time filtering of transactions, summaries, and Excel exports.
*   **Excel Export Functionality**: Comprehensive Excel export across all major modules (Transactions, Invoices, Projects, Hakediş) using xlsx library. Exports filtered data with Turkish locale formatting and appropriate column schemas.
*   **Invoices Module - Partial Payment Tracking**: Added "Ödenen" (Paid Amount) and "Kalan" (Remaining Amount) columns to invoice table, displaying partial payment status with color-coded formatting.
*   **Print Optimization**: Global print CSS with overflow-hidden, fixed table layouts, and 95% zoom to ensure all tables fit on A4 pages without scrollbars.
*   **Project Edit Flow**: Query parameter-based navigation from project detail page to projects page with auto-opening edit dialog.
*   **Multi-Contact Person Support**: Both Customers and Subcontractors modules support adding multiple contact persons per record. Features dynamic "Kişi Ekle" button to add contacts before saving, with full CRUD for name, phone, email, and title (Ünvan) fields. ContactCard component displays up to 3 contacts with collapsible view showing "+X kişi daha" for additional contacts.
*   **Taşeron/Tedarikçi Module**: Renamed from "Taşeronlar" to "Taşeron/Tedarikçi" to support both subcontractors and suppliers. Added type field (Taşeron/Tedarikçi) with tab-based filtering (Tümü, Taşeron, Tedarikçi).
*   **User Registration System**: Full user registration with fields for Ad Soyad (fullName), E-Posta (email), Şifre (password with visibility toggle), Şifre Tekrar (confirmPassword), Firma Adı (companyName - optional), Ülke (country), Şehir (city). Password visibility toggle (eye icon) on both login and registration forms. Backend validation with Zod schema, email uniqueness check, and password hashing.
*   **Proje Kayıt Modülü - Entegre Müşteri/Sözleşme**: Yeni proje oluşturma formunda müşteri ve sözleşme bilgileri doğrudan eklenebilir. Collapsible (açılır/kapanır) bölümlerle 3 mod: "Yok" (opsiyonel bırak), "Yeni Ekle" (inline form ile yeni kayıt oluştur), "Mevcut Seç" (dropdown ile mevcut kayıt seç). Oluşturulan müşteri ve sözleşme kayıtları otomatik olarak ilgili modüllerde görünür. Sözleşme başlangıç/bitiş tarihleri proje tarihlerinden otomatik alınır. Inline sözleşme oluşturmada dosya yükleme desteği (PDF, tarama vb.) - yüklenen dosyalar Dökümanlar modülüne "Sözleşme" kategorisinde otomatik eklenir.
*   **Sözleşme Modülü - Dosya Yükleme**: Sözleşme formuna dosya yükleme bölümü eklendi. Birden fazla dosya yüklenebilir, yüklenen dosyalar otomatik olarak Dökümanlar modülüne "Sözleşme" kategorisinde kaydedilir. Proje seçildiğinde sözleşme başlangıç/bitiş tarihleri proje tarihlerinden otomatik doldurulur.

### Enterprise Features (New)

*   **Gelir Modülü Yeniden Tasarımı**: Gelir işlemleri artık incomeKind (Avans/Hakediş/Teminat İadesi/Fiyat Farkı), paymentMethod (Nakit/Banka/Çek/Kredi Kartı), müşteri bağlantısı ve onaylı hakediş bağlantısı içeriyor. İş Grubu ve Rayiç Grubu sadece giderler için zorunlu.
*   **Sözleşme Yönetimi (Contract Management)**: contracts tablosu ile proje bazlı sözleşme yönetimi. Sözleşme numarası, türü (Ana Sözleşme/Alt Sözleşme/Ek Protokol/Tadilat), toplam bedel, avans oranı, teminat kesinti oranı, sözleşme maddeleri ve durum takibi (Taslak/Aktif/Tamamlandı/İptal).
*   **Ödeme Planları (Payment Plans)**: payment_plans tablosu ile gelir/gider bazlı planlanan ödemeler takvimi. Geciken ödeme uyarıları, planlanan vs gerçekleşen tutar karşılaştırması, sözleşme bağlantısı.
*   **Döküman Yönetimi (Document Management)**: documents tablosu ile proje bazlı dosya yönetimi. Kategori (Sözleşme/Proje/Hakediş/Fatura/Teknik Çizim/Fotoğraf/Rapor/Diğer), dosya URL, tür ve boyut bilgisi.

## External Dependencies

### Database

**Provider**: Neon (Serverless PostgreSQL)
**Integration**: `@neondatabase/serverless`, Drizzle ORM, `DATABASE_URL` environment variable.

### UI Component Libraries

**Core**: Radix UI primitives.
**Styling**: Tailwind CSS with custom design tokens, PostCSS, Class Variance Authority (CVA).

### Utility Libraries

*   **date-fns**: Date manipulation and formatting (Turkish locale support).
*   **wouter**: Lightweight routing.
*   **zod**: Schema validation.
*   **nanoid**: Secure random ID generation.
*   **cmdk**: Command palette component.
*   **xlsx**: Excel file generation for data export functionality.

### Session Storage

*   **connect-pg-simple**: PostgreSQL session store (production).
*   **memorystore**: In-memory session store (development).

### Development Tools

*   **Replit plugins**: For development experience enhancements.
*   **tsx**: TypeScript execution for dev server.
*   **esbuild**: Fast JavaScript bundler.

### E-posta Bildirimleri (Email Notifications)

*   **Resend Entegrasyonu**: Yeni kullanıcı kayıtlarında otomatik e-posta bildirimi. `RESEND_API_KEY` ve `ADMIN_NOTIFICATION_EMAIL` secret'ları ile yapılandırılmış.
*   **Bildirim Modülü**: `server/email.ts` dosyasında e-posta gönderme işlevleri. HTML formatında profesyonel bildirim şablonları.
*   **Yeni Kayıt Bildirimi**: Kullanıcı kayıt olduğunda admin'e detaylı bilgi içeren e-posta gönderilir (ad soyad, kullanıcı adı, e-posta, firma, konum, kayıt tarihi).

### Abonelik Yönetimi (Subscription Management)

*   **Banka Havalesi ile Ödeme**: Stripe yerine banka havalesi ile abonelik sistemi. Kullanıcılar plan seçip talep oluşturur, admin onaylar.
*   **Subscription Requests Tablosu**: `subscription_requests` tablosu ile talep takibi. Plan, periyot, tutar, durum ve admin notları.
*   **Kullanıcı Akışı**:
    1. Fiyatlandırma sayfasından plan seçilir (/abonelik)
    2. Aylık/Yıllık periyot seçilir
    3. Banka havale bilgileri görüntülenir (IBAN, hesap sahibi)
    4. Talep oluşturulur, kullanıcı havale yapar
    5. Admin onayladığında kullanıcı subscriber olur
*   **Admin Akışı**: Yönetim panelinde "Abonelik Talepleri" sekmesi. Bekleyen talepleri onaylama/reddetme, admin notu ekleme.
*   **Aboneliğim Sayfası** (/aboneligim): Mevcut abonelik durumu, bekleyen talepler ve talep geçmişi.
*   **Banka Bilgileri**: `client/src/pages/pricing.tsx` ve `my-subscription.tsx` içinde tanımlı.
*   **Plan Tipleri**: starter (499 TL/ay), pro (1499 TL/ay), enterprise (özel fiyat).

### Demo Kullanıcı Limitleri

*   **Limit Yapılandırması**: `shared/demoLimits.ts` dosyasında merkezi limit konfigürasyonu.
*   **Modül Limitleri**:
    - Projeler, Müşteriler, Taşeronlar, Sözleşmeler, Hakediş, Görevler: 1 adet
    - Gelir/Gider, Faturalar: 10 adet
    - Bütçe Kalemleri, Şantiye Günlüğü, Puantaj: 5 adet (proje başına)
    - Dökümanlar, Ödeme Planları: 5 adet
*   **Limit Kontrolü**: Tüm POST endpoint'lerinde demo kullanıcıları için otomatik limit kontrolü. Limit aşıldığında kullanıcıya abonelik yükseltme yönlendirmesi yapılır.
*   **Frontend Bileşeni**: `client/src/components/demo-limit-alert.tsx` - Limit uyarısı ve yükseltme butonu.

### Çoklu Kullanıcı ve Organizasyon Yönetimi (Multi-User Organization Management)

*   **Organizasyon (Firma) Tablosu**: `organizations` tablosu ile firma yönetimi. Firma adı, plan tipi (pro/enterprise), maksimum kullanıcı sayısı, owner.
*   **Organizasyon Üyeleri**: `organization_members` tablosu ile üyelik yönetimi. Her üyeye 5 önceden tanımlı rolden biri atanır.
*   **Önceden Tanımlı Roller**:
    - Firma Yöneticisi (owner): Tüm yetkiler
    - Proje Müdürü (project_manager): Proje yönetimi, sözleşmeler, hakediş
    - Şantiye Şefi (site_supervisor): Şantiye günlüğü, puantaj, görevler
    - Muhasebeci (accountant): Mali işlemler, faturalar, ödemeler
    - Saha Personeli (field_staff): Sadece şantiye ve puantaj giriş yetkisi
*   **Rol İzin Matrisi**: `shared/schema.ts` içinde `defaultRolePermissions` objesi. 14 modül için view/create/edit/delete izinleri tanımlı.
*   **Davet Sistemi**: `invitations` tablosu ile e-posta bazlı davet. Token ile 7 gün geçerli. Resend ile davet e-postası gönderimi.
*   **Takım Yönetimi Sayfası** (/takim): Üye listesi, rol değiştirme, üye çıkarma, davet gönderme.
*   **Enterprise Talepleri**: Kurumsal plan için iletişim talep sistemi. Admin panelinde Enterprise sekmesi ile takip.
*   **Güvenlik Kontrolleri**: E-posta eşleşme kontrolü, organizasyon sınır kontrolü, owner koruma.

## TODO / Future Enhancements

### Organizasyon Bazlı Veri İzolasyonu
- Şu an rol tabanlı yetkilendirme aktif, ancak organizasyon bazlı veri filtreleme henüz uygulanmadı
- Gelecekte tüm modüllere (projeler, işlemler, faturalar vb.) organizationId eklenebilir
- Bu sayede farklı organizasyonların verileri birbirinden tamamen izole edilebilir

### Şifre Sıfırlama (Password Reset) - E-posta Entegrasyonu
- Şu an "Şifremi Unuttum" linki sadece admin iletişim bilgilerini gösteriyor
- Resend entegrasyonu ile otomatik e-posta ile şifre sıfırlama eklenebilir
- Gerekli adımlar:
  1. `passwordResetTokens` tablosu oluşturulacak
  2. `/api/auth/forgot-password` ve `/api/auth/reset-password` endpoint'leri eklenecek
  3. Şifre sıfırlama sayfası oluşturulacak