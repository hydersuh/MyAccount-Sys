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

export default router;
