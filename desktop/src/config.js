"use strict";

const DEFAULT_APP_URL = "https://eskaprojeyonetimi.replit.app";
const APP_TITLE = "Eska Yapı - Proje Yönetim Sistemi";
const PARTITION = "persist:eska-yapi";

function getAppUrl() {
  const override = process.env.ESKA_DESKTOP_URL;
  if (!override) return DEFAULT_APP_URL;

  try {
    const parsed = new URL(override);
    const isHttps = parsed.protocol === "https:";
    const isLocalHttp =
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
    if (isHttps || isLocalHttp) {
      return parsed.toString().replace(/\/+$/, "");
    }
  } catch {
    // Invalid override URL; fall back to default production URL.
  }

  return DEFAULT_APP_URL;
}

function isAppOrigin(targetUrl, appUrl) {
  try {
    return new URL(targetUrl).origin === new URL(appUrl).origin;
  } catch {
    return false;
  }
}

function isDocumentDownloadUrl(targetUrl, appUrl) {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.origin !== new URL(appUrl).origin) return false;
    return /^\/api\/documents\/[^/]+\/download\/?$/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

function isSafeExternalUrl(targetUrl) {
  try {
    const parsed = new URL(targetUrl);
    return (
      parsed.protocol === "https:" ||
      parsed.protocol === "http:" ||
      parsed.protocol === "mailto:" ||
      parsed.protocol === "tel:"
    );
  } catch {
    return false;
  }
}

module.exports = {
  DEFAULT_APP_URL,
  APP_TITLE,
  PARTITION,
  getAppUrl,
  isAppOrigin,
  isDocumentDownloadUrl,
  isSafeExternalUrl,
};
