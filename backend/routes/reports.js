import express from "express";
import { getDb } from "../database.js";
import { authenticateToken } from "../middleware/auth.js";

const router = express.Router();

// Trial Balance
router.get("/trial-balance", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { fyid } = req.query;

  try {
    const trialBalance = await db.all(` 
      SELECT  
        l.LedgerID, 
        l.LedgerName, 
        l.LedgerCode, 
        sg.SubName as GroupName, 
        l.OpeningBalance, 
        l.BalanceType, 
        COALESCE(SUM(CASE WHEN je.IsCancelled = 0 THEN ed.Debit ELSE 0 END), 0) as TotalDebit, 
        COALESCE(SUM(CASE WHEN je.IsCancelled = 0 THEN ed.Credit ELSE 0 END), 0) as TotalCredit 
      FROM Ledgers l 
      LEFT JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID 
      LEFT JOIN EntryDetails ed ON l.LedgerID = ed.LedgerID 
      LEFT JOIN JournalEntries je ON ed.EntryID = je.EntryID 
      WHERE l.IsActive = 1 
      GROUP BY l.LedgerID, l.LedgerName, l.LedgerCode, sg.SubName, l.OpeningBalance, l.BalanceType 
      ORDER BY l.LedgerName 
    `);

    // Calculate final balances
    const result = trialBalance.map((item) => {
      let closingBalance = 0;
      if (item.BalanceType === "Dr") {
        closingBalance =
          item.OpeningBalance + item.TotalDebit - item.TotalCredit;
      } else {
        closingBalance =
          item.OpeningBalance + item.TotalCredit - item.TotalDebit;
      }
      return { ...item, closingBalance };
    });

    res.json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Dashboard summary - COMPLETE CORRECTED VERSION
router.get("/dashboard", authenticateToken, async (req, res) => {
  const db = await getDb();

  try {
    // 1. Get current financial year
    const currentFY = await db.get(` 
      SELECT 
        FYID,
        FYName, 
        StartDate, 
        EndDate, 
        IsActive 
      FROM FinancialYears 
      WHERE IsActive = 1 
      LIMIT 1
    `);

    // 2. Get total debit, credit and transaction count
    const totals = await db.get(` 
      SELECT  
        COALESCE(SUM(ed.Debit), 0) as TotalDebit, 
        COALESCE(SUM(ed.Credit), 0) as TotalCredit, 
        COUNT(DISTINCT je.EntryID) as TransactionCount 
      FROM JournalEntries je
      INNER JOIN EntryDetails ed ON je.EntryID = ed.EntryID
      WHERE (je.IsCancelled = 0 OR je.IsCancelled IS NULL)
    `);

    // 3. Get bank balance (Fixed version)
    let bankBalance = 0;

    // First check if IsBankAccount column exists
    try {
      const tableInfo = await db.get(`PRAGMA table_info(Ledgers)`);
      const hasIsBankAccount =
        tableInfo && tableInfo.some((col) => col.name === "IsBankAccount");

      if (hasIsBankAccount) {
        // Use IsBankAccount column if it exists
        const bankResult = await db.get(` 
          SELECT  
            COALESCE(SUM(ed.Debit), 0) - COALESCE(SUM(ed.Credit), 0) as Balance 
          FROM Ledgers l 
          LEFT JOIN EntryDetails ed ON l.LedgerID = ed.LedgerID 
          LEFT JOIN JournalEntries je ON ed.EntryID = je.EntryID 
          WHERE l.IsBankAccount = 1 
            AND l.IsActive = 1 
            AND (je.IsCancelled = 0 OR je.IsCancelled IS NULL)
        `);
        bankBalance = bankResult?.Balance || 0;
      } else {
        // Alternative: Get balance from bank-related ledgers
        const bankResult = await db.get(` 
          SELECT  
            COALESCE(SUM(ed.Debit), 0) - COALESCE(SUM(ed.Credit), 0) as Balance 
          FROM Ledgers l 
          LEFT JOIN EntryDetails ed ON l.LedgerID = ed.LedgerID 
          LEFT JOIN JournalEntries je ON ed.EntryID = je.EntryID 
          WHERE (l.LedgerName LIKE '%Bank%' OR l.LedgerName LIKE '%Cash%')
            AND l.IsActive = 1 
            AND (je.IsCancelled = 0 OR je.IsCancelled IS NULL)
        `);
        bankBalance = bankResult?.Balance || 0;
      }
    } catch (bankError) {
      console.error("Bank balance error:", bankError);
      bankBalance = 0;
    }

    // 4. Get recent transactions with proper debit/credit amounts
    const recentTransactions = await db.all(` 
      SELECT 
        je.EntryID,
        je.EntryDate,
        je.VoucherNo,
        vt.VoucherName,
        je.Narration,
        je.CreatedBy,
        u.FullName as CreatedByName,
        COALESCE(SUM(ed.Debit), 0) as TotDr,
        COALESCE(SUM(ed.Credit), 0) as TotCr
      FROM JournalEntries je 
      INNER JOIN VoucherTypes vt ON je.VTypeID = vt.VTypeID 
      LEFT JOIN EntryDetails ed ON je.EntryID = ed.EntryID
      LEFT JOIN Users u ON je.CreatedBy = u.UserID 
      WHERE (je.IsCancelled = 0 OR je.IsCancelled IS NULL)
      GROUP BY 
        je.EntryID, 
        je.EntryDate, 
        je.VoucherNo, 
        vt.VoucherName, 
        je.Narration, 
        je.CreatedBy, 
        u.FullName
      ORDER BY je.EntryDate DESC, je.EntryID DESC 
      LIMIT 10 
    `);

    // Send the response
    res.json({
      currentFY: currentFY || null,
      totals: {
        TotalDebit: totals?.TotalDebit || 0,
        TotalCredit: totals?.TotalCredit || 0,
        TransactionCount: totals?.TransactionCount || 0,
      },
      bankBalance: bankBalance,
      recentTransactions: recentTransactions || [],
    });
  } catch (error) {
    console.error("Dashboard API Error Details:", {
      message: error.message,
      stack: error.stack,
      code: error.code,
    });

    // Send a more helpful error response
    res.status(500).json({
      error: "Failed to fetch dashboard data",
      message: error.message,
      // Return empty data structure to prevent frontend crashes
      currentFY: null,
      totals: {
        TotalDebit: 0,
        TotalCredit: 0,
        TransactionCount: 0,
      },
      bankBalance: 0,
      recentTransactions: [],
    });
  }
});

// ==================== LEDGER STATEMENT (GENERAL LEDGER) ====================

// Get ledger statement with all transactions
router.get("/ledger-statement", authenticateToken, async (req, res) => {
  const db = await getDb();
  const {
    ledgerId,
    startDate,
    endDate,
    fyid,
    showRunningBalance = "true",
    page = 1,
    limit = 100,
  } = req.query;

  try {
    // Get ledger details
    const ledger = await db.get(
      `
      SELECT 
        l.*, 
        sg.SubName as GroupName,
        sg.NormalSide as GroupNormalSide
      FROM Ledgers l
      LEFT JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
      WHERE l.LedgerID = ? AND l.IsActive = 1
    `,
      [ledgerId],
    );

    if (!ledger) {
      return res.status(404).json({ error: "Ledger not found" });
    }

    // Build date conditions
    let dateCondition = "";
    let params = [ledgerId];
    let closingParams = [ledgerId];

    if (startDate && endDate) {
      dateCondition = "AND je.EntryDate BETWEEN ? AND ?";
      params.push(startDate, endDate);
      closingParams.push(endDate);
    } else if (fyid) {
      const fy = await db.get(
        "SELECT StartDate, EndDate FROM FinancialYears WHERE FYID = ?",
        [fyid],
      );
      if (fy) {
        dateCondition = "AND je.EntryDate BETWEEN ? AND ?";
        params.push(fy.StartDate, fy.EndDate);
        closingParams.push(fy.EndDate);
      }
    }

    // Get opening balance before the period
    let openingBalanceBefore = 0;
    let openingBalanceType = ledger.BalanceType;

    if (startDate) {
      const openingResult = await db.get(
        `
        SELECT 
          COALESCE(SUM(
            CASE 
              WHEN l.BalanceType = 'Dr' THEN ed.Debit - ed.Credit
              ELSE ed.Credit - ed.Debit
            END
          ), 0) as netChange
        FROM EntryDetails ed
        JOIN JournalEntries je ON ed.EntryID = je.EntryID
        JOIN Ledgers l ON ed.LedgerID = l.LedgerID
        WHERE l.LedgerID = ? AND je.EntryDate < ? AND je.IsCancelled = 0
      `,
        [ledgerId, startDate],
      );

      openingBalanceBefore =
        ledger.OpeningBalance + (openingResult?.netChange || 0);
    } else {
      openingBalanceBefore = ledger.OpeningBalance;
    }

    // Get opening balance for display (always use Dr/Cr format)
    const openingBalanceDr =
      openingBalanceBefore > 0 && openingBalanceType === "Dr"
        ? openingBalanceBefore
        : 0;
    const openingBalanceCr =
      openingBalanceBefore > 0 && openingBalanceType === "Cr"
        ? openingBalanceBefore
        : 0;
    const openingBalanceDrNegative =
      openingBalanceBefore < 0 && openingBalanceType === "Dr"
        ? -openingBalanceBefore
        : 0;
    const openingBalanceCrNegative =
      openingBalanceBefore < 0 && openingBalanceType === "Cr"
        ? -openingBalanceBefore
        : 0;

    // Get all transactions for the period
    const offset = (page - 1) * limit;

    let transactionsQuery = `
      SELECT 
        je.EntryID,
        je.EntryDate,
        je.VoucherNo,
        vt.VoucherName as VoucherType,
        je.Narration,
        ed.DetailID,
        ed.Debit,
        ed.Credit,
        ed.Description as LineDescription,
        CASE WHEN je.IsCancelled = 1 THEN 1 ELSE 0 END as IsCancelled,
        je.CancelReason,
        u.FullName as CreatedByName
      FROM EntryDetails ed
      JOIN JournalEntries je ON ed.EntryID = je.EntryID
      JOIN VoucherTypes vt ON je.VTypeID = vt.VTypeID
      LEFT JOIN Users u ON je.CreatedBy = u.UserID
      WHERE ed.LedgerID = ? 
        AND je.IsCancelled = 0
        ${dateCondition}
      ORDER BY je.EntryDate ASC, je.EntryID ASC
      LIMIT ? OFFSET ?
    `;

    let transactions = await db.all(transactionsQuery, [
      ...params,
      limit,
      offset,
    ]);

    // Get total count for pagination
    const countResult = await db.get(
      `
      SELECT COUNT(*) as total
      FROM EntryDetails ed
      JOIN JournalEntries je ON ed.EntryID = je.EntryID
      WHERE ed.LedgerID = ? AND je.IsCancelled = 0 ${dateCondition}
    `,
      params,
    );

    // Calculate running balances
    let runningBalance = openingBalanceBefore;
    const transactionsWithBalance = transactions.map((trans) => {
      let balanceChange = 0;

      if (ledger.BalanceType === "Dr") {
        balanceChange = (trans.Debit || 0) - (trans.Credit || 0);
      } else {
        balanceChange = (trans.Credit || 0) - (trans.Debit || 0);
      }

      runningBalance += balanceChange;

      // Format running balance as Dr/Cr
      let runningBalanceDr = 0;
      let runningBalanceCr = 0;

      if (runningBalance > 0 && ledger.BalanceType === "Dr") {
        runningBalanceDr = runningBalance;
      } else if (runningBalance > 0 && ledger.BalanceType === "Cr") {
        runningBalanceCr = runningBalance;
      } else if (runningBalance < 0 && ledger.BalanceType === "Dr") {
        runningBalanceCr = -runningBalance;
      } else if (runningBalance < 0 && ledger.BalanceType === "Cr") {
        runningBalanceDr = -runningBalance;
      }

      return {
        ...trans,
        RunningBalance: runningBalance,
        RunningBalanceDr: runningBalanceDr,
        RunningBalanceCr: runningBalanceCr,
      };
    });

    // Calculate period totals
    const totals = await db.get(
      `
      SELECT 
        COALESCE(SUM(ed.Debit), 0) as TotalDebit,
        COALESCE(SUM(ed.Credit), 0) as TotalCredit
      FROM EntryDetails ed
      JOIN JournalEntries je ON ed.EntryID = je.EntryID
      WHERE ed.LedgerID = ? AND je.IsCancelled = 0 ${dateCondition}
    `,
      params,
    );

    // Calculate closing balance
    const periodChange = totals.TotalDebit - totals.TotalCredit;
    let closingBalance;

    if (ledger.BalanceType === "Dr") {
      closingBalance = openingBalanceBefore + periodChange;
    } else {
      closingBalance = openingBalanceBefore - periodChange;
    }

    const closingBalanceDr =
      closingBalance > 0 && ledger.BalanceType === "Dr"
        ? Math.abs(closingBalance)
        : closingBalance < 0 && ledger.BalanceType === "Cr"
          ? Math.abs(closingBalance)
          : 0;
    const closingBalanceCr =
      closingBalance > 0 && ledger.BalanceType === "Cr"
        ? Math.abs(closingBalance)
        : closingBalance < 0 && ledger.BalanceType === "Dr"
          ? Math.abs(closingBalance)
          : 0;

    res.json({
      ledger: {
        id: ledger.ledgerId,
        code: ledger.LedgerCode,
        name: ledger.LedgerName,
        group: ledger.GroupName,
        normalSide: ledger.BalanceType,
        openingBalance: ledger.OpeningBalance,
        openingBalanceType: ledger.BalanceType,
      },
      period: {
        startDate: startDate || null,
        endDate: endDate || null,
        fyid: fyid || null,
      },
      openingBalance: {
        dr: openingBalanceDr,
        cr: openingBalanceCr,
        drNegative: openingBalanceDrNegative,
        crNegative: openingBalanceCrNegative,
        type: ledger.BalanceType,
      },
      totals: {
        debit: totals.TotalDebit || 0,
        credit: totals.TotalCredit || 0,
      },
      closingBalance: {
        dr: closingBalanceDr,
        cr: closingBalanceCr,
        amount: Math.abs(closingBalance),
        type:
          closingBalance > 0
            ? ledger.BalanceType
            : ledger.BalanceType === "Dr"
              ? "Cr"
              : "Dr",
      },
      transactions: transactionsWithBalance,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: countResult?.total || 0,
        pages: Math.ceil((countResult?.total || 0) / limit),
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Export Ledger Statement to CSV
router.get("/export/ledger-statement", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { ledgerId, startDate, endDate, fyid } = req.query;

  try {
    const ledger = await db.get(
      `
      SELECT l.*, sg.SubName as GroupName
      FROM Ledgers l
      LEFT JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
      WHERE l.LedgerID = ? AND l.IsActive = 1
    `,
      [ledgerId],
    );

    if (!ledger) {
      return res.status(404).json({ error: "Ledger not found" });
    }

    let dateCondition = "";
    let params = [ledgerId];

    if (startDate && endDate) {
      dateCondition = "AND je.EntryDate BETWEEN ? AND ?";
      params.push(startDate, endDate);
    } else if (fyid) {
      const fy = await db.get(
        "SELECT StartDate, EndDate FROM FinancialYears WHERE FYID = ?",
        [fyid],
      );
      if (fy) {
        dateCondition = "AND je.EntryDate BETWEEN ? AND ?";
        params.push(fy.StartDate, fy.EndDate);
      }
    }

    // Get opening balance
    let openingBalanceBefore = ledger.OpeningBalance;
    if (startDate) {
      const openingResult = await db.get(
        `
        SELECT COALESCE(SUM(
          CASE 
            WHEN l.BalanceType = 'Dr' THEN ed.Debit - ed.Credit
            ELSE ed.Credit - ed.Debit
          END
        ), 0) as netChange
        FROM EntryDetails ed
        JOIN JournalEntries je ON ed.EntryID = je.EntryID
        JOIN Ledgers l ON ed.LedgerID = l.LedgerID
        WHERE ed.LedgerID = ? AND je.EntryDate < ? AND je.IsCancelled = 0
      `,
        [ledgerId, startDate],
      );
      openingBalanceBefore =
        ledger.OpeningBalance + (openingResult?.netChange || 0);
    }

    // Get all transactions
    const transactions = await db.all(
      `
      SELECT 
        je.EntryDate,
        je.VoucherNo,
        vt.VoucherName as VoucherType,
        je.Narration,
        ed.Debit,
        ed.Credit,
        ed.Description as LineDescription
      FROM EntryDetails ed
      JOIN JournalEntries je ON ed.EntryID = je.EntryID
      JOIN VoucherTypes vt ON je.VTypeID = vt.VTypeID
      WHERE ed.LedgerID = ? AND je.IsCancelled = 0 ${dateCondition}
      ORDER BY je.EntryDate ASC, je.EntryID ASC
    `,
      params,
    );

    // Calculate running balance
    let runningBalance = openingBalanceBefore;
    const rows = [];

    // Add opening balance row
    rows.push([
      "",
      "",
      "",
      "Opening Balance",
      openingBalanceBefore > 0 && ledger.BalanceType === "Dr"
        ? openingBalanceBefore
        : "",
      openingBalanceBefore > 0 && ledger.BalanceType === "Cr"
        ? openingBalanceBefore
        : "",
      Math.abs(openingBalanceBefore),
    ]);

    for (const trans of transactions) {
      let balanceChange = 0;
      if (ledger.BalanceType === "Dr") {
        balanceChange = (trans.Debit || 0) - (trans.Credit || 0);
      } else {
        balanceChange = (trans.Credit || 0) - (trans.Debit || 0);
      }
      runningBalance += balanceChange;

      rows.push([
        trans.EntryDate,
        trans.VoucherNo,
        trans.VoucherType,
        trans.Narration,
        trans.Debit || 0,
        trans.Credit || 0,
        Math.abs(runningBalance),
      ]);
    }

    const headers = [
      "Date",
      "Voucher No",
      "Type",
      "Narration",
      "Debit",
      "Credit",
      "Balance",
    ];
    const csvContent = [headers, ...rows]
      .map((row) => row.join(","))
      .join("\n");

    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=ledger-${ledger.LedgerCode}-${Date.now()}.csv`,
    );
    res.send(csvContent);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get list of financial years for dropdown
router.get("/financial-years-list", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const years = await db.all(`
      SELECT FYID, FYName, StartDate, EndDate, IsActive 
      FROM FinancialYears 
      ORDER BY StartDate DESC
    `);
    res.json(years);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
