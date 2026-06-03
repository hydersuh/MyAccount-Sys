import express from "express";
import { getDb } from "../database.js";
import { authenticateToken } from "../middleware/auth.js";
import { body, validationResult, query } from "express-validator";

const router = express.Router();

// ==================== VOUCHER TYPES ====================

// Get all voucher types
router.get("/voucher-types", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const types = await db.all(`
      SELECT * FROM VoucherTypes 
      WHERE IsActive = 1 
      ORDER BY VoucherName
    `);
    res.json(types);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get voucher type by ID
router.get("/voucher-types/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const type = await db.get(
      "SELECT * FROM VoucherTypes WHERE VTypeID = ? AND IsActive = 1",
      [req.params.id],
    );
    if (!type) {
      return res.status(404).json({ error: "Voucher type not found" });
    }
    res.json(type);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Create voucher type
router.post(
  "/voucher-types",
  authenticateToken,
  [
    body("VoucherName").notEmpty().trim(),
    body("VoucherCode").notEmpty().trim(),
    body("Prefix").optional().trim(),
    body("StartingNumber").optional().isInt({ min: 1 }),
    body("Suffix").optional().trim(),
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
      Prefix,
      StartingNumber = 1,
      Suffix,
    } = req.body;

    try {
      const existing = await db.get(
        "SELECT VTypeID FROM VoucherTypes WHERE VoucherCode = ?",
        [VoucherCode],
      );
      if (existing) {
        return res.status(400).json({ error: "Voucher code already exists" });
      }

      const result = await db.run(
        `
      INSERT INTO VoucherTypes (VoucherName, VoucherCode, Prefix, StartingNumber, CurrentNumber, Suffix)
      VALUES (?, ?, ?, ?, ?, ?)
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
router.put("/voucher-types/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { id } = req.params;
  const { VoucherName, VoucherCode, Prefix, Suffix, IsActive } = req.body;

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

    if (VoucherName !== undefined) {
      updates.push("VoucherName = ?");
      values.push(VoucherName);
    }
    if (VoucherCode !== undefined) {
      updates.push("VoucherCode = ?");
      values.push(VoucherCode);
    }
    if (Prefix !== undefined) {
      updates.push("Prefix = ?");
      values.push(Prefix);
    }
    if (Suffix !== undefined) {
      updates.push("Suffix = ?");
      values.push(Suffix);
    }
    if (IsActive !== undefined) {
      updates.push("IsActive = ?");
      values.push(IsActive ? 1 : 0);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }

    updates.push("UpdatedAt = CURRENT_TIMESTAMP");
    values.push(id);

    await db.run(
      `UPDATE VoucherTypes SET ${updates.join(", ")} WHERE VTypeID = ?`,
      values,
    );

    await db.run(
      `
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue, NewValue)
      VALUES (?, 'UPDATE', 'VoucherTypes', ?, ?, ?)
    `,
      [req.user.userId, id, JSON.stringify(oldData), JSON.stringify(req.body)],
    );

    res.json({ message: "Voucher type updated successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Delete voucher type
router.delete("/voucher-types/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { id } = req.params;

  try {
    const hasEntries = await db.get(
      "SELECT COUNT(*) as count FROM JournalEntries WHERE VTypeID = ?",
      [id],
    );
    if (hasEntries.count > 0) {
      return res
        .status(400)
        .json({ error: "Cannot delete voucher type with existing entries" });
    }

    const oldData = await db.get(
      "SELECT * FROM VoucherTypes WHERE VTypeID = ?",
      [id],
    );
    if (!oldData) {
      return res.status(404).json({ error: "Voucher type not found" });
    }

    await db.run("DELETE FROM VoucherTypes WHERE VTypeID = ?", [id]);

    await db.run(
      `
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue)
      VALUES (?, 'DELETE', 'VoucherTypes', ?, ?)
    `,
      [req.user.userId, id, JSON.stringify(oldData)],
    );

    res.json({ message: "Voucher type deleted successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// ==================== VOUCHER NUMBER ====================

// Get next voucher number
router.get("/next-voucher/:typeId", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { typeId } = req.params;

  try {
    const voucherType = await db.get(
      "SELECT * FROM VoucherTypes WHERE VTypeID = ?",
      [typeId],
    );
    if (!voucherType) {
      return res.status(404).json({ error: "Voucher type not found" });
    }

    const voucherNo = `${voucherType.Prefix || ""}${voucherType.CurrentNumber}${voucherType.Suffix || ""}`;
    res.json({
      voucherNo,
      currentNumber: voucherType.CurrentNumber,
      prefix: voucherType.Prefix,
      suffix: voucherType.Suffix,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// ==================== JOURNAL ENTRIES ====================

// Get all journal entries with pagination and filters (INCLUDING FINANCIAL YEAR)
router.get("/entries", authenticateToken, async (req, res) => {
  const db = await getDb();
  const {
    startDate,
    endDate,
    voucherTypeId,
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
        u.FullName as CreatedByName,
        COALESCE(ap.FullName, '') as ApprovedByName,
        fy.FYName as FYName,
        fy.FYID as FYID
      FROM JournalEntries je
      JOIN VoucherTypes vt ON je.VTypeID = vt.VTypeID
      JOIN FinancialYears fy ON je.FYID = fy.FYID
      LEFT JOIN Users u ON je.CreatedBy = u.UserID
      LEFT JOIN Users ap ON je.ApprovedBy = ap.UserID
      WHERE je.IsCancelled = 0
    `;
    const params = [];

    if (startDate && endDate) {
      query += ` AND je.EntryDate BETWEEN ? AND ?`;
      params.push(startDate, endDate);
    }
    if (voucherTypeId) {
      query += ` AND je.VTypeID = ?`;
      params.push(voucherTypeId);
    }
    if (search) {
      query += ` AND (je.VoucherNo LIKE ? OR je.Narration LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`);
    }

    query += ` ORDER BY je.EntryDate DESC, je.EntryID DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const entries = await db.all(query, params);

    // Get details for each entry
    for (const entry of entries) {
      const details = await db.all(
        `
        SELECT 
          ed.*, 
          l.LedgerName, 
          l.LedgerCode,
          l.BalanceType as LedgerType
        FROM EntryDetails ed
        JOIN Ledgers l ON ed.LedgerID = l.LedgerID
        WHERE ed.EntryID = ?
      `,
        [entry.EntryID],
      );
      entry.details = details;
    }

    let countQuery = `SELECT COUNT(*) as count FROM JournalEntries je WHERE je.IsCancelled = 0`;
    const countParams = [];
    if (startDate && endDate) {
      countQuery += ` AND je.EntryDate BETWEEN ? AND ?`;
      countParams.push(startDate, endDate);
    }
    if (voucherTypeId) {
      countQuery += ` AND je.VTypeID = ?`;
      countParams.push(voucherTypeId);
    }
    const total = await db.get(countQuery, countParams);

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

// Get single journal entry by ID (WITH FINANCIAL YEAR)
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
        ap.FullName as ApprovedByName,
        fy.FYName,
        fy.StartDate as FYStartDate,
        fy.EndDate as FYEndDate,
        fy.IsActive as FYIsActive
      FROM JournalEntries je
      JOIN VoucherTypes vt ON je.VTypeID = vt.VTypeID
      LEFT JOIN Users u ON je.CreatedBy = u.UserID
      LEFT JOIN Users ap ON je.ApprovedBy = ap.UserID
      JOIN FinancialYears fy ON je.FYID = fy.FYID
      WHERE je.EntryID = ? AND je.IsCancelled = 0
    `,
      [id],
    );

    if (!entry) {
      return res.status(404).json({ error: "Entry not found" });
    }

    const details = await db.all(
      `
      SELECT 
        ed.*, 
        l.LedgerName, 
        l.LedgerCode,
        l.BalanceType as LedgerType,
        sg.SubName as GroupName
      FROM EntryDetails ed
      JOIN Ledgers l ON ed.LedgerID = l.LedgerID
      LEFT JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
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

// Create new journal entry
router.post(
  "/journal-entry",
  authenticateToken,
  [
    body("VTypeID").isInt(),
    body("EntryDate").isISO8601(),
    body("FYID").isInt(),
    body("Narration").notEmpty().trim(),
    body("details").isArray({ min: 2 }),
    body("details.*.LedgerID").isInt(),
    body("details.*.Debit").optional().isFloat({ min: 0 }),
    body("details.*.Credit").optional().isFloat({ min: 0 }),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = await getDb();
    const { VTypeID, EntryDate, FYID, Narration, details } = req.body;

    // Calculate totals
    let totalDr = 0,
      totalCr = 0;
    for (const detail of details) {
      totalDr += parseFloat(detail.Debit || 0);
      totalCr += parseFloat(detail.Credit || 0);
    }

    if (totalDr !== totalCr) {
      return res
        .status(400)
        .json({ error: "Debit and Credit totals must be equal" });
    }

    if (totalDr === 0 && totalCr === 0) {
      return res.status(400).json({
        error: "At least one transaction line with amount is required",
      });
    }

    try {
      // Begin transaction
      await db.run("BEGIN TRANSACTION");

      // Get voucher type and next number
      const voucherType = await db.get(
        "SELECT * FROM VoucherTypes WHERE VTypeID = ?",
        [VTypeID],
      );
      if (!voucherType) {
        await db.run("ROLLBACK");
        return res.status(404).json({ error: "Voucher type not found" });
      }

      const voucherNo = `${voucherType.Prefix || ""}${voucherType.CurrentNumber}${voucherType.Suffix || ""}`;

      // Check if voucher number already exists for this FY
      const existing = await db.get(
        "SELECT EntryID FROM JournalEntries WHERE VTypeID = ? AND VoucherNo = ? AND FYID = ?",
        [VTypeID, voucherNo, FYID],
      );
      if (existing) {
        await db.run("ROLLBACK");
        return res.status(400).json({
          error: "Voucher number already exists for this financial year",
        });
      }

      // Insert journal entry
      const result = await db.run(
        `
      INSERT INTO JournalEntries (
        VTypeID, VoucherNo, EntryDate, FYID, Narration,
        TotDr, TotCr, CreatedBy
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
        [
          VTypeID,
          voucherNo,
          EntryDate,
          FYID,
          Narration,
          totalDr,
          totalCr,
          req.user.userId,
        ],
      );
      const entryId = result.lastID;

      // Insert entry details
      for (const detail of details) {
        await db.run(
          `
        INSERT INTO EntryDetails (EntryID, LedgerID, Debit, Credit, Description)
        VALUES (?, ?, ?, ?, ?)
      `,
          [
            entryId,
            detail.LedgerID,
            detail.Debit || 0,
            detail.Credit || 0,
            detail.Description || "",
          ],
        );
      }

      // Update voucher current number
      await db.run(
        `
      UPDATE VoucherTypes
      SET CurrentNumber = CurrentNumber + 1
      WHERE VTypeID = ?
    `,
        [VTypeID],
      );

      // Audit log
      await db.run(
        `
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, NewValue)
      VALUES (?, 'INSERT', 'JournalEntries', ?, ?)
    `,
        [
          req.user.userId,
          entryId,
          JSON.stringify({
            VTypeID,
            EntryDate,
            FYID,
            Narration,
            totalDr,
            totalCr,
          }),
        ],
      );

      await db.run("COMMIT");

      res.status(201).json({
        entryId,
        voucherNo,
        message: "Journal entry created successfully",
      });
    } catch (error) {
      await db.run("ROLLBACK");
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Update journal entry
router.put(
  "/entries/:id",
  authenticateToken,
  [
    body("EntryDate").optional().isISO8601(),
    body("Narration").optional().trim(),
    body("details").optional().isArray(),
    body("details.*.LedgerID").optional().isInt(),
    body("details.*.Debit").optional().isFloat({ min: 0 }),
    body("details.*.Credit").optional().isFloat({ min: 0 }),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = await getDb();
    const { id } = req.params;

    try {
      const oldEntry = await db.get(
        "SELECT * FROM JournalEntries WHERE EntryID = ? AND IsCancelled = 0",
        [id],
      );
      if (!oldEntry) {
        return res
          .status(404)
          .json({ error: "Entry not found or already cancelled" });
      }

      await db.run("BEGIN TRANSACTION");

      const updates = [];
      const values = [];

      if (req.body.EntryDate) {
        updates.push("EntryDate = ?");
        values.push(req.body.EntryDate);
      }
      if (req.body.Narration) {
        updates.push("Narration = ?");
        values.push(req.body.Narration);
      }

      if (req.body.details) {
        // Delete existing details
        await db.run("DELETE FROM EntryDetails WHERE EntryID = ?", [id]);

        // Calculate new totals
        let totalDr = 0,
          totalCr = 0;
        for (const detail of req.body.details) {
          totalDr += parseFloat(detail.Debit || 0);
          totalCr += parseFloat(detail.Credit || 0);
        }

        if (totalDr !== totalCr) {
          await db.run("ROLLBACK");
          return res
            .status(400)
            .json({ error: "Debit and Credit totals must be equal" });
        }

        updates.push("TotDr = ?, TotCr = ?");
        values.push(totalDr, totalCr);

        // Insert new details
        for (const detail of req.body.details) {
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
      }

      if (updates.length > 0) {
        updates.push("UpdatedAt = CURRENT_TIMESTAMP");
        updates.push("UpdatedBy = ?");
        values.push(req.user.userId);
        values.push(id);

        await db.run(
          `UPDATE JournalEntries SET ${updates.join(", ")} WHERE EntryID = ?`,
          values,
        );
      }

      await db.run(
        `
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue, NewValue)
      VALUES (?, 'UPDATE', 'JournalEntries', ?, ?, ?)
    `,
        [
          req.user.userId,
          id,
          JSON.stringify(oldEntry),
          JSON.stringify(req.body),
        ],
      );

      await db.run("COMMIT");
      res.json({ message: "Journal entry updated successfully" });
    } catch (error) {
      await db.run("ROLLBACK");
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Cancel journal entry (with reversal)
router.post(
  "/entries/:id/cancel",
  authenticateToken,
  [
    body("cancelReason").notEmpty().trim(),
    body("createReversal").optional().isBoolean(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = await getDb();
    const { id } = req.params;
    const { cancelReason, createReversal = true } = req.body;

    try {
      const entry = await db.get(
        `
      SELECT je.*, vt.VoucherName, vt.VTypeID 
      FROM JournalEntries je
      JOIN VoucherTypes vt ON je.VTypeID = vt.VTypeID
      WHERE je.EntryID = ? AND je.IsCancelled = 0
    `,
        [id],
      );

      if (!entry) {
        return res
          .status(404)
          .json({ error: "Entry not found or already cancelled" });
      }

      await db.run("BEGIN TRANSACTION");

      // Cancel original entry
      await db.run(
        `
      UPDATE JournalEntries SET
        IsCancelled = 1,
        CancelReason = ?,
        CancelledAt = CURRENT_TIMESTAMP,
        CancelledBy = ?
      WHERE EntryID = ?
    `,
        [cancelReason, req.user.userId, id],
      );

      let reversalId = null;
      let reversalVoucherNo = null;

      if (createReversal) {
        // Get reversal voucher type
        const reversalVoucherType = await db.get(`
        SELECT * FROM VoucherTypes WHERE VoucherCode = 'JRN'
      `);

        const reversalNo = `${reversalVoucherType.Prefix || ""}${reversalVoucherType.CurrentNumber}${reversalVoucherType.Suffix || ""}`;

        // Insert reversal journal entry
        const reversalResult = await db.run(
          `
        INSERT INTO JournalEntries (
          VTypeID, VoucherNo, EntryDate, FYID, Narration,
          TotDr, TotCr, IsReversed, ReverseOfEntryID, CreatedBy
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
          [
            reversalVoucherType.VTypeID,
            reversalNo,
            entry.EntryDate,
            entry.FYID,
            `Reversal of voucher ${entry.VoucherNo}: ${cancelReason}`,
            entry.TotCr,
            entry.TotDr,
            1,
            entry.EntryID,
            req.user.userId,
          ],
        );
        reversalId = reversalResult.lastID;
        reversalVoucherNo = reversalNo;

        // Get original details and reverse them
        const details = await db.all(
          `
        SELECT * FROM EntryDetails WHERE EntryID = ?
      `,
          [id],
        );

        for (const detail of details) {
          await db.run(
            `
          INSERT INTO EntryDetails (EntryID, LedgerID, Debit, Credit, Description)
          VALUES (?, ?, ?, ?, ?)
        `,
            [
              reversalId,
              detail.LedgerID,
              detail.Credit,
              detail.Debit,
              `Reversal: ${detail.Description || ""}`,
            ],
          );
        }

        // Update voucher number
        await db.run(
          `
        UPDATE VoucherTypes SET CurrentNumber = CurrentNumber + 1
        WHERE VTypeID = ?
      `,
          [reversalVoucherType.VTypeID],
        );
      }

      // Audit log
      await db.run(
        `
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, NewValue)
      VALUES (?, 'CANCEL', 'JournalEntries', ?, ?)
    `,
        [
          req.user.userId,
          id,
          JSON.stringify({ cancelReason, reversalId, createReversal }),
        ],
      );

      await db.run("COMMIT");

      res.json({
        message: "Entry cancelled successfully",
        reversalId,
        reversalVoucherNo,
        reversalCreated: createReversal,
      });
    } catch (error) {
      await db.run("ROLLBACK");
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Approve journal entry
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
      return res.status(404).json({
        error: "Entry not found, already cancelled, or already approved",
      });
    }

    await db.run(
      `
      UPDATE JournalEntries
      SET ApprovedBy = ?, ApprovedAt = CURRENT_TIMESTAMP
      WHERE EntryID = ?
    `,
      [req.user.userId, id],
    );

    await db.run(
      `
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, NewValue)
      VALUES (?, 'APPROVE', 'JournalEntries', ?, ?)
    `,
      [req.user.userId, id, JSON.stringify({ approvedBy: req.user.userId })],
    );

    res.json({ message: "Entry approved successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// ==================== REPORTS ====================

// Get transaction summary by period (WITH FINANCIAL YEAR INFO)
router.get("/summary", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { fyid, startDate, endDate, groupBy = "month" } = req.query;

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

    let groupByClause = "";
    switch (groupBy) {
      case "day":
        groupByClause = "strftime('%Y-%m-%d', je.EntryDate)";
        break;
      case "month":
        groupByClause = "strftime('%Y-%m', je.EntryDate)";
        break;
      case "quarter":
        groupByClause =
          "strftime('%Y', je.EntryDate) || '-Q' || ((strftime('%m', je.EntryDate) + 2) / 3)";
        break;
      case "year":
        groupByClause = "strftime('%Y', je.EntryDate)";
        break;
      default:
        groupByClause = "strftime('%Y-%m', je.EntryDate)";
    }

    const summary = await db.all(
      `
      SELECT 
        ${groupByClause} as period,
        COUNT(*) as transactionCount,
        COALESCE(SUM(je.TotDr), 0) as totalDebit,
        COALESCE(SUM(je.TotCr), 0) as totalCredit,
        COUNT(DISTINCT je.VTypeID) as voucherTypesUsed
      FROM JournalEntries je
      WHERE je.IsCancelled = 0
      ${dateCondition}
      GROUP BY period
      ORDER BY period DESC
    `,
      params,
    );

    const totals = await db.get(
      `
      SELECT 
        COUNT(*) as totalTransactions,
        COALESCE(SUM(je.TotDr), 0) as grandTotalDebit,
        COALESCE(SUM(je.TotCr), 0) as grandTotalCredit
      FROM JournalEntries je
      WHERE je.IsCancelled = 0
      ${dateCondition}
    `,
      params,
    );

    // Get financial year info if fyid is provided
    let financialYearInfo = null;
    if (fyid) {
      financialYearInfo = await db.get(
        "SELECT FYName, StartDate, EndDate FROM FinancialYears WHERE FYID = ?",
        [fyid],
      );
    }

    res.json({ summary, totals, financialYearInfo });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get ledger-wise transaction report
router.get("/ledger-report", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { ledgerId, fyid, startDate, endDate } = req.query;

  try {
    let dateCondition = "";
    const params = [ledgerId];

    if (startDate && endDate) {
      dateCondition = "AND je.EntryDate BETWEEN ? AND ?";
      params.push(startDate, endDate);
    } else if (fyid) {
      dateCondition = "AND je.FYID = ?";
      params.push(fyid);
    }

    // Get ledger info
    const ledger = await db.get(
      "SELECT LedgerID, LedgerCode, LedgerName, BalanceType FROM Ledgers WHERE LedgerID = ?",
      [ledgerId],
    );

    if (!ledger) {
      return res.status(404).json({ error: "Ledger not found" });
    }

    // Get transactions for this ledger
    const transactions = await db.all(
      `
      SELECT 
        je.EntryDate,
        je.VoucherNo,
        vt.VoucherName as VoucherType,
        je.Narration,
        ed.Debit,
        ed.Credit,
        ed.Description as LineDescription,
        je.EntryID,
        fy.FYName
      FROM EntryDetails ed
      JOIN JournalEntries je ON ed.EntryID = je.EntryID
      JOIN VoucherTypes vt ON je.VTypeID = vt.VTypeID
      JOIN FinancialYears fy ON je.FYID = fy.FYID
      WHERE ed.LedgerID = ? AND je.IsCancelled = 0
      ${dateCondition}
      ORDER BY je.EntryDate ASC, je.EntryID ASC
    `,
      params,
    );

    // Calculate running balance
    let runningBalance = 0;
    const transactionsWithBalance = transactions.map((t) => {
      if (ledger.BalanceType === "Dr") {
        runningBalance += t.Debit - t.Credit;
      } else {
        runningBalance += t.Credit - t.Debit;
      }
      return { ...t, runningBalance };
    });

    // Calculate summary
    const summary = {
      totalDebit: transactions.reduce((sum, t) => sum + (t.Debit || 0), 0),
      totalCredit: transactions.reduce((sum, t) => sum + (t.Credit || 0), 0),
      transactionCount: transactions.length,
      openingBalance: 0,
      closingBalance: runningBalance,
    };

    res.json({
      ledger,
      transactions: transactionsWithBalance,
      summary,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// ==================== BULK OPERATIONS ====================

// Bulk delete entries (soft delete)
router.post(
  "/entries/bulk-delete",
  authenticateToken,
  [
    body("entryIds").isArray({ min: 1 }),
    body("cancelReason").notEmpty().trim(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = await getDb();
    const { entryIds, cancelReason } = req.body;

    try {
      await db.run("BEGIN TRANSACTION");

      let deletedCount = 0;
      for (const entryId of entryIds) {
        const entry = await db.get(
          `
        SELECT * FROM JournalEntries 
        WHERE EntryID = ? AND IsCancelled = 0
      `,
          [entryId],
        );

        if (entry) {
          await db.run(
            `
          UPDATE JournalEntries SET
            IsCancelled = 1,
            CancelReason = ?,
            CancelledAt = CURRENT_TIMESTAMP,
            CancelledBy = ?
          WHERE EntryID = ?
        `,
            [cancelReason, req.user.userId, entryId],
          );
          deletedCount++;
        }
      }

      await db.run(
        `
      INSERT INTO AuditLog (UserID, Action, TableName, NewValue)
      VALUES (?, 'BULK_CANCEL', 'JournalEntries', ?)
    `,
        [
          req.user.userId,
          JSON.stringify({ entryIds, cancelReason, deletedCount }),
        ],
      );

      await db.run("COMMIT");

      res.json({
        message: `${deletedCount} entries cancelled successfully`,
        deletedCount,
        totalRequested: entryIds.length,
      });
    } catch (error) {
      await db.run("ROLLBACK");
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// ==================== EXPORT FUNCTIONS ====================

// Export transactions to CSV or Excel (WITH FINANCIAL YEAR)
router.get("/export", authenticateToken, async (req, res) => {
  const db = await getDb();
  const {
    format = "csv",
    startDate,
    endDate,
    voucherTypeId,
    search,
  } = req.query;

  try {
    console.log("Export request received:", {
      format,
      startDate,
      endDate,
      voucherTypeId,
      search,
    });

    // Build the query with financial year
    let query = `
      SELECT 
        je.EntryID,
        je.EntryDate,
        je.VoucherNo,
        vt.VoucherName as VoucherType,
        vt.VoucherCode,
        je.Narration,
        je.TotDr as TotalDebit,
        je.TotCr as TotalCredit,
        je.IsCancelled,
        je.CancelReason,
        je.ApprovedBy,
        je.ApprovedAt,
        je.CreatedAt,
        u.FullName as CreatedByName,
        ap.FullName as ApprovedByName,
        fy.FYName as FinancialYear
      FROM JournalEntries je
      JOIN VoucherTypes vt ON je.VTypeID = vt.VTypeID
      JOIN FinancialYears fy ON je.FYID = fy.FYID
      LEFT JOIN Users u ON je.CreatedBy = u.UserID
      LEFT JOIN Users ap ON je.ApprovedBy = ap.UserID
      WHERE je.IsCancelled = 0
    `;
    const params = [];

    if (startDate && endDate) {
      query += ` AND je.EntryDate BETWEEN ? AND ?`;
      params.push(startDate, endDate);
    }
    if (voucherTypeId) {
      query += ` AND je.VTypeID = ?`;
      params.push(voucherTypeId);
    }
    if (search) {
      query += ` AND (je.VoucherNo LIKE ? OR je.Narration LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`);
    }

    query += ` ORDER BY je.EntryDate DESC, je.EntryID DESC`;

    console.log("Executing query:", query);
    console.log("With params:", params);

    const entries = await db.all(query, params);
    console.log(`Found ${entries.length} entries`);

    if (entries.length === 0) {
      return res.status(404).json({ error: "No data to export" });
    }

    if (format === "csv") {
      // CSV headers including Financial Year
      const headers = [
        "Entry ID",
        "Date",
        "Voucher No",
        "Voucher Type",
        "Narration",
        "Total Debit",
        "Total Credit",
        "Financial Year",
        "Created By",
        "Approved By",
        "Approved At",
        "Created At",
      ];

      const csvRows = [headers.join(",")];

      for (const entry of entries) {
        const row = [
          entry.EntryID,
          entry.EntryDate,
          `"${entry.VoucherNo || ""}"`,
          `"${entry.VoucherType || ""}"`,
          `"${(entry.Narration || "").replace(/"/g, '""')}"`,
          entry.TotalDebit || 0,
          entry.TotalCredit || 0,
          `"${entry.FinancialYear || ""}"`,
          `"${entry.CreatedByName || ""}"`,
          `"${entry.ApprovedByName || ""}"`,
          entry.ApprovedAt || "",
          entry.CreatedAt || "",
        ];
        csvRows.push(row.join(","));
      }

      const csvContent = csvRows.join("\n");

      res.setHeader("Content-Type", "text/csv");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename=transactions_${new Date().toISOString().split("T")[0]}.csv`,
      );
      res.setHeader("Content-Length", Buffer.byteLength(csvContent));

      return res.send(csvContent);
    } else if (format === "json") {
      res.setHeader("Content-Type", "application/json");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename=transactions_${new Date().toISOString().split("T")[0]}.json`,
      );
      return res.json(entries);
    } else {
      return res
        .status(400)
        .json({ error: "Unsupported export format. Use 'csv' or 'json'" });
    }
  } catch (error) {
    console.error("Detailed export error:", error);
    console.error("Error stack:", error.stack);
    res.status(500).json({
      error: "Server error during export",
      details: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
  }
});

// Export single transaction as JSON with financial year
router.get("/export/:id/json", authenticateToken, async (req, res) => {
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
        ap.FullName as ApprovedByName,
        fy.FYName,
        fy.StartDate as FYStartDate,
        fy.EndDate as FYEndDate
      FROM JournalEntries je
      JOIN VoucherTypes vt ON je.VTypeID = vt.VTypeID
      LEFT JOIN Users u ON je.CreatedBy = u.UserID
      LEFT JOIN Users ap ON je.ApprovedBy = ap.UserID
      JOIN FinancialYears fy ON je.FYID = fy.FYID
      WHERE je.EntryID = ? AND je.IsCancelled = 0
    `,
      [id],
    );

    if (!entry) {
      return res.status(404).json({ error: "Entry not found" });
    }

    const details = await db.all(
      `
      SELECT 
        ed.*, 
        l.LedgerName, 
        l.LedgerCode,
        l.BalanceType as LedgerType,
        sg.SubName as GroupName
      FROM EntryDetails ed
      JOIN Ledgers l ON ed.LedgerID = l.LedgerID
      LEFT JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
      WHERE ed.EntryID = ?
    `,
      [id],
    );

    entry.details = details;

    res.setHeader("Content-Type", "application/json");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=transaction_${entry.VoucherNo}.json`,
    );
    res.json(entry);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error during export" });
  }
});

export default router;
