import express from "express";
import { getDb } from "../database.js";
import { authenticateToken } from "../middleware/auth.js";
import { body, validationResult, query } from "express-validator";

const router = express.Router();

// ==================== LEDGER MANAGEMENT ====================

// Get all active ledgers
router.get("/ledger", authenticateToken, async (req, res) => {
  const db = await getDb();

  try {
    const ledgers = await db.all(`
      SELECT LedgerID, LedgerCode, LedgerName, BalanceType, OpeningBalance 
      FROM Ledgers 
      WHERE IsActive = 1 
      ORDER BY LedgerCode
    `);

    res.json(ledgers);
  } catch (error) {
    console.error("Error fetching ledgers:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get single ledger by ID
router.get("/ledger/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { id } = req.params;

  try {
    const ledger = await db.get(
      "SELECT LedgerID, LedgerCode, LedgerName, BalanceType, OpeningBalance FROM Ledgers WHERE LedgerID = ? AND IsActive = 1",
      [id],
    );

    if (!ledger) {
      return res.status(404).json({ error: "Ledger not found" });
    }

    res.json(ledger);
  } catch (error) {
    console.error("Error fetching ledger:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// ==================== VOUCHER TYPES MANAGEMENT ====================

// Get all voucher types
router.get("/types", authenticateToken, async (req, res) => {
  const db = await getDb();

  try {
    const voucherTypes = await db.all(`
      SELECT * FROM VoucherTypes 
      WHERE IsActive = 1 
      ORDER BY VoucherName
    `);

    res.json(voucherTypes);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get voucher type by ID
router.get("/types/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { id } = req.params;

  try {
    const voucherType = await db.get(
      "SELECT * FROM VoucherTypes WHERE VTypeID = ? AND IsActive = 1",
      [id],
    );

    if (!voucherType) {
      return res.status(404).json({ error: "Voucher type not found" });
    }

    res.json(voucherType);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Create new voucher type
router.post(
  "/types",
  authenticateToken,
  [
    body("VoucherName").notEmpty().trim(),
    body("VoucherCode").notEmpty().trim().isLength({ max: 20 }),
    body("Prefix").optional().trim().isLength({ max: 10 }),
    body("StartingNumber").optional().isInt({ min: 1 }),
    body("Suffix").optional().trim().isLength({ max: 10 }),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = await getDb();
    const {
      VoucherName,
      VoucherCode,
      Prefix = "",
      StartingNumber = 1,
      Suffix = "",
    } = req.body;

    try {
      // Check if voucher code exists
      const existing = await db.get(
        "SELECT VTypeID FROM VoucherTypes WHERE VoucherCode = ?",
        [VoucherCode],
      );

      if (existing) {
        return res.status(400).json({ error: "Voucher code already exists" });
      }

      const result = await db.run(
        `
      INSERT INTO VoucherTypes (
        VoucherName, VoucherCode, Prefix, StartingNumber, 
        CurrentNumber, Suffix, IsActive
      ) VALUES (?, ?, ?, ?, ?, ?, 1)
    `,
        [
          VoucherName,
          VoucherCode,
          Prefix,
          StartingNumber,
          StartingNumber,
          Suffix,
        ],
      );

      // Audit log
      await db.run(
        `
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, NewValue)
      VALUES (?, 'INSERT', 'VoucherTypes', ?, ?)
    `,
        [req.user.userId, result.lastID, JSON.stringify(req.body)],
      );

      res.status(201).json({
        id: result.lastID,
        message: "Voucher type created successfully",
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Update voucher type
router.put(
  "/types/:id",
  authenticateToken,
  [
    body("VoucherName").optional().trim(),
    body("VoucherCode").optional().trim().isLength({ max: 20 }),
    body("Prefix").optional().trim(),
    body("Suffix").optional().trim(),
    body("IsActive").optional().isBoolean(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = await getDb();
    const { id } = req.params;

    try {
      const oldData = await db.get(
        "SELECT * FROM VoucherTypes WHERE VTypeID = ?",
        [id],
      );

      if (!oldData) {
        return res.status(404).json({ error: "Voucher type not found" });
      }

      const updates = [];
      const values = [];

      if (req.body.VoucherName !== undefined) {
        updates.push("VoucherName = ?");
        values.push(req.body.VoucherName);
      }

      if (req.body.VoucherCode !== undefined) {
        updates.push("VoucherCode = ?");
        values.push(req.body.VoucherCode);
      }

      if (req.body.Prefix !== undefined) {
        updates.push("Prefix = ?");
        values.push(req.body.Prefix);
      }

      if (req.body.Suffix !== undefined) {
        updates.push("Suffix = ?");
        values.push(req.body.Suffix);
      }

      if (req.body.IsActive !== undefined) {
        updates.push("IsActive = ?");
        values.push(req.body.IsActive ? 1 : 0);
      }

      if (updates.length === 0) {
        return res.status(400).json({ error: "No fields to update" });
      }

      values.push(id);

      await db.run(
        `
      UPDATE VoucherTypes 
      SET ${updates.join(", ")}
      WHERE VTypeID = ?
    `,
        values,
      );

      // Audit log
      await db.run(
        `
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue, NewValue)
      VALUES (?, 'UPDATE', 'VoucherTypes', ?, ?, ?)
    `,
        [
          req.user.userId,
          id,
          JSON.stringify(oldData),
          JSON.stringify(req.body),
        ],
      );

      res.json({ message: "Voucher type updated successfully" });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Delete voucher type (soft delete)
router.delete("/types/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { id } = req.params;

  try {
    // Check if voucher type is used in any journal entries
    const hasEntries = await db.get(
      "SELECT COUNT(*) as count FROM JournalEntries WHERE VTypeID = ?",
      [id],
    );

    if (hasEntries.count > 0) {
      return res.status(400).json({
        error:
          "Cannot delete voucher type that has existing entries. Deactivate it instead.",
      });
    }

    const oldData = await db.get(
      "SELECT * FROM VoucherTypes WHERE VTypeID = ?",
      [id],
    );

    if (!oldData) {
      return res.status(404).json({ error: "Voucher type not found" });
    }

    await db.run(
      `
      UPDATE VoucherTypes SET IsActive = 0 WHERE VTypeID = ?
    `,
      [id],
    );

    // Audit log
    await db.run(
      `
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue, NewValue)
      VALUES (?, 'DELETE', 'VoucherTypes', ?, ?, ?)
    `,
      [
        req.user.userId,
        id,
        JSON.stringify(oldData),
        JSON.stringify({ deleted: true }),
      ],
    );

    res.json({ message: "Voucher type deactivated successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// ==================== VOUCHER NUMBER MANAGEMENT ====================

// Get next voucher number
router.get("/next-number/:typeId", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { typeId } = req.params;
  const { fyid } = req.query;

  try {
    const voucherType = await db.get(
      "SELECT * FROM VoucherTypes WHERE VTypeID = ? AND IsActive = 1",
      [typeId],
    );

    if (!voucherType) {
      return res.status(404).json({ error: "Voucher type not found" });
    }

    // Get current number from the voucher type
    let currentNumber = voucherType.CurrentNumber;

    // Check if we need to consider financial year reset
    if (fyid) {
      const maxVoucherInFY = await db.get(
        `
        SELECT MAX(CAST(SUBSTR(VoucherNo, ?) AS INTEGER)) as maxNumber
        FROM JournalEntries 
        WHERE VTypeID = ? AND FYID = ?
      `,
        [voucherType.Prefix.length + 1, typeId, fyid],
      );

      if (maxVoucherInFY?.maxNumber) {
        currentNumber = Math.max(currentNumber, maxVoucherInFY.maxNumber + 1);
      }
    }

    const voucherNo = `${voucherType.Prefix || ""}${currentNumber}${voucherType.Suffix || ""}`;

    res.json({
      voucherNo,
      currentNumber,
      prefix: voucherType.Prefix,
      suffix: voucherType.Suffix,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Reset voucher number for a type (admin only)
router.post("/types/:id/reset-number", authenticateToken, async (req, res) => {
  // Only admin can reset voucher numbers
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Access denied. Admin only." });
  }

  const db = await getDb();
  const { id } = req.params;
  const { newStartingNumber } = req.body;

  try {
    const voucherType = await db.get(
      "SELECT * FROM VoucherTypes WHERE VTypeID = ?",
      [id],
    );

    if (!voucherType) {
      return res.status(404).json({ error: "Voucher type not found" });
    }

    const startingNumber = newStartingNumber || voucherType.StartingNumber;

    await db.run(
      `
      UPDATE VoucherTypes 
      SET CurrentNumber = ? 
      WHERE VTypeID = ?
    `,
      [startingNumber, id],
    );

    // Audit log
    await db.run(
      `
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, NewValue)
      VALUES (?, 'RESET_VOUCHER_NUMBER', 'VoucherTypes', ?, ?)
    `,
      [
        req.user.userId,
        id,
        JSON.stringify({
          oldNumber: voucherType.CurrentNumber,
          newNumber: startingNumber,
        }),
      ],
    );

    res.json({
      message: "Voucher number reset successfully",
      newCurrentNumber: startingNumber,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// ==================== VOUCHER ENTRY (CRUD Operations) ====================

// Get all voucher entries with pagination and filters
router.get("/entries", authenticateToken, async (req, res) => {
  const db = await getDb();
  const {
    startDate,
    endDate,
    vtypeId,
    fyid,
    page = 1,
    limit = 50,
    search,
  } = req.query;

  const offset = (page - 1) * limit;

  try {
    let query = `
      SELECT 
        je.*, 
        vt.VoucherName,
        vt.VoucherCode,
        u.FullName as CreatedByName
      FROM JournalEntries je
      JOIN VoucherTypes vt ON je.VTypeID = vt.VTypeID
      LEFT JOIN Users u ON je.CreatedBy = u.UserID
      WHERE je.IsCancelled = 0
    `;

    let countQuery = `
      SELECT COUNT(*) as count 
      FROM JournalEntries je
      WHERE je.IsCancelled = 0
    `;

    const params = [];
    const countParams = [];

    if (startDate && endDate) {
      query += ` AND je.EntryDate BETWEEN ? AND ?`;
      params.push(startDate, endDate);
      countQuery += ` AND EntryDate BETWEEN ? AND ?`;
      countParams.push(startDate, endDate);
    }

    if (vtypeId) {
      query += ` AND je.VTypeID = ?`;
      params.push(vtypeId);
      countQuery += ` AND VTypeID = ?`;
      countParams.push(vtypeId);
    }

    if (fyid) {
      query += ` AND je.FYID = ?`;
      params.push(fyid);
      countQuery += ` AND FYID = ?`;
      countParams.push(fyid);
    }

    if (search) {
      query += ` AND (je.VoucherNo LIKE ? OR je.Narration LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`);
      countQuery += ` AND (VoucherNo LIKE ? OR Narration LIKE ?)`;
      countParams.push(`%${search}%`, `%${search}%`);
    }

    query += ` ORDER BY je.EntryDate DESC, je.EntryID DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const entries = await db.all(query, params);
    const total = await db.get(countQuery, countParams);

    // Get details for each entry
    for (const entry of entries) {
      const details = await db.all(
        `
        SELECT 
          ed.*, 
          l.LedgerName, 
          l.LedgerCode,
          l.BalanceType
        FROM EntryDetails ed
        JOIN Ledgers l ON ed.LedgerID = l.LedgerID
        WHERE ed.EntryID = ?
      `,
        [entry.EntryID],
      );

      entry.details = details;
    }

    res.json({
      entries,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: total.count,
        pages: Math.ceil(total.count / limit),
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get single voucher entry by ID
router.get("/entries/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { id } = req.params;

  try {
    const entry = await db.get(
      `
      SELECT 
        je.*, 
        vt.VoucherName,
        vt.VoucherCode,
        u.FullName as CreatedByName,
        a.FullName as ApprovedByName
      FROM JournalEntries je
      JOIN VoucherTypes vt ON je.VTypeID = vt.VTypeID
      LEFT JOIN Users u ON je.CreatedBy = u.UserID
      LEFT JOIN Users a ON je.ApprovedBy = a.UserID
      WHERE je.EntryID = ? AND je.IsCancelled = 0
    `,
      [id],
    );

    if (!entry) {
      return res.status(404).json({ error: "Voucher entry not found" });
    }

    const details = await db.all(
      `
      SELECT 
        ed.*, 
        l.LedgerName, 
        l.LedgerCode,
        l.BalanceType
      FROM EntryDetails ed
      JOIN Ledgers l ON ed.LedgerID = l.LedgerID
      WHERE ed.EntryID = ?
    `,
      [id],
    );

    entry.details = details;

    res.json(entry);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Update voucher entry (only if not posted/approved)
router.put(
  "/entries/:id",
  authenticateToken,
  [
    body("EntryDate").optional().isISO8601(),
    body("Narration").optional().trim(),
    body("details").optional().isArray(),
    body("details.*.LedgerID").isInt(),
    body("details.*.Debit").optional().isFloat(),
    body("details.*.Credit").optional().isFloat(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = await getDb();
    const { id } = req.params;
    const { EntryDate, Narration, details } = req.body;

    try {
      // Check if entry exists and not cancelled
      const existingEntry = await db.get(
        "SELECT * FROM JournalEntries WHERE EntryID = ? AND IsCancelled = 0",
        [id],
      );

      if (!existingEntry) {
        return res
          .status(404)
          .json({ error: "Entry not found or already cancelled" });
      }

      // Check if entry is approved
      if (existingEntry.ApprovedBy) {
        return res.status(400).json({ error: "Cannot edit approved entry" });
      }

      await db.run("BEGIN TRANSACTION");

      // Update main entry
      if (EntryDate || Narration) {
        const updates = [];
        const values = [];

        if (EntryDate) {
          updates.push("EntryDate = ?");
          values.push(EntryDate);
        }

        if (Narration) {
          updates.push("Narration = ?");
          values.push(Narration);
        }

        updates.push("UpdatedAt = CURRENT_TIMESTAMP");
        values.push(id);

        await db.run(
          `
        UPDATE JournalEntries 
        SET ${updates.join(", ")}
        WHERE EntryID = ?
      `,
          values,
        );
      }

      // Update details if provided
      if (details && details.length > 0) {
        // Delete existing details
        await db.run("DELETE FROM EntryDetails WHERE EntryID = ?", [id]);

        // Insert new details
        let totalDr = 0,
          totalCr = 0;

        for (const detail of details) {
          totalDr += parseFloat(detail.Debit || 0);
          totalCr += parseFloat(detail.Credit || 0);

          await db.run(
            `
          INSERT INTO EntryDetails (EntryID, LedgerID, Debit, Credit, Description)
          VALUES (?, ?, ?, ?, ?)
        `,
            [
              id,
              detail.LedgerID,
              detail.Debit || 0,
              detail.Credit || 0,
              detail.Description || "",
            ],
          );
        }

        // Update totals
        if (totalDr !== totalCr) {
          await db.run("ROLLBACK");
          return res
            .status(400)
            .json({ error: "Debit and Credit totals must be equal" });
        }

        await db.run(
          `
        UPDATE JournalEntries 
        SET TotDr = ?, TotCr = ?, UpdatedAt = CURRENT_TIMESTAMP
        WHERE EntryID = ?
      `,
          [totalDr, totalCr, id],
        );
      }

      // Audit log
      await db.run(
        `
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, NewValue)
      VALUES (?, 'UPDATE', 'JournalEntries', ?, ?)
    `,
        [req.user.userId, id, JSON.stringify(req.body)],
      );

      await db.run("COMMIT");

      res.json({ message: "Voucher entry updated successfully" });
    } catch (error) {
      await db.run("ROLLBACK");
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Approve voucher entry
router.post("/entries/:id/approve", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { id } = req.params;

  try {
    const entry = await db.get(
      `
      SELECT * FROM JournalEntries 
      WHERE EntryID = ? AND IsCancelled = 0 AND ApprovedBy IS NULL
    `,
      [id],
    );

    if (!entry) {
      return res
        .status(404)
        .json({ error: "Entry not found or already approved" });
    }

    await db.run(
      `
      UPDATE JournalEntries 
      SET ApprovedBy = ?, ApprovedAt = CURRENT_TIMESTAMP
      WHERE EntryID = ?
    `,
      [req.user.userId, id],
    );

    // Audit log
    await db.run(
      `
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, NewValue)
      VALUES (?, 'APPROVE', 'JournalEntries', ?, ?)
    `,
      [req.user.userId, id, JSON.stringify({ approvedBy: req.user.userId })],
    );

    res.json({ message: "Voucher entry approved successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Delete voucher entry (hard delete - only for draft/unapproved entries)
router.delete("/entries/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { id } = req.params;

  try {
    const entry = await db.get(
      `
      SELECT * FROM JournalEntries 
      WHERE EntryID = ? AND IsCancelled = 0 AND ApprovedBy IS NULL
    `,
      [id],
    );

    if (!entry) {
      return res.status(404).json({
        error: "Entry not found, already approved, or already cancelled",
      });
    }

    // Get details for audit
    const details = await db.all(
      "SELECT * FROM EntryDetails WHERE EntryID = ?",
      [id],
    );

    await db.run("BEGIN TRANSACTION");

    // Delete details
    await db.run("DELETE FROM EntryDetails WHERE EntryID = ?", [id]);

    // Delete entry
    await db.run("DELETE FROM JournalEntries WHERE EntryID = ?", [id]);

    // Audit log
    await db.run(
      `
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue)
      VALUES (?, 'DELETE', 'JournalEntries', ?, ?)
    `,
      [req.user.userId, id, JSON.stringify({ entry, details })],
    );

    await db.run("COMMIT");

    res.json({ message: "Voucher entry deleted successfully" });
  } catch (error) {
    await db.run("ROLLBACK");
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// ==================== VOUCHER SUMMARY & REPORTS ====================

// Get voucher summary by type and period
router.get("/summary", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { startDate, endDate, fyid } = req.query;

  try {
    let dateCondition = "";
    const params = [];

    if (startDate && endDate) {
      dateCondition = "AND je.EntryDate BETWEEN ? AND ?";
      params.push(startDate, endDate);
    } else if (fyid) {
      dateCondition = "AND je.FYID = ?";
      params.push(fyid);
    }

    const summary = await db.all(
      `
      SELECT 
        vt.VoucherName,
        vt.VoucherCode,
        COUNT(je.EntryID) as totalCount,
        COALESCE(SUM(je.TotDr), 0) as totalDebit,
        COALESCE(SUM(je.TotCr), 0) as totalCredit
      FROM JournalEntries je
      JOIN VoucherTypes vt ON je.VTypeID = vt.VTypeID
      WHERE je.IsCancelled = 0
      ${dateCondition}
      GROUP BY vt.VTypeID, vt.VoucherName, vt.VoucherCode
      ORDER BY vt.VoucherName
    `,
      params,
    );

    res.json(summary);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
