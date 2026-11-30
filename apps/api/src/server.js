import {startTripAutoApprovalWorker} from './services/tripAutoApproval.js';
import "dotenv/config";
import {startNotificationOutboxWorker} from "./services/notificationOutbox.js";
import {deliverNotificationJob} from "./services/notificationService.js";
import { startBookingQuoteCleanup } from "./services/bookingQuotes.js";
import { startCommissionInvoiceReminder } from "./services/commissionInvoiceTracking.js";
import { sendAdminPushNotification as sendInvoiceAdminPush } from "./services/notificationService.js";
import tripCallRoutes, {sweepTripCalls,deliverTripCallInvites} from './routes/tripCalls.js';
import tripChatRoutes from "./routes/tripChat.js";
import { deliverChatPush } from "./services/tripChatService.js";
import { userSessions, pushSessionKey } from './services/userSessions.js';
import { startQuoteHistoryCleanup } from "./services/quoteHistoryService.js";
import { verifyAdminSession as verifyAdminJwtToken } from './services/adminSessions.js';
// Path: goviet247/apps/api/src/server.js
import express from "express";
import cors from "cors";
import partnerRoutes from "./routes/partners.js";
import helmet from "helmet";
import morgan from "morgan";
import http from "http";
import path from "path";
import { Server as SocketIOServer } from "socket.io";
import { prisma } from "./utils/db.js";

import authRoutes from "./routes/auth.js";
import driverAuthRoutes from "./routes/driverAuth.js";
import tripRoutes from "./routes/trips.js";
import deviceRoutes from "./routes/devices.js";
import tripPublicRoutes from "./routes/tripPublicRoutes.js";
import systemPublicRoutes from "./routes/systemPublicRoutes.js";
import adminRoutes from "./routes/admin.js";
import feedbackRoutes from "./routes/feedback.js";
import { initPendingWatcher } from "./services/pendingWatcher.js";
import adminAuthRoutes from "./routes/adminAuth.js";
import adminCustomersRoutes from "./routes/adminCustomers.js";
import pricingRoutes from "./routes/pricing.js";
import publicConfigRoutes from "./routes/publicConfig.js";
import driverDocumentsRoutes from "./routes/driverDocuments.js";
import driverProfileRoutes from "./routes/driverProfile.js";
import uploadRoutes from "./routes/upload.js";
import mapsRoutes from "./routes/maps.js";
import seoPublicRoutes from "./routes/seoPublicRoutes.js";

import { regionalPricingVisibility } from "./middleware/regionalPricingVisibility.js";

startBookingQuoteCleanup();
startNotificationOutboxWorker(deliverNotificationJob);
const app = express();
const trustProxy = process.env.TRUST_PROXY;
app.set("trust proxy", trustProxy === "false" ? false : trustProxy === "true" ? 1 : trustProxy || "loopback");

// ✅ Tắt ETag để tránh 304 (admin list cần luôn fresh)
app.set("etag", false);

// --- Parse allowed origins từ .env ---
const allowedOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

console.log("[CORS] allowedOrigins =", allowedOrigins);

// --- CORS config dùng chung cho REST + Socket.IO ---
const corsOptions = {
  origin(origin, callback) {
    if (!origin) {
      return callback(null, true);
    }

    // Dev fallback: nếu không cấu hình gì thì cho hết
    if (allowedOrigins.length === 0) {
      return callback(null, true);
    }

    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    console.log("[CORS] Blocked origin:", origin);
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-App-Version",
    "x-app-version",
    "Accept",
    "X-Session-Mode",
    "X-Driver-Client",
  ],
};

// --- Middlewares ---
app.use("/api/partners/company", express.json({limit:"3mb"}));
app.use("/api/admin/driver-rules", express.json({ limit: "2mb" }));
app.use(express.json());
app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

app.use(
  helmet({
    crossOriginResourcePolicy: false,
  }),
);

app.use(morgan("dev"));

// --- Serve file uploads local ---
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

// --- Health check ---
app.get("/health", (req, res) => {
  res.json({ ok: true, service: "GoViet247 API" });
});

app.get("/", (req, res) => {
  return res.json({
    service: "GoViet247 API",
    status: "OK",
  });
});

// Keep regional pricing details within authenticated admin routes.
app.use(regionalPricingVisibility);

// --- REST routes ---
app.use("/api/partners", partnerRoutes);
app.use("/api/trip-chat", tripChatRoutes);
app.use("/api/trip-calls", tripCallRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/driver-auth", driverAuthRoutes);
app.use("/api/driver/documents", driverDocumentsRoutes);
app.use("/api/driver/profile", driverProfileRoutes);
app.use("/api/trips", tripRoutes);
app.use("/api/devices", deviceRoutes);
app.use("/api/feedbacks", feedbackRoutes);
app.use("/api/public/trips", tripPublicRoutes);
app.use("/api/public", publicConfigRoutes);
app.use("/api/public", systemPublicRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/admin/auth", adminAuthRoutes);
app.use("/api/admin/customers", adminCustomersRoutes);
app.use("/api/pricing", pricingRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/maps", mapsRoutes);
app.use("/api/public", seoPublicRoutes);

// --- Tạo HTTP server & gắn Socket.IO ---
const server = http.createServer(app);

// Khởi tạo Socket.IO
const io = new SocketIOServer(server, {
  cors: {
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      console.log("[Socket CORS] Blocked origin:", origin);
      return callback(new Error(`Socket CORS blocked for origin: ${origin}`));
    },
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// Lưu `io` vào app để controllers/routes dùng lại
app.set("io", io);
startTripAutoApprovalWorker(io);

// Map để lưu thông tin socket của tài xế / rider
const driverSockets = new Map(); // socket.id -> { userId }
const riderSockets = new Map(); // socket.id -> { userId }

// Never trust registration payload IDs or roles.
io.use(async (socket, next) => {
  const token = socket.handshake.auth?.token || String(socket.handshake.headers.authorization || '').replace(/^Bearer /, '');
  if (!token) return next(new Error('AUTH_REQUIRED'));
  try {
    try {
      const admin = await verifyAdminJwtToken(token);
      if (['ADMIN', 'STAFF'].includes(admin.role)) { socket.data.admin = admin; socket.data.adminToken = token; return next(); }
    } catch { /* user token uses a different signing key */ }
    const user = await userSessions.verify(token);
    const userId = user.id || user.uid;
    socket.data.userId = userId;
    socket.data.pushSessionId = pushSessionKey(token, user);
    socket.join(`session:${socket.data.pushSessionId}`);
    const driver = await prisma.driverProfile.findUnique({ where: { userId } });
    if (driver?.status === "VERIFIED" && (!user.appRole || user.appRole === "DRIVER")) socket.data.driverId = userId;
    return next();
  } catch { return next(new Error('AUTH_INVALID')); }
});

// Lắng nghe kết nối Socket.IO
io.on("connection", (socket) => {
  if (socket.data.adminToken) {
    let checking = false;
    const check = setInterval(async () => {
      if (checking) return;
      checking = true;
      try { await verifyAdminJwtToken(socket.data.adminToken); }
      catch { socket.disconnect(true); }
      finally { checking = false; }
    }, 30000);
    check.unref?.();
    socket.once('disconnect', () => clearInterval(check));
  }

  console.log("[Socket] Client connected:", socket.id);

  socket.on('registerAdmin', () => {
    if (socket.data.admin) socket.join('admins');
  });
  socket.on('registerDriver', () => {
    if (!socket.data.driverId) return;
    const userId = socket.data.driverId;
    driverSockets.set(socket.id, { userId });
    socket.join('drivers');
    socket.join(`driver:${userId}`);
  });
  socket.on('registerRider', () => {
    if (!socket.data.userId) return;
    const userId = socket.data.userId;
    riderSockets.set(socket.id, { userId });
    socket.join('riders');
    socket.join(`rider:${userId}`);
  });

  socket.on("disconnect", () => {
    console.log("[Socket] Client disconnected:", socket.id);
    driverSockets.delete(socket.id);
    riderSockets.delete(socket.id);
  });
});

// Optional quote analytics are removed in bounded batches after 90 days.
startQuoteHistoryCleanup();

// Pending watcher
startCommissionInvoiceReminder({db:prisma,io,notify:sendInvoiceAdminPush});
const watcher = initPendingWatcher({ io, prisma });
watcher.runOnce();

const port = process.env.PORT || process.env.API_PORT || 5050;
server.listen(port, () => {
  console.log(`[API] chạy ở http://localhost:${port}`);
});

const callRecoveryTimer=setInterval(() => { void sweepTripCalls(); }, 5000);
callRecoveryTimer.unref();
const callInviteTimer=setInterval(() => { void deliverTripCallInvites(); }, 2000);
callInviteTimer.unref();
const chatDeliveryTimer=setInterval(() => { void deliverChatPush(); }, 5000);
chatDeliveryTimer.unref();
