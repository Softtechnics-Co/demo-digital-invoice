import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import connectDB from "./config/db.js";
import authRoutes from "./routes/auth.js";
import invoiceRoutes from "./routes/invoices.js";
import companyRoutes from "./routes/company.js";
import siteRoutes from "./routes/sites.js";
import storeRoutes from "./routes/stores.js";
import customerRoutes from "./routes/customers.js";
import salesTaxSlabRoutes from "./routes/salesTaxSlabs.js";
import categoryRoutes from "./routes/categories.js";
import inventoryRoutes from "./routes/inventory.js";
import dashboardRoutes from "./routes/dashboard.js";
import reportRoutes from "./routes/reports.js";
import supplierRoutes from "./routes/suppliers.js";
import purchaseInvoiceRoutes from "./routes/purchaseInvoices.js";
import userRoutes from "./routes/users.js";
import auditRoutes from "./routes/audit.js";

const app = express();

// Behind Vercel / a reverse proxy, to get the real client IP (required for rate limiting)
app.set("trust proxy", 1);

app.disable("x-powered-by");
app.use(helmet());

// Remove the trailing slash so the origin matches (https://x.vercel.app/ != https://x.vercel.app)
const allowedOrigins = (process.env.FRONTEND_URL || "https://demo-digital-invoice-ymle.vercel.app")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
// Higher limit than the 100kb default — category/inventory/company images
// are sent as base64 data URLs in the JSON body.
app.use(express.json({ limit: "8mb" }));
app.use(cookieParser());

// Health check — works without the DB
app.get("/", (req, res) => res.json({ success: true, message: "Digital Invoice API running" }));

// Connect to the DB before every /api request (cached) — required for serverless
app.use("/api", async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error("MongoDB connection error:", err.message);
    res.status(500).json({ success: false, error: "Database connection failed" });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/company", companyRoutes);
app.use("/api/sites", siteRoutes);
app.use("/api/stores", storeRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/sales-tax-slabs", salesTaxSlabRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use("/api/purchase-invoices", purchaseInvoiceRoutes);
app.use("/api/users", userRoutes);
app.use("/api/audit", auditRoutes);

// 404
app.use((req, res) => {
  res.status(404).json({ success: false, error: "Route not found" });
});

// Central error handler — stack / internal messages are not sent to the client
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).json({ success: false, error: "Server error" });
});

// Local development: normal server. We do not listen on Vercel.
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;
  connectDB()
    .then(() => app.listen(PORT, () => console.log(`Digital Invoice API listening on port ${PORT}`)))
    .catch((err) => {
      console.error("MongoDB connection error:", err.message);
      process.exit(1);
    });
}

// Vercel serverless entry
export default app;
