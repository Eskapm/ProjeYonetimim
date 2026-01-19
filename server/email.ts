import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export interface NewRegistrationEmailData {
  fullName: string;
  username: string;
  email: string;
  companyName?: string | null;
  country: string;
  city: string;
  registeredAt: Date;
}

export async function sendNewRegistrationNotification(data: NewRegistrationEmailData): Promise<boolean> {
  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL;
  
  if (!adminEmail || !process.env.RESEND_API_KEY) {
    console.log("[EMAIL] E-posta ayarları eksik, bildirim gönderilemedi.");
    return false;
  }

  const formattedDate = new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "full",
    timeStyle: "medium",
  }).format(data.registeredAt);

  try {
    const { error } = await resend.emails.send({
      from: "Eska Yapı <onboarding@resend.dev>",
      to: adminEmail,
      subject: `Yeni Kayıt: ${data.fullName}`,
      html: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8f9fa;">
          <div style="background-color: #1a365d; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
            <h1 style="margin: 0; font-size: 24px;">🏗️ Eska Yapı - Yeni Kayıt Bildirimi</h1>
          </div>
          
          <div style="background-color: white; padding: 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            <h2 style="color: #2d3748; margin-top: 0;">Yeni Kullanıcı Kaydı</h2>
            
            <table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
              <tr>
                <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; font-weight: bold; color: #4a5568; width: 140px;">Ad Soyad:</td>
                <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; color: #2d3748;">${data.fullName}</td>
              </tr>
              <tr>
                <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; font-weight: bold; color: #4a5568;">Kullanıcı Adı:</td>
                <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; color: #2d3748;">${data.username}</td>
              </tr>
              <tr>
                <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; font-weight: bold; color: #4a5568;">E-posta:</td>
                <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; color: #2d3748;">${data.email}</td>
              </tr>
              ${data.companyName ? `
              <tr>
                <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; font-weight: bold; color: #4a5568;">Firma Adı:</td>
                <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; color: #2d3748;">${data.companyName}</td>
              </tr>
              ` : ""}
              <tr>
                <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; font-weight: bold; color: #4a5568;">Ülke:</td>
                <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; color: #2d3748;">${data.country}</td>
              </tr>
              <tr>
                <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; font-weight: bold; color: #4a5568;">Şehir:</td>
                <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; color: #2d3748;">${data.city}</td>
              </tr>
              <tr>
                <td style="padding: 12px; font-weight: bold; color: #4a5568;">Kayıt Tarihi:</td>
                <td style="padding: 12px; color: #2d3748;">${formattedDate}</td>
              </tr>
            </table>
            
            <div style="margin-top: 30px; padding: 15px; background-color: #edf2f7; border-radius: 6px;">
              <p style="margin: 0; color: #4a5568; font-size: 14px;">
                Bu kullanıcı şu anda <strong>Demo</strong> planında. Admin panelinden abonelik planını güncelleyebilirsiniz.
              </p>
            </div>
          </div>
          
          <div style="text-align: center; margin-top: 20px; color: #718096; font-size: 12px;">
            <p>Bu e-posta Eska Yapı Proje Yönetim Sistemi tarafından otomatik olarak gönderilmiştir.</p>
          </div>
        </div>
      `,
    });

    if (error) {
      console.error("[EMAIL] E-posta gönderme hatası:", error);
      return false;
    }

    console.log(`[EMAIL] Yeni kayıt bildirimi gönderildi: ${data.email}`);
    return true;
  } catch (error) {
    console.error("[EMAIL] E-posta gönderme hatası:", error);
    return false;
  }
}
