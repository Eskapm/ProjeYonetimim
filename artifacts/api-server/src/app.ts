import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import { logger } from "./lib/logger";
import { registerRoutes } from "./legacy-routes";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
// İzin verilen origin listesi: prod/staging domain'leri env'den, dev için localhost
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://localhost:5173,http://localhost:3000")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

// Replit preview/dev domain'leri için regex (*.replit.dev, *.picard.replit.dev, *.expo.picard.replit.dev vb.)
const replitOriginPattern = /^https?:\/\/([a-zA-Z0-9-]+\.)+replit\.dev(:\d+)?$/;

app.use(cors({
  origin: (origin, callback) => {
    // origin yoksa (mobil app, curl, server-to-server) izin ver
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    // Replit geliştirme ortamı domain'lerine izin ver
    if (replitOriginPattern.test(origin)) return callback(null, true);
    callback(new Error(`CORS: ${origin} adresine izin verilmiyor`));
  },
  credentials: true,
  allowedHeaders: ["Content-Type", "Authorization", "X-Auth-Token"],
  exposedHeaders: ["Set-Cookie"],
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

registerRoutes(app);

export default app;
