import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { initializeDatabase } from "./database.js";
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/users.js";
import financialYearRoutes from "./routes/financial-years.js";
import groupHierarchyRoutes from "./routes/group-hierarchy.js";
import voucherRoutes from "./routes/vouchers.js";
import transactionRoutes from "./routes/transactions.js";
import reportRoutes from "./routes/reports.js";
import companyRoutes from "./routes/company.js";
import legerRoutes from "./routes/ledgers.js";
import auditLogRoutes from "./routes/audit-log.js";
import ifrsReports from "./routes/ifrsReports.js";

// Get __dirname in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Initialize database
await initializeDatabase();

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/financial-years", financialYearRoutes);
app.use("/api/group-hierarchy", groupHierarchyRoutes);
app.use("/api/vouchers", voucherRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/company", companyRoutes);
app.use("/api/ledgers", legerRoutes);
app.use("/api/audit-log", auditLogRoutes);
app.use("/api/ifrs-reports", ifrsReports);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
