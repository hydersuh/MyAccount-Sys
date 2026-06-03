import express from "express";
import { getDb } from "../database.js";
import { authenticateToken } from "../middleware/auth.js";
import { body, validationResult } from "express-validator";
import multer from "multer";
import path from "path";
import fs from "fs";

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = "./uploads";
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, "logo-" + uniqueSuffix + path.extname(file.originalname));
  },
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Invalid file type. Only JPEG, PNG, GIF, WEBP are allowed."));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
});

// Get company settings
router.get("/settings", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    let settings = await db.get(`
            SELECT * FROM CompanySettings WHERE IsActive = 1
        `);

    // If no settings exist, create default
    if (!settings) {
      const result = await db.run(
        `
                INSERT INTO CompanySettings (
                    CompanyName, LegalName, Country, CurrencyCode, 
                    CurrencySymbol, Language, Timezone, DateFormat,
                    InvoicePrefix, InvoiceStartingNumber, IsActive
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
            `,
        [
          "My Company",
          "My Company Pvt Ltd",
          "India",
          "INR",
          "₹",
          "en",
          "Asia/Kolkata",
          "DD/MM/YYYY",
          "INV",
          1,
        ],
      );

      settings = await db.get(
        `
                SELECT * FROM CompanySettings WHERE CompanyID = ?
            `,
        [result.lastID],
      );
    }

    // Add logo URL
    if (settings.Logo) {
      settings.LogoUrl = `/uploads/${settings.Logo}`;
    }

    res.json(settings);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Update company settings
router.put(
  "/settings",
  authenticateToken,
  [
    body("CompanyName").optional().notEmpty().trim(),
    body("Email").optional().isEmail().normalizeEmail(),
    body("Phone").optional().trim(),
    body("CurrencyCode").optional().isLength({ min: 3, max: 3 }),
    body("Country").optional().trim(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = await getDb();
    const updates = [];
    const values = [];

    const allowedFields = [
      "CompanyName",
      "LegalName",
      "RegistrationNumber",
      "TaxID",
      "GSTIN",
      "PAN",
      "CIN",
      "AddressLine1",
      "AddressLine2",
      "City",
      "State",
      "PostalCode",
      "Country",
      "Phone",
      "Mobile",
      "Email",
      "Website",
      "FinancialYearStart",
      "FinancialYearEnd",
      "CurrencyCode",
      "CurrencySymbol",
      "Language",
      "Timezone",
      "DateFormat",
      "InvoicePrefix",
      "InvoiceStartingNumber",
      "TermsAndConditions",
      "BankName",
      "BankAccountNumber",
      "BankIFSC",
      "BankBranch",
      "UPIVPA",
      "FooterText",
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates.push(`${field} = ?`);
        values.push(req.body[field]);
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }

    updates.push("UpdatedAt = CURRENT_TIMESTAMP");
    updates.push("UpdatedBy = ?");
    values.push(req.user.userId);

    try {
      const currentSettings = await db.get(`
            SELECT CompanyID FROM CompanySettings WHERE IsActive = 1
        `);

      if (currentSettings) {
        await db.run(
          `
                UPDATE CompanySettings 
                SET ${updates.join(", ")}
                WHERE CompanyID = ?
            `,
          [...values, currentSettings.CompanyID],
        );
      } else {
        updates.push("IsActive = 1");
        values.push(1);
        await db.run(
          `
                INSERT INTO CompanySettings (${allowedFields.filter((f) => req.body[f] !== undefined).join(", ")})
                VALUES (${allowedFields
                  .filter((f) => req.body[f] !== undefined)
                  .map(() => "?")
                  .join(", ")})
            `,
          values,
        );
      }

      await db.run(
        `
            INSERT INTO AuditLog (UserID, Action, TableName, NewValue)
            VALUES (?, 'UPDATE', 'CompanySettings', ?)
        `,
        [req.user.userId, JSON.stringify(req.body)],
      );

      res.json({ message: "Company settings updated successfully" });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Upload company logo
router.post(
  "/upload-logo",
  authenticateToken,
  upload.single("logo"),
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const db = await getDb();
    try {
      const logoPath = req.file.filename;

      const currentSettings = await db.get(`
            SELECT CompanyID, Logo FROM CompanySettings WHERE IsActive = 1
        `);

      // Delete old logo if exists
      if (currentSettings?.Logo) {
        const oldLogoPath = path.join("./uploads", currentSettings.Logo);
        if (fs.existsSync(oldLogoPath)) {
          fs.unlinkSync(oldLogoPath);
        }
      }

      if (currentSettings) {
        await db.run(
          `
                UPDATE CompanySettings 
                SET Logo = ?, UpdatedAt = CURRENT_TIMESTAMP, UpdatedBy = ?
                WHERE CompanyID = ?
            `,
          [logoPath, req.user.userId, currentSettings.CompanyID],
        );
      } else {
        await db.run(
          `
                INSERT INTO CompanySettings (Logo, IsActive, UpdatedBy)
                VALUES (?, 1, ?)
            `,
          [logoPath, req.user.userId],
        );
      }

      res.json({
        message: "Logo uploaded successfully",
        logoUrl: `/uploads/${logoPath}`,
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Get company info for public reports (no auth required for invoice printing)
router.get("/public-info", async (req, res) => {
  const db = await getDb();
  try {
    const settings = await db.get(`
            SELECT 
                CompanyName, LegalName, RegistrationNumber, TaxID, GSTIN,
                AddressLine1, AddressLine2, City, State, PostalCode, Country,
                Phone, Mobile, Email, Website, CurrencyCode, CurrencySymbol,
                InvoicePrefix, TermsAndConditions, BankName, BankAccountNumber,
                BankIFSC, BankBranch, UPIVPA, FooterText, Logo
            FROM CompanySettings WHERE IsActive = 1
        `);

    if (settings?.Logo) {
      settings.LogoUrl = `/uploads/${settings.Logo}`;
    }

    res.json(settings || {});
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get tax settings (GST, PAN, etc.)
router.get("/tax-settings", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const taxSettings = await db.get(`
            SELECT 
                CompanyID, GSTIN, PAN, TaxID, RegistrationNumber, CIN,
                FinancialYearStart, FinancialYearEnd
            FROM CompanySettings WHERE IsActive = 1
        `);
    res.json(taxSettings || {});
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get bank details
router.get("/bank-details", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const bankDetails = await db.get(`
            SELECT 
                BankName, BankAccountNumber, BankIFSC, BankBranch, UPIVPA
            FROM CompanySettings WHERE IsActive = 1
        `);
    res.json(bankDetails || {});
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get invoice settings
router.get("/invoice-settings", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const invoiceSettings = await db.get(`
            SELECT 
                InvoicePrefix, InvoiceStartingNumber, TermsAndConditions, FooterText,
                CurrencyCode, CurrencySymbol, DateFormat
            FROM CompanySettings WHERE IsActive = 1
        `);
    res.json(invoiceSettings || {});
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
