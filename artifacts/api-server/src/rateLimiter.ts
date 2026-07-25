import type { Request, Response, NextFunction } from "express";

// Not: Bu basit in-memory limiter tek instance'lık deploymentlar için yeterlidir.
// Birden fazla instance (yatay ölçekleme) kullanılıyorsa Redis tabanlı bir çözüme
// (örn. rate-limiter-flexible + Redis) geçilmesi önerilir.

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

// Bellek şişmesini önlemek için periyodik temizlik
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.resetAt < now) buckets.delete(key);
  }
}, 5 * 60 * 1000).unref();

interface RateLimitOptions {
  windowMs: number;
  max: number;
  message?: string;
  keyPrefix: string;
}

export function rateLimit(options: RateLimitOptions) {
  const { windowMs, max, keyPrefix } = options;
  const message = options.message || "Çok fazla istek gönderdiniz. Lütfen daha sonra tekrar deneyin.";

  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt < now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;

    if (bucket.count > max) {
      const retryAfterSec = Math.ceil((bucket.resetAt - now) / 1000);
      res.setHeader("Retry-After", String(retryAfterSec));
      return res.status(429).json({ message });
    }

    next();
  };
}

// Login/register gibi kimlik doğrulama uçları için: 15 dakikada IP başına 20 istek
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyPrefix: "auth",
  message: "Çok fazla deneme yaptınız. 15 dakika sonra tekrar deneyin.",
});

// Şifre sıfırlama gibi daha hassas uçlar için: saatte IP başına 5 istek
export const sensitiveRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  keyPrefix: "sensitive",
  message: "Çok fazla istek gönderdiniz. 1 saat sonra tekrar deneyin.",
});
