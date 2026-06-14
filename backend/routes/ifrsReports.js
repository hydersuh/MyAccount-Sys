import express from "express";
import { getDb } from "../database.js";
import { authenticateToken } from "../middleware/auth.js";

const router = express.Router();

// ==================== IFRS 18 FINANCIAL STATEMENTS ====================

// 1. STATEMENT OF PROFIT OR LOSS (Income Statement)
// IFRS 18 allows presentation by nature OR function
router.get("/profit-loss", authenticateToken, async (req, res) => {
  const db = await getDb();
  const {
    fyid,
    startDate,
    endDate,
    presentation = "nature",
    compareWithPrevious = false,
  } = req.query;

  try {
    let dateCondition = "";
    let params = [];

    // Get current period
    let currentPeriod = { startDate, endDate };
    let previousPeriod = null;

    if (fyid) {
      const fy = await db.get(
        "SELECT FYID, FYName, StartDate, EndDate FROM FinancialYears WHERE FYID = ?",
        [fyid],
      );
      if (fy) {
        currentPeriod = { startDate: fy.StartDate, endDate: fy.EndDate };
        dateCondition = "AND je.FYID = ?";
        params.push(fyid);

        // Get previous financial year for comparison
        if (compareWithPrevious === "true") {
          const prevFY = await db.get(
            "SELECT FYID, FYName, StartDate, EndDate FROM FinancialYears WHERE FYID < ? ORDER BY FYID DESC LIMIT 1",
            [fyid],
          );
          if (prevFY) {
            previousPeriod = {
              startDate: prevFY.StartDate,
              endDate: prevFY.EndDate,
              fyid: prevFY.FYID,
            };
          }
        }
      }
    } else if (startDate && endDate) {
      dateCondition = "AND je.EntryDate BETWEEN ? AND ?";
      params.push(startDate, endDate);
    }

    // Get current period data
    const currentData =
      presentation === "nature"
        ? await getProfitLossByNature(db, dateCondition, params)
        : await getProfitLossByFunction(db, dateCondition, params);

    // Get previous period data for comparison
    let previousData = null;
    if (previousPeriod) {
      let prevDateCondition = "AND je.FYID = ?";
      let prevParams = [previousPeriod.fyid];

      previousData =
        presentation === "nature"
          ? await getProfitLossByNature(db, prevDateCondition, prevParams)
          : await getProfitLossByFunction(db, prevDateCondition, prevParams);
    }

    res.json({
      success: true,
      statement: "Statement of Profit or Loss",
      standard: "IFRS 18",
      presentationBasis: presentation,
      reportingPeriod: {
        current: currentPeriod,
        previous: previousPeriod,
      },
      current: currentData,
      previous: previousData,
      hasComparison: !!previousData,
    });
  } catch (error) {
    console.error("Profit/Loss Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 2. STATEMENT OF FINANCIAL POSITION (Balance Sheet)
router.get("/balance-sheet", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { asOnDate, fyid, compareWithPrevious = false } = req.query;

  try {
    let targetDate = asOnDate;
    let previousDate = null;
    let currentFY = null;
    let previousFY = null;

    if (fyid) {
      const fy = await db.get(
        "SELECT FYID, FYName, StartDate, EndDate FROM FinancialYears WHERE FYID = ?",
        [fyid],
      );
      if (fy) {
        targetDate = fy.EndDate;
        currentFY = fy;

        if (compareWithPrevious === "true") {
          previousFY = await db.get(
            "SELECT FYID, FYName, StartDate, EndDate FROM FinancialYears WHERE FYID < ? ORDER BY FYID DESC LIMIT 1",
            [fyid],
          );
          if (previousFY) {
            previousDate = previousFY.EndDate;
          }
        }
      }
    } else if (!targetDate) {
      targetDate = new Date().toISOString().split("T")[0];
    }

    // Get current period data
    const currentData = await getBalanceSheetData(db, targetDate);

    // Get previous period data for comparison
    let previousData = null;
    if (previousDate) {
      previousData = await getBalanceSheetData(db, previousDate);
    }

    res.json({
      success: true,
      statement: "Statement of Financial Position",
      standard: "IFRS 18",
      asAtDate: {
        current: targetDate,
        previous: previousDate,
      },
      current: currentData,
      previous: previousData,
      hasComparison: !!previousData,
      isBalanced: currentData.isBalanced,
    });
  } catch (error) {
    console.error("Balance Sheet Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 3. STATEMENT OF CASH FLOWS (IAS 7)
router.get("/cash-flow", authenticateToken, async (req, res) => {
  const db = await getDb();
  const {
    fyid,
    startDate,
    endDate,
    method = "indirect",
    compareWithPrevious = false,
  } = req.query;

  try {
    let dateCondition = "";
    let params = [];
    let currentPeriod = { startDate, endDate };
    let previousPeriod = null;
    let currentFY = null;

    if (fyid) {
      const fy = await db.get(
        "SELECT FYID, FYName, StartDate, EndDate FROM FinancialYears WHERE FYID = ?",
        [fyid],
      );
      if (fy) {
        currentPeriod = { startDate: fy.StartDate, endDate: fy.EndDate };
        dateCondition = "AND je.FYID = ?";
        params.push(fyid);
        currentFY = fy;

        if (compareWithPrevious === "true") {
          const prevFY = await db.get(
            "SELECT FYID, FYName, StartDate, EndDate FROM FinancialYears WHERE FYID < ? ORDER BY FYID DESC LIMIT 1",
            [fyid],
          );
          if (prevFY) {
            previousPeriod = {
              startDate: prevFY.StartDate,
              endDate: prevFY.EndDate,
            };
          }
        }
      }
    } else if (startDate && endDate) {
      dateCondition = "AND je.EntryDate BETWEEN ? AND ?";
      params.push(startDate, endDate);
    }

    // Get current period data
    const currentData =
      method === "direct"
        ? await getCashFlowDirect(db, dateCondition, params, currentPeriod)
        : await getCashFlowIndirect(db, dateCondition, params, currentPeriod);

    // Get previous period data
    let previousData = null;
    if (previousPeriod) {
      const prevDateCondition = "AND je.EntryDate BETWEEN ? AND ?";
      const prevParams = [previousPeriod.startDate, previousPeriod.endDate];

      previousData =
        method === "direct"
          ? await getCashFlowDirect(
              db,
              prevDateCondition,
              prevParams,
              previousPeriod,
            )
          : await getCashFlowIndirect(
              db,
              prevDateCondition,
              prevParams,
              previousPeriod,
            );
    }

    res.json({
      success: true,
      statement: "Statement of Cash Flows",
      standard: "IAS 7",
      method: method,
      reportingPeriod: {
        current: currentPeriod,
        previous: previousPeriod,
      },
      current: currentData,
      previous: previousData,
      hasComparison: !!previousData,
    });
  } catch (error) {
    console.error("Cash Flow Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 4. STATEMENT OF CHANGES IN EQUITY
router.get("/changes-in-equity", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { fyid, startDate, endDate, compareWithPrevious = false } = req.query;

  try {
    let dateCondition = "";
    let params = [];
    let currentPeriod = { startDate, endDate };
    let previousPeriod = null;

    if (fyid) {
      const fy = await db.get(
        "SELECT FYID, FYName, StartDate, EndDate FROM FinancialYears WHERE FYID = ?",
        [fyid],
      );
      if (fy) {
        currentPeriod = { startDate: fy.StartDate, endDate: fy.EndDate };
        dateCondition = "AND je.FYID = ?";
        params.push(fyid);

        if (compareWithPrevious === "true") {
          const prevFY = await db.get(
            "SELECT FYID, FYName, StartDate, EndDate FROM FinancialYears WHERE FYID < ? ORDER BY FYID DESC LIMIT 1",
            [fyid],
          );
          if (prevFY) {
            previousPeriod = {
              startDate: prevFY.StartDate,
              endDate: prevFY.EndDate,
            };
          }
        }
      }
    }

    const currentData = await getStatementOfChangesEquity(
      db,
      dateCondition,
      params,
      currentPeriod,
    );

    let previousData = null;
    if (previousPeriod) {
      const prevDateCondition = "AND je.EntryDate BETWEEN ? AND ?";
      const prevParams = [previousPeriod.startDate, previousPeriod.endDate];
      previousData = await getStatementOfChangesEquity(
        db,
        prevDateCondition,
        prevParams,
        previousPeriod,
      );
    }

    res.json({
      success: true,
      statement: "Statement of Changes in Equity",
      standard: "IAS 1",
      reportingPeriod: {
        current: currentPeriod,
        previous: previousPeriod,
      },
      current: currentData,
      previous: previousData,
      hasComparison: !!previousData,
    });
  } catch (error) {
    console.error("Changes in Equity Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 5. NOTES TO FINANCIAL STATEMENTS (IFRS Disclosures)
router.get("/notes", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { fyid } = req.query;

  try {
    let fyInfo = null;
    if (fyid) {
      fyInfo = await db.get("SELECT * FROM FinancialYears WHERE FYID = ?", [
        fyid,
      ]);
    }

    const notes = {
      success: true,
      statement: "Notes to the Financial Statements",
      standard: "IFRS (Various)",
      reportingPeriod: fyInfo,

      // Note 1: Accounting Policies
      accountingPolicies: await getAccountingPoliciesIFRS(db),

      // Note 2: Critical Accounting Estimates
      criticalEstimates: getCriticalEstimatesIFRS(),

      // Note 3: Property, Plant & Equipment
      propertyPlantEquipment: await getPPENote(db, fyid),

      // Note 4: Financial Instruments
      financialInstruments: await getFinancialInstrumentsNote(db, fyid),

      // Note 5: Revenue
      revenueNote: await getRevenueNote(db, fyid),

      // Note 6: Expenses by Nature
      expensesNote: await getExpensesNote(db, fyid),

      // Note 7: Related Party Disclosures
      relatedParty: await getRelatedPartyNote(db, fyid),

      // Note 8: Contingencies
      contingencies: await getContingenciesNote(db),

      // Note 9: Subsequent Events
      subsequentEvents: await getSubsequentEventsNote(db),

      // Note 10: Risk Management
      riskManagement: await getRiskManagementNote(db),

      // Note 11: Earnings Per Share
      earningsPerShare: await getEPSNote(db, fyid),
    };

    res.json(notes);
  } catch (error) {
    console.error("Notes Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 6. FINANCIAL RATIOS (IFRS 18 Performance Measures)
router.get("/financial-ratios", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { fyid, startDate, endDate } = req.query;

  try {
    let dateCondition = "";
    let params = [];
    let period = {};

    if (fyid) {
      const fy = await db.get(
        "SELECT StartDate, EndDate FROM FinancialYears WHERE FYID = ?",
        [fyid],
      );
      if (fy) {
        period = fy;
        dateCondition = "AND je.FYID = ?";
        params.push(fyid);
      }
    } else if (startDate && endDate) {
      period = { StartDate: startDate, EndDate: endDate };
      dateCondition = "AND je.EntryDate BETWEEN ? AND ?";
      params.push(startDate, endDate);
    }

    // Get Balance Sheet data
    const balanceSheet = await getBalanceSheetData(db, period.EndDate);

    // Get Profit/Loss data
    const profitLoss = await getProfitLossByNature(db, dateCondition, params);

    const ratios = calculateFinancialRatios(balanceSheet, profitLoss);

    res.json({
      success: true,
      period: period,
      ratios: ratios,
    });
  } catch (error) {
    console.error("Financial Ratios Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 7. EXPORT TO EXCEL/CSV
router.get("/export/:statement", authenticateToken, async (req, res) => {
  const { statement } = req.params;
  const { fyid, startDate, endDate, format = "csv" } = req.query;

  try {
    let data;
    switch (statement) {
      case "profit-loss":
        data = await getProfitLossDataForExport(db, fyid, startDate, endDate);
        break;
      case "balance-sheet":
        data = await getBalanceSheetDataForExport(db, fyid);
        break;
      case "cash-flow":
        data = await getCashFlowDataForExport(db, fyid, startDate, endDate);
        break;
      default:
        return res.status(400).json({ error: "Invalid statement type" });
    }

    if (format === "csv") {
      const csv = convertToCSV(data);
      res.setHeader("Content-Type", "text/csv");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename=${statement}-${Date.now()}.csv`,
      );
      res.send(csv);
    } else {
      res.json(data);
    }
  } catch (error) {
    console.error("Export Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// ==================== HELPER FUNCTIONS ====================

async function getProfitLossByNature(db, dateCondition, params) {
  // Revenue (Income)
  const revenue = await db.all(
    `
    SELECT 
      l.LedgerID,
      l.LedgerName,
      l.LedgerCode,
      sg.SubName as Category,
      COALESCE(SUM(CASE WHEN je.IsCancelled = 0 THEN ed.Credit - ed.Debit ELSE 0 END), 0) as Amount
    FROM Ledgers l
    JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
    JOIN Groups g ON sg.GroupID = g.GroupID
    JOIN subMain sm ON g.SubPrimID = sm.SubPrimID
    JOIN Main m ON sm.PrimID = m.PrimID
    LEFT JOIN EntryDetails ed ON l.LedgerID = ed.LedgerID
    LEFT JOIN JournalEntries je ON ed.EntryID = je.EntryID
    WHERE m.PrimName = 'Income' AND l.IsActive = 1 ${dateCondition}
    GROUP BY l.LedgerID, l.LedgerName, l.LedgerCode, sg.SubName
    HAVING Amount != 0
    ORDER BY Amount DESC
  `,
    params,
  );

  // Expenses by Nature
  const expenses = await db.all(
    `
    SELECT 
      l.LedgerID,
      l.LedgerName,
      l.LedgerCode,
      sg.SubName as Nature,
      COALESCE(SUM(CASE WHEN je.IsCancelled = 0 THEN ed.Debit - ed.Credit ELSE 0 END), 0) as Amount
    FROM Ledgers l
    JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
    JOIN Groups g ON sg.GroupID = g.GroupID
    JOIN subMain sm ON g.SubPrimID = sm.SubPrimID
    JOIN Main m ON sm.PrimID = m.PrimID
    LEFT JOIN EntryDetails ed ON l.LedgerID = ed.LedgerID
    LEFT JOIN JournalEntries je ON ed.EntryID = je.EntryID
    WHERE (m.PrimName = 'Direct Exps' OR m.PrimName = 'Indirect Exps') 
      AND l.IsActive = 1 ${dateCondition}
    GROUP BY l.LedgerID, l.LedgerName, l.LedgerCode, sg.SubName
    HAVING Amount != 0
    ORDER BY sg.SubName, Amount DESC
  `,
    params,
  );

  // Group expenses by nature
  const expensesByNature = {};
  expenses.forEach((exp) => {
    const nature = exp.Nature || "Other Expenses";
    if (!expensesByNature[nature]) {
      expensesByNature[nature] = { items: [], total: 0 };
    }
    expensesByNature[nature].items.push(exp);
    expensesByNature[nature].total += exp.Amount;
  });

  const totalRevenue = revenue.reduce((sum, r) => sum + r.Amount, 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.Amount, 0);
  const profitBeforeTax = totalRevenue - totalExpenses;
  const taxExpense = profitBeforeTax * 0.3; // Example tax rate
  const netProfit = profitBeforeTax - taxExpense;

  return {
    revenue: { items: revenue, total: totalRevenue },
    expensesByNature: expensesByNature,
    totalExpenses: totalExpenses,
    profitBeforeTax: profitBeforeTax,
    taxExpense: taxExpense,
    netProfit: netProfit,
  };
}

async function getProfitLossByFunction(db, dateCondition, params) {
  // Revenue
  const revenue = await db.get(
    `
    SELECT COALESCE(SUM(CASE WHEN je.IsCancelled = 0 THEN ed.Credit - ed.Debit ELSE 0 END), 0) as Amount
    FROM EntryDetails ed
    JOIN JournalEntries je ON ed.EntryID = je.EntryID
    JOIN Ledgers l ON ed.LedgerID = l.LedgerID
    JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
    WHERE sg.SubName = 'Revenue' AND l.IsActive = 1 ${dateCondition}
  `,
    params,
  );

  // Cost of Sales
  const costOfSales = await db.get(
    `
    SELECT COALESCE(SUM(CASE WHEN je.IsCancelled = 0 THEN ed.Debit - ed.Credit ELSE 0 END), 0) as Amount
    FROM EntryDetails ed
    JOIN JournalEntries je ON ed.EntryID = je.EntryID
    JOIN Ledgers l ON ed.LedgerID = l.LedgerID
    JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
    WHERE sg.SubName IN ('Raw Materials', 'Inventory', 'Cost of Goods Sold') AND l.IsActive = 1 ${dateCondition}
  `,
    params,
  );

  // Operating Expenses by function
  const operatingExpenses = await db.all(
    `
    SELECT 
      sg.SubName as Function,
      COALESCE(SUM(CASE WHEN je.IsCancelled = 0 THEN ed.Debit - ed.Credit ELSE 0 END), 0) as Amount
    FROM EntryDetails ed
    JOIN JournalEntries je ON ed.EntryID = je.EntryID
    JOIN Ledgers l ON ed.LedgerID = l.LedgerID
    JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
    WHERE sg.SubName IN ('Employee Benefits', 'Depreciation & Amortization', 'Marketing', 'Administrative', 'Other Expenses')
      AND l.IsActive = 1 ${dateCondition}
    GROUP BY sg.SubName
  `,
    params,
  );

  const totalRevenue = revenue.Amount;
  const totalCostOfSales = costOfSales.Amount;
  const grossProfit = totalRevenue - totalCostOfSales;
  const totalOperatingExpenses = operatingExpenses.reduce(
    (sum, e) => sum + e.Amount,
    0,
  );
  const operatingProfit = grossProfit - totalOperatingExpenses;
  const financeCosts = await getFinanceCosts(db, dateCondition, params);
  const profitBeforeTax = operatingProfit - financeCosts;
  const taxExpense = profitBeforeTax * 0.3;
  const netProfit = profitBeforeTax - taxExpense;

  return {
    revenue: totalRevenue,
    costOfSales: totalCostOfSales,
    grossProfit: grossProfit,
    operatingExpenses: {
      items: operatingExpenses,
      total: totalOperatingExpenses,
    },
    operatingProfit: operatingProfit,
    financeCosts: financeCosts,
    profitBeforeTax: profitBeforeTax,
    taxExpense: taxExpense,
    netProfit: netProfit,
  };
}

async function getBalanceSheetData(db, asOnDate) {
  // Assets
  const assets = await db.all(
    `
    SELECT 
      l.LedgerID,
      l.LedgerName,
      l.LedgerCode,
      sg.SubName as SubGroup,
      CASE 
        WHEN sg.SubName LIKE '%Current Asset%' OR l.LedgerName LIKE '%Cash%' OR l.LedgerName LIKE '%Bank%' OR l.LedgerName LIKE '%Receivable%'
          THEN 'Current Assets'
        ELSE 'Non-Current Assets'
      END as Classification,
      l.OpeningBalance,
      l.BalanceType,
      COALESCE(SUM(CASE WHEN je.EntryDate <= ? AND je.IsCancelled = 0 THEN 
        CASE 
          WHEN l.BalanceType = 'Dr' THEN ed.Debit - ed.Credit
          ELSE 0
        END
        ELSE 0 END), 0) as PeriodChange
    FROM Ledgers l
    JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
    JOIN Groups g ON sg.GroupID = g.GroupID
    JOIN subMain sm ON g.SubPrimID = sm.SubPrimID
    JOIN Main m ON sm.PrimID = m.PrimID
    LEFT JOIN EntryDetails ed ON l.LedgerID = ed.LedgerID
    LEFT JOIN JournalEntries je ON ed.EntryID = je.EntryID
    WHERE m.PrimName = 'Assets' AND l.IsActive = 1
    GROUP BY l.LedgerID, l.LedgerName, l.LedgerCode, sg.SubName, l.OpeningBalance, l.BalanceType
  `,
    [asOnDate],
  );

  // Liabilities
  const liabilities = await db.all(
    `
    SELECT 
      l.LedgerID,
      l.LedgerName,
      l.LedgerCode,
      sg.SubName as SubGroup,
      CASE 
        WHEN sg.SubName LIKE '%Current Liability%' OR l.LedgerName LIKE '%Payable%'
          THEN 'Current Liabilities'
        ELSE 'Non-Current Liabilities'
      END as Classification,
      l.OpeningBalance,
      l.BalanceType,
      COALESCE(SUM(CASE WHEN je.EntryDate <= ? AND je.IsCancelled = 0 THEN 
        CASE 
          WHEN l.BalanceType = 'Cr' THEN ed.Credit - ed.Debit
          ELSE 0
        END
        ELSE 0 END), 0) as PeriodChange
    FROM Ledgers l
    JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
    JOIN Groups g ON sg.GroupID = g.GroupID
    JOIN subMain sm ON g.SubPrimID = sm.SubPrimID
    JOIN Main m ON sm.PrimID = m.PrimID
    LEFT JOIN EntryDetails ed ON l.LedgerID = ed.LedgerID
    LEFT JOIN JournalEntries je ON ed.EntryID = je.EntryID
    WHERE m.PrimName = 'Liabilities' AND l.IsActive = 1
    GROUP BY l.LedgerID, l.LedgerName, l.LedgerCode, sg.SubName, l.OpeningBalance, l.BalanceType
  `,
    [asOnDate],
  );

  // Equity
  const equity = await db.all(
    `
    SELECT 
      l.LedgerID,
      l.LedgerName,
      l.LedgerCode,
      sg.SubName as SubGroup,
      'Equity' as Classification,
      l.OpeningBalance,
      l.BalanceType,
      COALESCE(SUM(CASE WHEN je.EntryDate <= ? AND je.IsCancelled = 0 THEN 
        CASE 
          WHEN l.BalanceType = 'Cr' THEN ed.Credit - ed.Debit
          ELSE 0
        END
        ELSE 0 END), 0) as PeriodChange
    FROM Ledgers l
    JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
    JOIN Groups g ON sg.GroupID = g.GroupID
    JOIN subMain sm ON g.SubPrimID = sm.SubPrimID
    JOIN Main m ON sm.PrimID = m.PrimID
    LEFT JOIN EntryDetails ed ON l.LedgerID = ed.LedgerID
    LEFT JOIN JournalEntries je ON ed.EntryID = je.EntryID
    WHERE m.PrimName = 'Equity' AND l.IsActive = 1
    GROUP BY l.LedgerID, l.LedgerName, l.LedgerCode, sg.SubName, l.OpeningBalance, l.BalanceType
  `,
    [asOnDate],
  );

  const processItems = (items) => {
    return items.map((item) => {
      const closingBalance = Math.abs(item.OpeningBalance + item.PeriodChange);
      return { ...item, closingBalance };
    });
  };

  const processedAssets = processItems(assets);
  const processedLiabilities = processItems(liabilities);
  const processedEquity = processItems(equity);

  // Categorize assets
  const currentAssets = processedAssets.filter(
    (a) => a.Classification === "Current Assets",
  );
  const nonCurrentAssets = processedAssets.filter(
    (a) => a.Classification === "Non-Current Assets",
  );

  // Categorize liabilities
  const currentLiabilities = processedLiabilities.filter(
    (l) => l.Classification === "Current Liabilities",
  );
  const nonCurrentLiabilities = processedLiabilities.filter(
    (l) => l.Classification === "Non-Current Liabilities",
  );

  const totalAssets = processedAssets.reduce(
    (sum, a) => sum + a.closingBalance,
    0,
  );
  const totalLiabilities = processedLiabilities.reduce(
    (sum, l) => sum + l.closingBalance,
    0,
  );
  const totalEquity = processedEquity.reduce(
    (sum, e) => sum + e.closingBalance,
    0,
  );
  const totalLiabilitiesAndEquity = totalLiabilities + totalEquity;

  return {
    assets: {
      total: totalAssets,
      current: {
        items: currentAssets,
        total: currentAssets.reduce((sum, a) => sum + a.closingBalance, 0),
      },
      nonCurrent: {
        items: nonCurrentAssets,
        total: nonCurrentAssets.reduce((sum, a) => sum + a.closingBalance, 0),
      },
    },
    liabilities: {
      total: totalLiabilities,
      current: {
        items: currentLiabilities,
        total: currentLiabilities.reduce((sum, l) => sum + l.closingBalance, 0),
      },
      nonCurrent: {
        items: nonCurrentLiabilities,
        total: nonCurrentLiabilities.reduce(
          (sum, l) => sum + l.closingBalance,
          0,
        ),
      },
    },
    equity: {
      items: processedEquity,
      total: totalEquity,
    },
    totalLiabilitiesAndEquity: totalLiabilitiesAndEquity,
    isBalanced: Math.abs(totalAssets - totalLiabilitiesAndEquity) < 0.01,
  };
}

async function getCashFlowIndirect(db, dateCondition, params, period) {
  // Net Profit before tax
  const profitLoss = await getProfitLossByNature(db, dateCondition, params);
  const profitBeforeTax = profitLoss.profitBeforeTax;

  // Non-cash adjustments
  const depreciation = await db.get(
    `
    SELECT COALESCE(SUM(CASE WHEN je.IsCancelled = 0 THEN ed.Debit - ed.Credit ELSE 0 END), 0) as amount
    FROM EntryDetails ed
    JOIN JournalEntries je ON ed.EntryID = je.EntryID
    JOIN Ledgers l ON ed.LedgerID = l.LedgerID
    WHERE l.LedgerName LIKE '%Depreciation%' ${dateCondition}
  `,
    params,
  );

  // Working capital changes
  const receivableChange = await getWorkingCapitalChange(
    db,
    "Receivable",
    period,
    dateCondition,
    params,
  );
  const payableChange = await getWorkingCapitalChange(
    db,
    "Payable",
    period,
    dateCondition,
    params,
  );
  const inventoryChange = await getWorkingCapitalChange(
    db,
    "Inventory",
    period,
    dateCondition,
    params,
  );

  const adjustments = {
    depreciation: depreciation?.amount || 0,
    receivableChange: receivableChange,
    payableChange: payableChange,
    inventoryChange: inventoryChange,
  };

  const netWorkingCapitalChange =
    -receivableChange + payableChange - inventoryChange;
  const cashFromOperations =
    profitBeforeTax + (depreciation?.amount || 0) + netWorkingCapitalChange;

  // Cash balance
  const openingCash = await getCashBalanceAsOn(db, period.startDate);
  const closingCash = openingCash + cashFromOperations;

  return {
    profitBeforeTax: profitBeforeTax,
    adjustments: adjustments,
    workingCapitalChanges: {
      receivable: receivableChange,
      payable: payableChange,
      inventory: inventoryChange,
      net: netWorkingCapitalChange,
    },
    cashGeneratedFromOperations: cashFromOperations,
    netCashFlow: cashFromOperations,
    cashAndCashEquivalents: {
      opening: openingCash,
      closing: closingCash,
      increase: cashFromOperations,
    },
  };
}

async function getCashFlowDirect(db, dateCondition, params, period) {
  // Direct method implementation
  const receiptsFromCustomers = await db.get(
    `
    SELECT COALESCE(SUM(ed.Debit), 0) as amount
    FROM EntryDetails ed
    JOIN JournalEntries je ON ed.EntryID = je.EntryID
    JOIN Ledgers l ON ed.LedgerID = l.LedgerID
    WHERE (l.LedgerName LIKE '%Cash%' OR l.LedgerName LIKE '%Bank%')
      AND ed.Debit > 0 ${dateCondition}
  `,
    params,
  );

  const paymentsToSuppliers = await db.get(
    `
    SELECT COALESCE(SUM(ed.Credit), 0) as amount
    FROM EntryDetails ed
    JOIN JournalEntries je ON ed.EntryID = je.EntryID
    JOIN Ledgers l ON ed.LedgerID = l.LedgerID
    WHERE l.LedgerName LIKE '%Payable%' AND ed.Credit > 0 ${dateCondition}
  `,
    params,
  );

  const paymentsToEmployees = await db.get(
    `
    SELECT COALESCE(SUM(ed.Credit), 0) as amount
    FROM EntryDetails ed
    JOIN JournalEntries je ON ed.EntryID = je.EntryID
    JOIN Ledgers l ON ed.LedgerID = l.LedgerID
    WHERE l.LedgerName LIKE '%Salary%' AND ed.Credit > 0 ${dateCondition}
  `,
    params,
  );

  const netCashFromOperations =
    (receiptsFromCustomers.amount || 0) -
    ((paymentsToSuppliers.amount || 0) + (paymentsToEmployees.amount || 0));

  const openingCash = await getCashBalanceAsOn(db, period.startDate);
  const closingCash = openingCash + netCashFromOperations;

  return {
    operatingActivities: {
      receiptsFromCustomers: receiptsFromCustomers.amount || 0,
      paymentsToSuppliers: paymentsToSuppliers.amount || 0,
      paymentsToEmployees: paymentsToEmployees.amount || 0,
      netCash: netCashFromOperations,
    },
    netCashFlow: netCashFromOperations,
    cashAndCashEquivalents: {
      opening: openingCash,
      closing: closingCash,
      increase: netCashFromOperations,
    },
  };
}

async function getStatementOfChangesEquity(db, dateCondition, params, period) {
  const openingEquity = await getEquityComponents(db, period.startDate);
  const netProfit = await getNetProfitForPeriod(db, dateCondition, params);
  const ownerTransactions = await getOwnerTransactions(
    db,
    dateCondition,
    params,
  );

  const closingEquity = openingEquity.map((item) => ({
    ...item,
    closingBalance:
      item.openingBalance +
      (item.component === "Retained Earnings" ? netProfit : 0) +
      (item.component === "Share Capital"
        ? ownerTransactions.contributions
        : 0) -
      (item.component === "Retained Earnings"
        ? ownerTransactions.distributions
        : 0),
  }));

  return {
    openingBalance: openingEquity,
    changes: {
      netProfit: netProfit,
      ownerContributions: ownerTransactions.contributions,
      ownerDistributions: ownerTransactions.distributions,
      otherChanges: 0,
    },
    closingBalance: closingEquity,
    totalComprehensiveIncome: netProfit,
  };
}

// ==================== NOTE DISCLOSURES ====================

async function getAccountingPoliciesIFRS(db) {
  return {
    statementOfCompliance:
      "The financial statements have been prepared in accordance with International Financial Reporting Standards (IFRS) as issued by the International Accounting Standards Board (IASB).",
    basisOfMeasurement:
      "The financial statements are prepared on the historical cost basis, except for certain financial instruments that are measured at fair value.",
    functionalCurrency:
      "The financial statements are presented in the company's functional currency.",
    revenueRecognition:
      "Revenue is recognized when control of goods or services is transferred to customers at an amount that reflects the consideration to which the entity expects to be entitled.",
    propertyPlantAndEquipment:
      "PPE is stated at cost less accumulated depreciation and accumulated impairment losses.",
    depreciationMethod:
      "Depreciation is provided on a straight-line basis over the estimated useful lives of the assets.",
    financialInstruments:
      "Financial assets and liabilities are recognized when the entity becomes a party to the contractual provisions of the instrument.",
    impairment:
      "Non-financial assets are assessed for impairment whenever events or changes in circumstances indicate that the carrying amount may not be recoverable.",
    taxation:
      "Income tax expense represents the sum of current tax payable and deferred tax.",
    cashAndCashEquivalents:
      "Cash and cash equivalents include cash in hand, bank balances, and short-term highly liquid investments with maturities of three months or less.",
  };
}

function getCriticalEstimatesIFRS() {
  return {
    description:
      "The preparation of financial statements requires management to make estimates and assumptions that affect reported amounts. Key sources of estimation uncertainty include:",
    estimates: [
      {
        item: "Useful lives of property, plant and equipment",
        description:
          "Management estimates the useful lives of PPE based on expected usage and technical obsolescence.",
      },
      {
        item: "Allowance for credit losses",
        description:
          "Expected credit losses are estimated based on historical credit loss experience and forward-looking information.",
      },
      {
        item: "Inventory valuation",
        description:
          "Inventories are measured at the lower of cost and net realizable value.",
      },
      {
        item: "Income taxes",
        description:
          "Management judgment is required in determining the provision for income taxes and deferred tax assets.",
      },
    ],
  };
}

async function getPPENote(db, fyid) {
  return {
    accountingPolicy:
      "Property, plant and equipment are stated at cost less accumulated depreciation and impairment losses.",
    depreciationRates:
      "Depreciation is provided on a straight-line basis at the following rates:",
    classes: [
      { asset: "Buildings", rate: "5% per annum", usefulLife: "20 years" },
      {
        asset: "Plant & Machinery",
        rate: "15% per annum",
        usefulLife: "7 years",
      },
      {
        asset: "Furniture & Fixtures",
        rate: "10% per annum",
        usefulLife: "10 years",
      },
      {
        asset: "Computer Equipment",
        rate: "33.33% per annum",
        usefulLife: "3 years",
      },
      { asset: "Vehicles", rate: "20% per annum", usefulLife: "5 years" },
    ],
  };
}

async function getFinancialInstrumentsNote(db, fyid) {
  return {
    categories: [
      {
        category: "Financial Assets",
        items: [
          "Cash and cash equivalents",
          "Trade receivables",
          "Other receivables",
        ],
      },
      {
        category: "Financial Liabilities",
        items: ["Trade payables", "Loans and borrowings"],
      },
    ],
    riskExposures: {
      creditRisk:
        "Maximum exposure to credit risk is the carrying amount of financial assets.",
      liquidityRisk:
        "The company maintains sufficient cash and credit facilities to meet obligations.",
      marketRisk:
        "The company is exposed to foreign exchange and interest rate risk.",
    },
  };
}

async function getRevenueNote(db, fyid) {
  return {
    recognitionPolicy:
      "Revenue is recognized when control of goods or services is transferred to the customer.",
    disaggregation: [
      {
        category: "Product Sales",
        description: "Revenue from sale of products",
      },
      { category: "Services", description: "Revenue from services rendered" },
      { category: "Other Income", description: "Miscellaneous income" },
    ],
  };
}

async function getExpensesNote(db, fyid) {
  return {
    byNature: [
      {
        nature: "Raw materials consumed",
        description: "Cost of raw materials used in production",
      },
      {
        nature: "Employee benefits expense",
        description: "Salaries, wages, and other benefits",
      },
      {
        nature: "Depreciation",
        description: "Depreciation on property, plant and equipment",
      },
      {
        nature: "Finance costs",
        description: "Interest expense on loans and borrowings",
      },
      {
        nature: "Other expenses",
        description: "Administrative and selling expenses",
      },
    ],
  };
}

async function getRelatedPartyNote(db, fyid) {
  return {
    description:
      "Transactions with related parties are conducted at arm's length.",
    keyManagementPersonnel:
      "Key management personnel compensation is disclosed in accordance with IAS 24.",
    transactions: [],
  };
}

async function getContingenciesNote(db) {
  return {
    description:
      "There are no material contingent liabilities as at the reporting date.",
    legalProceedings:
      "The company is not involved in any material legal proceedings.",
    guarantees: "No significant guarantees have been issued.",
  };
}

async function getSubsequentEventsNote(db) {
  return {
    description:
      "There are no material subsequent events requiring adjustment or disclosure in these financial statements.",
    events: [],
  };
}

async function getRiskManagementNote(db) {
  return {
    framework:
      "The company has established a risk management framework to identify, measure, and manage risks.",
    categories: {
      creditRisk:
        "Credit risk is managed by dealing with creditworthy counterparties and obtaining collateral where appropriate.",
      liquidityRisk:
        "The company maintains sufficient cash and credit facilities to meet its obligations as they fall due.",
      marketRisk:
        "Market risk is monitored through regular sensitivity analysis.",
    },
  };
}

async function getEPSNote(db, fyid) {
  const netProfit = await getNetProfitForPeriod(db, "", []);
  const sharesOutstanding = 10000; // This should come from Share Capital ledger

  return {
    basic: (netProfit / sharesOutstanding).toFixed(4),
    diluted: (netProfit / sharesOutstanding).toFixed(4),
    weightedAverageShares: sharesOutstanding,
    calculationMethod:
      "Basic EPS is calculated by dividing net profit attributable to ordinary shareholders by the weighted average number of ordinary shares outstanding during the period.",
  };
}

// ==================== UTILITY FUNCTIONS ====================

async function getFinanceCosts(db, dateCondition, params) {
  const result = await db.get(
    `
    SELECT COALESCE(SUM(CASE WHEN je.IsCancelled = 0 THEN ed.Debit - ed.Credit ELSE 0 END), 0) as amount
    FROM EntryDetails ed
    JOIN JournalEntries je ON ed.EntryID = je.EntryID
    JOIN Ledgers l ON ed.LedgerID = l.LedgerID
    WHERE l.LedgerName LIKE '%Interest%' ${dateCondition}
  `,
    params,
  );
  return result?.amount || 0;
}

async function getCashBalanceAsOn(db, asOnDate) {
  if (!asOnDate) return 0;

  const result = await db.get(`
    SELECT COALESCE(SUM(CASE WHEN l.BalanceType = 'Dr' THEN l.OpeningBalance ELSE 0 END), 0) as balance
    FROM Ledgers l
    WHERE (l.LedgerName LIKE '%Cash%' OR l.LedgerName LIKE '%Bank%')
  `);
  return result?.balance || 0;
}

async function getWorkingCapitalChange(
  db,
  type,
  period,
  dateCondition,
  params,
) {
  // Simplified calculation - in production, calculate based on period change
  return 0;
}

async function getEquityComponents(db, asOnDate) {
  const equity = await db.all(`
    SELECT 
      l.LedgerName as component,
      l.OpeningBalance,
      l.BalanceType
    FROM Ledgers l
    JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
    WHERE sg.SubName IN ('Equity', 'Capital', 'Reserves')
  `);

  return equity.map((e) => ({
    component: e.component,
    openingBalance:
      e.BalanceType === "Cr" ? e.OpeningBalance : -e.OpeningBalance,
    closingBalance:
      e.BalanceType === "Cr" ? e.OpeningBalance : -e.OpeningBalance,
  }));
}

async function getNetProfitForPeriod(db, dateCondition, params) {
  const profitLoss = await getProfitLossByNature(db, dateCondition, params);
  return profitLoss.netProfit;
}

async function getOwnerTransactions(db, dateCondition, params) {
  const contributions = await db.get(
    `
    SELECT COALESCE(SUM(ed.Debit), 0) as amount
    FROM EntryDetails ed
    JOIN JournalEntries je ON ed.EntryID = je.EntryID
    JOIN Ledgers l ON ed.LedgerID = l.LedgerID
    WHERE l.LedgerName LIKE '%Capital%' AND ed.Debit > 0 ${dateCondition}
  `,
    params,
  );

  const distributions = await db.get(
    `
    SELECT COALESCE(SUM(ed.Credit), 0) as amount
    FROM EntryDetails ed
    JOIN JournalEntries je ON ed.EntryID = je.EntryID
    JOIN Ledgers l ON ed.LedgerID = l.LedgerID
    WHERE l.LedgerName LIKE '%Dividend%' AND ed.Credit > 0 ${dateCondition}
  `,
    params,
  );

  return {
    contributions: contributions?.amount || 0,
    distributions: distributions?.amount || 0,
  };
}

function calculateFinancialRatios(balanceSheet, profitLoss) {
  const totalAssets = balanceSheet.assets.total;
  const totalLiabilities = balanceSheet.liabilities.total;
  const totalEquity = balanceSheet.equity.total;
  const revenue = profitLoss.revenue.total;
  const netProfit = profitLoss.netProfit;
  const currentAssets = balanceSheet.assets.current.total;
  const currentLiabilities = balanceSheet.liabilities.current.total;

  return {
    profitability: {
      grossProfitMargin: (
        ((profitLoss.grossProfit ||
          profitLoss.revenue.total - profitLoss.totalExpenses) /
          revenue) *
        100
      ).toFixed(2),
      netProfitMargin: ((netProfit / revenue) * 100).toFixed(2),
      returnOnAssets: ((netProfit / totalAssets) * 100).toFixed(2),
      returnOnEquity: ((netProfit / totalEquity) * 100).toFixed(2),
    },
    liquidity: {
      currentRatio: (currentAssets / currentLiabilities).toFixed(2),
      quickRatio: (
        (currentAssets -
          (balanceSheet.assets.current.items?.find((i) =>
            i.LedgerName.includes("Inventory"),
          )?.closingBalance || 0)) /
        currentLiabilities
      ).toFixed(2),
    },
    solvency: {
      debtToEquity: (totalLiabilities / totalEquity).toFixed(2),
      debtToAssets: ((totalLiabilities / totalAssets) * 100).toFixed(2),
    },
    efficiency: {
      assetTurnover: (revenue / totalAssets).toFixed(2),
    },
  };
}

// Export functions for use in other routes
async function getProfitLossDataForExport(db, fyid, startDate, endDate) {
  let dateCondition = "";
  let params = [];

  if (fyid) {
    dateCondition = "AND je.FYID = ?";
    params.push(fyid);
  } else if (startDate && endDate) {
    dateCondition = "AND je.EntryDate BETWEEN ? AND ?";
    params.push(startDate, endDate);
  }

  return await getProfitLossByNature(db, dateCondition, params);
}

async function getBalanceSheetDataForExport(db, fyid) {
  let targetDate;
  if (fyid) {
    const fy = await db.get(
      "SELECT EndDate FROM FinancialYears WHERE FYID = ?",
      [fyid],
    );
    targetDate = fy?.EndDate;
  } else {
    targetDate = new Date().toISOString().split("T")[0];
  }
  return await getBalanceSheetData(db, targetDate);
}

async function getCashFlowDataForExport(db, fyid, startDate, endDate) {
  let dateCondition = "";
  let params = [];
  let period = {};

  if (fyid) {
    const fy = await db.get(
      "SELECT StartDate, EndDate FROM FinancialYears WHERE FYID = ?",
      [fyid],
    );
    if (fy) {
      period = fy;
      dateCondition = "AND je.FYID = ?";
      params.push(fyid);
    }
  } else if (startDate && endDate) {
    period = { startDate, endDate };
    dateCondition = "AND je.EntryDate BETWEEN ? AND ?";
    params.push(startDate, endDate);
  }

  return await getCashFlowIndirect(db, dateCondition, params, period);
}

function convertToCSV(data) {
  // Simple CSV conversion - customize based on data structure
  return JSON.stringify(data);
}

export default router;
