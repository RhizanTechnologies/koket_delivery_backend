// app.ts
import express from "express";
import cors from "cors";
import session from "express-session";
import swaggerUi from "swagger-ui-express";
import { errorHandler } from "./core/middlewares/error-handler.middleware";
import { HttpError } from "./core/errors/HttpError";
import routes from "./routes/v1";
import openApiDocument from "./docs/openapi";
import path from "path";
import os from "os";
import { connectDB } from "./database/models";
import { authService } from "./modules/auth/services/auth.service";
import { Env } from "./config/env";

function testAuthMiddleware(req: any, res: any, next: any) {
  const testUserId = req.header("x-test-user-id");
  if (testUserId) {
    req.user = { id: testUserId, role: "customer" };
  }
  next();
}

const app = express();
app.set("trust proxy", 1);

const defaultOrigins = [
  "https://koket-bakery.com",
  "https://www.koket-bakery.com",
  "http://localhost:3000",
  "http://127.0.0.1:5173",
  "http://localhost:5173",
  "http://localhost:5001",
  "http://backend.koket-bakery.com",
  "https://backend.koket-bakery.com",
];

const envOrigins = [
  ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",") : []),
  ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : []),
]
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

const allowedOrigins = Array.from(new Set([...defaultOrigins, ...envOrigins]));

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/$/, "");
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      if (
        process.env.ALLOW_VERCEL_PREVIEWS !== "false" &&
        /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized)
      ) {
        return callback(null, true);
      }
      return callback(new Error(`CORS policy does not allow origin: ${origin}`));
    },
    credentials: true,
  })
);

const isProd = process.env.NODE_ENV === "production";

app.use(
  session({
    secret:
      process.env.SESSION_SECRET ||
      process.env.JWT_SECRET ||
      "koket-session-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      maxAge: 1000 * 60 * 15,
    },
  })
);

app.use(express.json());

const uploadsPath = process.env.VERCEL
  ? path.join(os.tmpdir(), "uploads")
  : "uploads";
app.use("/uploads", express.static(uploadsPath));
if (process.env.VERCEL) {
  app.use("/uploads", express.static("uploads"));
}
app.use(express.static(path.join(__dirname, "public")));

if (process.env.NODE_ENV === "test") {
  app.use(testAuthMiddleware);
}

let adminEnsured = false;
app.use("/api/v1", async (req, res, next) => {
  if (process.env.NODE_ENV === "test") {
    return next();
  }
  try {
    await connectDB();
    if (!adminEnsured) {
      await authService.createAdmin(
        Env.ADMIN_NAME,
        Env.ADMIN_EMAIL,
        Env.ADMIN_PASSWORD,
        Env.ADMIN_PHONE_NUMBER
      );
      adminEnsured = true;
    }
    next();
  } catch (err) {
    next(err);
  }
});

app.use("/api/v1", routes);
try {
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));
} catch (err) {
  const e: any = err;
  console.warn("Swagger UI not available:", e?.message || e);
}
app.get("/", (req, res) => {
  res.send("API is running...");
});

app.use((req, res, next) => {
  next(new HttpError(404, `Not Found - ${req.originalUrl}`));
});
app.use(errorHandler);

export default app;
