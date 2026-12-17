# Eska Yapı Windows Masaüstü Uygulaması

Bu klasör, Eska Yapı Proje Yönetim Sistemi için Windows bilgisayara kurulabilen bağımsız masaüstü uygulamasını (`.exe`) içerir.

## Özellikler

- Tarayıcı açmadan kendi penceresinde çalışan Eska Yapı masaüstü programı
- Canlı Eska Yapı sunucusu ve veritabanıyla anlık senkronizasyon (`https://eskaprojeyonetimi.replit.app`)
- Kalıcı giriş oturumu (program kapatılıp açıldığında oturum korunur)
- Pencere konumu ve boyutunu hatırlama
- Belge indirme desteği ve harici bağlantıları varsayılan tarayıcıda açma
- İnternet kesildiğinde Türkçe yeniden bağlanma ekranı

## Windows Kurulum Dosyasını (.exe) İndirme (GitHub Actions)

1. Projenin GitHub deposunda **Actions** sekmesini açın.
2. Soldaki listeden **Build Windows Desktop Installer** iş akışını seçin.
3. Sağ üstteki **Run workflow** düğmesine tıklayıp çalıştırın (veya `desktop/` değiştiğinde otomatik çalışır).
4. İşlem tamamlandığında sayfanın altındaki **Artifacts** bölümünden **Eska-Yapi-Windows-Installer** paketini indirin.
5. Paketin içinden iki dosya çıkar:
   - `Eska-Yapi-nsis-1.0.0.exe`: Klasik Windows kurulum sihirbazı (masaüstü ve Başlat menüsü kısayolu oluşturur).
   - `Eska-Yapi-portable-1.0.0.exe`: Kurulum gerektirmeyen taşınabilir sürüm (çift tıklayıp doğrudan açabilirsiniz).

> **Not (Windows SmartScreen):** İlk sürümde ücretli Windows kod imzalama sertifikası bulunmadığı için Windows ilk açılışta güvenlik uyarısı gösterebilir. Bu durumda **Ek bilgi** → **Yine de çalıştır** seçeneğini tıklayın.

## Windows Bilgisayarda Yerel Derleme

Node.js 20+ kurulu bir Windows bilgisayarda doğrudan derlemek için:

```bash
cd desktop
npm install
npm run dist:win
```

Üretilen `.exe` dosyaları `desktop/release/` klasörüne kaydedilir.
