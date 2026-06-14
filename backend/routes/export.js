// import express from "express";
// import { getDb } from "../database.js";
// import { authenticateToken } from "../middleware/auth.js";
// import ExcelJS from "exceljs";
// import PDFDocument from "pdfkit";

// const router = express.Router();

// // ==================== HELPER FUNCTIONS ====================

// function formatCurrency(amount) {
//   return new Intl.NumberFormat("en-US", {
//     style: "currency",
//     currency: "USD",
//     minimumFractionDigits: 2,
//   }).format(amount || 0);
// }

// function formatDate(date) {
//   if (!date) return "";
//   const d = new Date(date);
//   return d.toLocaleDateString("en-US");
// }

// async function addLogoToWorkbook(workbook, worksheet) {
//   try {
//     // Add logo if exists (optional)
//     const logoImage = workbook.addImage({
//       filename: "./assets/logo.png",
//       extension: "png",
//     });
//     worksheet.addImage(logoImage, "A1:G1");
//   } catch (error) {
//     // Logo not found, skip
//   }
// }

// // ==================== TRIAL BALANCE EXPORT ====================

// router.get("/trial-balance", authenticateToken, async (req, res) => {
//   const db = await getDb();
//   const { fyid, startDate, endDate, format = "excel" } = req.query;

//   try {
//     let query = `
//       SELECT 
//         l.AccCode,
//         l.AccName,
//         sg.SubName as GroupName,
//         l.OpeningBalance,
//         l.BalanceType,
//         COALESCE(SUM(CASE WHEN je.IsCancelled = 0 THEN ed.Debit ELSE 0 END), 0) as TotalDebit,
//         COALESCE(SUM(CASE WHEN je.IsCancelled = 0 THEN ed.Credit ELSE 0 END), 0) as TotalCredit
//       FROM Ledgers l
//       LEFT JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
//       LEFT JOIN EntryDetails ed ON l.AcNo = ed.AcNo
//       LEFT JOIN JournalEntries je ON ed.EntryID = je.EntryID
//       WHERE l.IsActive = 1
//     `;
//     const params = [];

//     if (fyid) {
//       query += ` AND je.FYID = ?`;
//       params.push(fyid);
//     }
//     if (startDate && endDate) {
//       query += ` AND je.EntryDate BETWEEN ? AND ?`;
//       params.push(startDate, endDate);
//     }

//     query += ` GROUP BY l.AcNo ORDER BY l.AccName`;
//     const data = await db.all(query, params);

//     const processedData = data.map((item) => {
//       let closingBalance;
//       if (item.BalanceType === "Dr") {
//         closingBalance =
//           (item.OpeningBalance || 0) +
//           (item.TotalDebit || 0) -
//           (item.TotalCredit || 0);
//       } else {
//         closingBalance =
//           (item.OpeningBalance || 0) +
//           (item.TotalCredit || 0) -
//           (item.TotalDebit || 0);
//       }
//       return {
//         ...item,
//         OpeningBalance: item.OpeningBalance || 0,
//         TotalDebit: item.TotalDebit || 0,
//         TotalCredit: item.TotalCredit || 0,
//         ClosingBalance: closingBalance,
//       };
//     });

//     if (format === "excel") {
//       const workbook = new ExcelJS.Workbook();
//       workbook.creator = "Accounting System";
//       workbook.created = new Date();

//       const worksheet = workbook.addWorksheet("Trial Balance");

//       // Style for header
//       const headerStyle = {
//         font: { bold: true, size: 12, color: { argb: "FFFFFFFF" } },
//         fill: {
//           type: "pattern",
//           pattern: "solid",
//           fgColor: { argb: "FF4F46E5" },
//         },
//         alignment: { horizontal: "center" },
//       };

//       // Add title
//       worksheet.mergeCells("A1:H1");
//       worksheet.getCell("A1").value = "TRIAL BALANCE";
//       worksheet.getCell("A1").font = { bold: true, size: 16 };
//       worksheet.getCell("A1").alignment = { horizontal: "center" };

//       worksheet.mergeCells("A2:H2");
//       worksheet.getCell("A2").value =
//         `Generated on: ${new Date().toLocaleString()}`;
//       worksheet.getCell("A2").alignment = { horizontal: "center" };
//       worksheet.getCell("A2").font = { size: 10, italic: true };

//       // Headers
//       const headers = [
//         "Account Code",
//         "Account Name",
//         "Group",
//         "Opening Balance",
//         "Balance Type",
//         "Total Debit",
//         "Total Credit",
//         "Closing Balance",
//       ];
//       const headerRow = worksheet.addRow(headers);
//       headerRow.eachCell((cell) => {
//         cell.style = headerStyle;
//       });

//       // Data rows
//       processedData.forEach((item) => {
//         const row = worksheet.addRow([
//           item.AccCode,
//           item.AccName,
//           item.GroupName || "Uncategorized",
//           item.OpeningBalance,
//           item.BalanceType,
//           item.TotalDebit,
//           item.TotalCredit,
//           item.ClosingBalance,
//         ]);
//         row.eachCell((cell, colNumber) => {
//           if (colNumber >= 4 && colNumber <= 8) {
//             cell.numFmt = "#,##0.00";
//             cell.alignment = { horizontal: "right" };
//           }
//         });
//       });

//       // Add totals row
//       const totalRow = worksheet.addRow([
//         "",
//         "",
//         "TOTALS",
//         processedData.reduce((s, i) => s + i.OpeningBalance, 0),
//         "",
//         processedData.reduce((s, i) => s + i.TotalDebit, 0),
//         processedData.reduce((s, i) => s + i.TotalCredit, 0),
//         processedData.reduce((s, i) => s + i.ClosingBalance, 0),
//       ]);
//       totalRow.eachCell((cell) => {
//         cell.font = { bold: true };
//         if (cell.col >= 4 && cell.col <= 8) {
//           cell.numFmt = "#,##0.00";
//           cell.alignment = { horizontal: "right" };
//         }
//       });

//       // Auto-size columns
//       worksheet.columns.forEach((column) => {
//         let maxLength = 0;
//         column.eachCell({ includeEmpty: true }, (cell) => {
//           const columnLength = cell.value ? cell.value.toString().length : 10;
//           if (columnLength > maxLength) maxLength = columnLength;
//         });
//         column.width = Math.min(maxLength + 2, 30);
//       });

//       res.setHeader(
//         "Content-Type",
//         "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
//       );
//       res.setHeader(
//         "Content-Disposition",
//         "attachment; filename=trial-balance.xlsx",
//       );
//       await workbook.xlsx.write(res);
//       res.end();
//     } else if (format === "pdf") {
//       const doc = new PDFDocument({
//         margin: 50,
//         size: "A4",
//         layout: "landscape",
//       });
//       res.setHeader("Content-Type", "application/pdf");
//       res.setHeader(
//         "Content-Disposition",
//         "attachment; filename=trial-balance.pdf",
//       );
//       doc.pipe(res);

//       // Title
//       doc
//         .fontSize(18)
//         .font("Helvetica-Bold")
//         .text("TRIAL BALANCE", { align: "center" });
//       doc
//         .fontSize(10)
//         .font("Helvetica")
//         .text(`Generated on: ${new Date().toLocaleString()}`, {
//           align: "center",
//         });
//       doc.moveDown();

//       // Table headers
//       const headersPDF = [
//         "Code",
//         "Account Name",
//         "Group",
//         "Opening",
//         "Type",
//         "Debit",
//         "Credit",
//         "Closing",
//       ];
//       const columnWidths = [40, 80, 60, 50, 30, 50, 50, 50];

//       let y = doc.y;
//       let x = 50;

//       // Draw header background
//       doc
//         .rect(
//           x,
//           y - 2,
//           columnWidths.reduce((a, b) => a + b, 0),
//           20,
//         )
//         .fill("#4F46E5");
//       doc.fillColor("white").fontSize(9).font("Helvetica-Bold");

//       headersPDF.forEach((header, i) => {
//         doc.text(header, x + 2, y, {
//           width: columnWidths[i] - 4,
//           align: "left",
//         });
//         x += columnWidths[i];
//       });

//       doc.fillColor("black").font("Helvetica");
//       y += 20;

//       // Draw rows
//       processedData.forEach((item, idx) => {
//         x = 50;
//         if (y > doc.page.height - 50) {
//           doc.addPage();
//           y = 50;
//         }

//         // Alternate row colors
//         if (idx % 2 === 0) {
//           doc
//             .rect(
//               x,
//               y - 2,
//               columnWidths.reduce((a, b) => a + b, 0),
//               18,
//             )
//             .fill("#F9FAFB");
//           doc.fillColor("black");
//         } else {
//           doc.fillColor("black");
//         }

//         doc.fontSize(8);
//         doc.text(item.AccCode || "", x + 2, y, { width: columnWidths[0] - 4 });
//         x += columnWidths[0];
//         doc.text((item.AccName || "").substring(0, 20), x + 2, y, {
//           width: columnWidths[1] - 4,
//         });
//         x += columnWidths[1];
//         doc.text((item.GroupName || "").substring(0, 15), x + 2, y, {
//           width: columnWidths[2] - 4,
//         });
//         x += columnWidths[2];
//         doc.text(item.OpeningBalance.toFixed(2), x + 2, y, {
//           width: columnWidths[3] - 4,
//           align: "right",
//         });
//         x += columnWidths[3];
//         doc.text(item.BalanceType, x + 2, y, {
//           width: columnWidths[4] - 4,
//           align: "center",
//         });
//         x += columnWidths[4];
//         doc.text(item.TotalDebit.toFixed(2), x + 2, y, {
//           width: columnWidths[5] - 4,
//           align: "right",
//         });
//         x += columnWidths[5];
//         doc.text(item.TotalCredit.toFixed(2), x + 2, y, {
//           width: columnWidths[6] - 4,
//           align: "right",
//         });
//         x += columnWidths[6];
//         doc.text(item.ClosingBalance.toFixed(2), x + 2, y, {
//           width: columnWidths[7] - 4,
//           align: "right",
//         });

//         y += 18;
//       });

//       doc.end();
//     }
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// // ==================== PROFIT & LOSS EXPORT ====================

// router.get("/profit-loss", authenticateToken, async (req, res) => {
//   const db = await getDb();
//   const { fyid, startDate, endDate, format = "excel" } = req.query;

//   try {
//     let dateCondition = "";
//     const params = [];

//     if (startDate && endDate) {
//       dateCondition = "AND je.EntryDate BETWEEN ? AND ?";
//       params.push(startDate, endDate);
//     } else if (fyid) {
//       dateCondition = "AND je.FYID = ?";
//       params.push(fyid);
//     }

//     // Get revenue
//     const revenue = await db.all(
//       `
//       SELECT l.AccName, COALESCE(SUM(CASE WHEN je.IsCancelled = 0 AND l.BalanceType = 'Cr' 
//         THEN ed.Credit - ed.Debit ELSE 0 END), 0) as Amount
//       FROM Ledgers l
//       JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
//       JOIN Groups g ON sg.GroupID = g.GroupID
//       JOIN subMain sm ON g.SubPrimID = sm.SubPrimID
//       JOIN Main m ON sm.PrimID = m.PrimID
//       LEFT JOIN EntryDetails ed ON l.AcNo = ed.AcNo
//       LEFT JOIN JournalEntries je ON ed.EntryID = je.EntryID
//       WHERE m.PrimName = 'Income' AND l.IsActive = 1 ${dateCondition}
//       GROUP BY l.AcNo, l.AccName
//     `,
//       params,
//     );

//     // Get expenses
//     const expenses = await db.all(
//       `
//       SELECT l.AccName, COALESCE(SUM(CASE WHEN je.IsCancelled = 0 AND l.BalanceType = 'Dr' 
//         THEN ed.Debit - ed.Credit ELSE 0 END), 0) as Amount
//       FROM Ledgers l
//       JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
//       JOIN Groups g ON sg.GroupID = g.GroupID
//       JOIN subMain sm ON g.SubPrimID = sm.SubPrimID
//       JOIN Main m ON sm.PrimID = m.PrimID
//       LEFT JOIN EntryDetails ed ON l.AcNo = ed.AcNo
//       LEFT JOIN JournalEntries je ON ed.EntryID = je.EntryID
//       WHERE m.PrimName = 'Expenses' AND l.IsActive = 1 ${dateCondition}
//       GROUP BY l.AcNo, l.AccName
//     `,
//       params,
//     );

//     const totalRevenue = revenue.reduce((s, i) => s + Math.abs(i.Amount), 0);
//     const totalExpenses = expenses.reduce((s, i) => s + Math.abs(i.Amount), 0);
//     const netProfit = totalRevenue - totalExpenses;

//     if (format === "excel") {
//       const workbook = new ExcelJS.Workbook();
//       const worksheet = workbook.addWorksheet("Profit & Loss");

//       // Title
//       worksheet.mergeCells("A1:C1");
//       worksheet.getCell("A1").value = "PROFIT & LOSS STATEMENT";
//       worksheet.getCell("A1").font = { bold: true, size: 16 };
//       worksheet.getCell("A1").alignment = { horizontal: "center" };

//       worksheet.mergeCells("A2:C2");
//       worksheet.getCell("A2").value =
//         `Generated on: ${new Date().toLocaleString()}`;
//       worksheet.getCell("A2").alignment = { horizontal: "center" };

//       // Revenue section
//       worksheet.addRow([]);
//       worksheet.getCell("A4").value = "REVENUE";
//       worksheet.getCell("A4").font = {
//         bold: true,
//         size: 12,
//         color: { argb: "FF00AA00" },
//       };

//       revenue.forEach((item, idx) => {
//         worksheet.addRow([item.AccName, "", formatCurrency(item.Amount)]);
//       });
//       worksheet.addRow(["", "TOTAL REVENUE", formatCurrency(totalRevenue)]);
//       worksheet.getCell(`A${5 + revenue.length}`).font = { bold: true };
//       worksheet.getCell(`C${5 + revenue.length}`).font = { bold: true };

//       // Expenses section
//       worksheet.addRow([]);
//       worksheet.getCell(`A${7 + revenue.length}`).value = "EXPENSES";
//       worksheet.getCell(`A${7 + revenue.length}`).font = {
//         bold: true,
//         size: 12,
//         color: { argb: "FFFF0000" },
//       };

//       expenses.forEach((item, idx) => {
//         worksheet.addRow([item.AccName, "", formatCurrency(item.Amount)]);
//       });
//       worksheet.addRow(["", "TOTAL EXPENSES", formatCurrency(totalExpenses)]);
//       worksheet.getCell(`A${8 + revenue.length + expenses.length}`).font = {
//         bold: true,
//       };
//       worksheet.getCell(`C${8 + revenue.length + expenses.length}`).font = {
//         bold: true,
//       };

//       // Net Profit
//       worksheet.addRow([]);
//       worksheet.addRow(["", "NET PROFIT / (LOSS)", formatCurrency(netProfit)]);
//       const netRow = worksheet.lastRow;
//       netRow.getCell(2).font = { bold: true, size: 12 };
//       netRow.getCell(3).font = { bold: true, size: 12 };
//       netRow.getCell(3).font = {
//         color: { argb: netProfit >= 0 ? "FF00AA00" : "FFFF0000" },
//       };

//       // Auto-size columns
//       worksheet.columns = [{ width: 40 }, { width: 20 }, { width: 20 }];

//       res.setHeader(
//         "Content-Type",
//         "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
//       );
//       res.setHeader(
//         "Content-Disposition",
//         "attachment; filename=profit-loss.xlsx",
//       );
//       await workbook.xlsx.write(res);
//       res.end();
//     } else if (format === "pdf") {
//       const doc = new PDFDocument({ margin: 50, size: "A4" });
//       res.setHeader("Content-Type", "application/pdf");
//       res.setHeader(
//         "Content-Disposition",
//         "attachment; filename=profit-loss.pdf",
//       );
//       doc.pipe(res);

//       doc
//         .fontSize(18)
//         .font("Helvetica-Bold")
//         .text("PROFIT & LOSS STATEMENT", { align: "center" });
//       doc
//         .fontSize(10)
//         .font("Helvetica")
//         .text(`Generated on: ${new Date().toLocaleString()}`, {
//           align: "center",
//         });
//       doc.moveDown();

//       // Revenue section
//       doc
//         .fontSize(12)
//         .font("Helvetica-Bold")
//         .fillColor("green")
//         .text("REVENUE", { underline: true });
//       doc.fillColor("black").fontSize(10).font("Helvetica");

//       revenue.forEach((item) => {
//         doc.text(`${item.AccName}: ${formatCurrency(item.Amount)}`, {
//           indent: 20,
//         });
//       });
//       doc.moveDown(0.5);
//       doc
//         .font("Helvetica-Bold")
//         .text(`Total Revenue: ${formatCurrency(totalRevenue)}`, { indent: 20 });
//       doc.moveDown();

//       // Expenses section
//       doc
//         .fontSize(12)
//         .font("Helvetica-Bold")
//         .fillColor("red")
//         .text("EXPENSES", { underline: true });
//       doc.fillColor("black").fontSize(10).font("Helvetica");

//       expenses.forEach((item) => {
//         doc.text(`${item.AccName}: ${formatCurrency(item.Amount)}`, {
//           indent: 20,
//         });
//       });
//       doc.moveDown(0.5);
//       doc
//         .font("Helvetica-Bold")
//         .text(`Total Expenses: ${formatCurrency(totalExpenses)}`, {
//           indent: 20,
//         });
//       doc.moveDown();

//       // Net Profit
//       doc.fontSize(14).font("Helvetica-Bold");
//       if (netProfit >= 0) {
//         doc
//           .fillColor("green")
//           .text(`NET PROFIT: ${formatCurrency(netProfit)}`, {
//             align: "center",
//           });
//       } else {
//         doc
//           .fillColor("red")
//           .text(`NET LOSS: ${formatCurrency(Math.abs(netProfit))}`, {
//             align: "center",
//           });
//       }

//       doc.end();
//     }
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// // ==================== BALANCE SHEET EXPORT ====================

// router.get("/balance-sheet", authenticateToken, async (req, res) => {
//   const db = await getDb();
//   const { asOnDate, fyid, format = "excel" } = req.query;
//   const targetDate = asOnDate || new Date().toISOString().split("T")[0];

//   try {
//     // Get assets
//     const assets = await db.all(
//       `
//       SELECT l.AccName, l.OpeningBalance, l.BalanceType, sg.SubName as GroupName,
//         COALESCE(SUM(CASE WHEN je.EntryDate <= ? AND je.IsCancelled = 0 THEN
//           CASE WHEN l.BalanceType = 'Dr' THEN ed.Debit - ed.Credit
//           ELSE ed.Credit - ed.Debit END
//         ELSE 0 END), 0) as PeriodChange
//       FROM Ledgers l
//       JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
//       JOIN Groups g ON sg.GroupID = g.GroupID
//       JOIN subMain sm ON g.SubPrimID = sm.SubPrimID
//       JOIN Main m ON sm.PrimID = m.PrimID
//       LEFT JOIN EntryDetails ed ON l.AcNo = ed.AcNo
//       LEFT JOIN JournalEntries je ON ed.EntryID = je.EntryID
//       WHERE m.PrimName = 'Assets' AND l.IsActive = 1
//       GROUP BY l.AcNo
//     `,
//       [targetDate],
//     );

//     // Get liabilities
//     const liabilities = await db.all(
//       `
//       SELECT l.AccName, l.OpeningBalance, l.BalanceType, sg.SubName as GroupName,
//         COALESCE(SUM(CASE WHEN je.EntryDate <= ? AND je.IsCancelled = 0 THEN
//           CASE WHEN l.BalanceType = 'Cr' THEN ed.Credit - ed.Debit
//           ELSE ed.Debit - ed.Credit END
//         ELSE 0 END), 0) as PeriodChange
//       FROM Ledgers l
//       JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
//       JOIN Groups g ON sg.GroupID = g.GroupID
//       JOIN subMain sm ON g.SubPrimID = sm.SubPrimID
//       JOIN Main m ON sm.PrimID = m.PrimID
//       LEFT JOIN EntryDetails ed ON l.AcNo = ed.AcNo
//       LEFT JOIN JournalEntries je ON ed.EntryID = je.EntryID
//       WHERE m.PrimName = 'Liabilities' AND l.IsActive = 1
//       GROUP BY l.AcNo
//     `,
//       [targetDate],
//     );

//     // Get equity
//     const equity = await db.all(
//       `
//       SELECT l.AccName, l.OpeningBalance, l.BalanceType,
//         COALESCE(SUM(CASE WHEN je.EntryDate <= ? AND je.IsCancelled = 0 THEN
//           CASE WHEN l.BalanceType = 'Cr' THEN ed.Credit - ed.Debit
//           ELSE ed.Debit - ed.Credit END
//         ELSE 0 END), 0) as PeriodChange
//       FROM Ledgers l
//       JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
//       LEFT JOIN EntryDetails ed ON l.AcNo = ed.AcNo
//       LEFT JOIN JournalEntries je ON ed.EntryID = je.EntryID
//       WHERE sg.SubName = 'Equity' AND l.IsActive = 1
//       GROUP BY l.AcNo
//     `,
//       [targetDate],
//     );

//     const processItems = (items) => {
//       return items.map((item) => {
//         let closingBalance;
//         if (item.BalanceType === "Dr" || item.BalanceType === "Cr") {
//           if (item.BalanceType === "Dr") {
//             closingBalance = item.OpeningBalance + item.PeriodChange;
//           } else {
//             closingBalance = item.OpeningBalance + item.PeriodChange;
//           }
//         } else {
//           closingBalance = item.OpeningBalance + item.PeriodChange;
//         }
//         return { ...item, closingBalance: Math.abs(closingBalance) };
//       });
//     };

//     const processedAssets = processItems(assets);
//     const processedLiabilities = processItems(liabilities);
//     const processedEquity = processItems(equity);

//     const totalAssets = processedAssets.reduce(
//       (s, i) => s + i.closingBalance,
//       0,
//     );
//     const totalLiabilities = processedLiabilities.reduce(
//       (s, i) => s + i.closingBalance,
//       0,
//     );
//     const totalEquity = processedEquity.reduce(
//       (s, i) => s + i.closingBalance,
//       0,
//     );

//     if (format === "excel") {
//       const workbook = new ExcelJS.Workbook();

//       // Assets sheet
//       const assetsSheet = workbook.addWorksheet("Assets");
//       assetsSheet.mergeCells("A1:C1");
//       assetsSheet.getCell("A1").value = "ASSETS";
//       assetsSheet.getCell("A1").font = { bold: true, size: 14 };

//       processedAssets.forEach((item, idx) => {
//         assetsSheet.addRow([
//           item.AccName,
//           "",
//           formatCurrency(item.closingBalance),
//         ]);
//       });
//       assetsSheet.addRow(["", "TOTAL ASSETS", formatCurrency(totalAssets)]);
//       assetsSheet.lastRow.getCell(2).font = { bold: true };
//       assetsSheet.lastRow.getCell(3).font = { bold: true };

//       // Liabilities sheet
//       const liabilitiesSheet = workbook.addWorksheet("Liabilities");
//       liabilitiesSheet.mergeCells("A1:C1");
//       liabilitiesSheet.getCell("A1").value = "LIABILITIES";
//       liabilitiesSheet.getCell("A1").font = { bold: true, size: 14 };

//       processedLiabilities.forEach((item, idx) => {
//         liabilitiesSheet.addRow([
//           item.AccName,
//           "",
//           formatCurrency(item.closingBalance),
//         ]);
//       });
//       liabilitiesSheet.addRow([
//         "",
//         "TOTAL LIABILITIES",
//         formatCurrency(totalLiabilities),
//       ]);
//       liabilitiesSheet.lastRow.getCell(2).font = { bold: true };
//       liabilitiesSheet.lastRow.getCell(3).font = { bold: true };

//       // Equity sheet
//       const equitySheet = workbook.addWorksheet("Equity");
//       equitySheet.mergeCells("A1:C1");
//       equitySheet.getCell("A1").value = "EQUITY";
//       equitySheet.getCell("A1").font = { bold: true, size: 14 };

//       processedEquity.forEach((item, idx) => {
//         equitySheet.addRow([
//           item.AccName,
//           "",
//           formatCurrency(item.closingBalance),
//         ]);
//       });
//       equitySheet.addRow(["", "TOTAL EQUITY", formatCurrency(totalEquity)]);
//       equitySheet.lastRow.getCell(2).font = { bold: true };
//       equitySheet.lastRow.getCell(3).font = { bold: true };

//       // Summary sheet
//       const summarySheet = workbook.addWorksheet("Summary");
//       summarySheet.mergeCells("A1:B1");
//       summarySheet.getCell("A1").value = "BALANCE SHEET SUMMARY";
//       summarySheet.getCell("A1").font = { bold: true, size: 14 };

//       summarySheet.addRow(["As At Date", formatDate(targetDate)]);
//       summarySheet.addRow([]);
//       summarySheet.addRow(["Total Assets", formatCurrency(totalAssets)]);
//       summarySheet.addRow([
//         "Total Liabilities",
//         formatCurrency(totalLiabilities),
//       ]);
//       summarySheet.addRow(["Total Equity", formatCurrency(totalEquity)]);
//       summarySheet.addRow([
//         "Total Liabilities + Equity",
//         formatCurrency(totalLiabilities + totalEquity),
//       ]);
//       summarySheet.addRow([]);
//       summarySheet.addRow([
//         "Difference",
//         formatCurrency(
//           Math.abs(totalAssets - (totalLiabilities + totalEquity)),
//         ),
//       ]);

//       res.setHeader(
//         "Content-Type",
//         "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
//       );
//       res.setHeader(
//         "Content-Disposition",
//         "attachment; filename=balance-sheet.xlsx",
//       );
//       await workbook.xlsx.write(res);
//       res.end();
//     } else if (format === "pdf") {
//       const doc = new PDFDocument({ margin: 50, size: "A4" });
//       res.setHeader("Content-Type", "application/pdf");
//       res.setHeader(
//         "Content-Disposition",
//         "attachment; filename=balance-sheet.pdf",
//       );
//       doc.pipe(res);

//       doc
//         .fontSize(18)
//         .font("Helvetica-Bold")
//         .text("BALANCE SHEET", { align: "center" });
//       doc
//         .fontSize(10)
//         .font("Helvetica")
//         .text(`As At: ${formatDate(targetDate)}`, { align: "center" });
//       doc.text(`Generated on: ${new Date().toLocaleString()}`, {
//         align: "center",
//       });
//       doc.moveDown();

//       // Assets
//       doc
//         .fontSize(12)
//         .font("Helvetica-Bold")
//         .fillColor("green")
//         .text("ASSETS", { underline: true });
//       doc.fillColor("black").fontSize(9).font("Helvetica");
//       processedAssets.forEach((item) => {
//         doc.text(`${item.AccName}: ${formatCurrency(item.closingBalance)}`, {
//           indent: 20,
//         });
//       });
//       doc.moveDown(0.5);
//       doc
//         .font("Helvetica-Bold")
//         .text(`TOTAL ASSETS: ${formatCurrency(totalAssets)}`, { indent: 20 });
//       doc.moveDown();

//       // Liabilities
//       doc
//         .fontSize(12)
//         .font("Helvetica-Bold")
//         .fillColor("red")
//         .text("LIABILITIES", { underline: true });
//       doc.fillColor("black").fontSize(9).font("Helvetica");
//       processedLiabilities.forEach((item) => {
//         doc.text(`${item.AccName}: ${formatCurrency(item.closingBalance)}`, {
//           indent: 20,
//         });
//       });
//       doc.moveDown(0.5);
//       doc
//         .font("Helvetica-Bold")
//         .text(`TOTAL LIABILITIES: ${formatCurrency(totalLiabilities)}`, {
//           indent: 20,
//         });
//       doc.moveDown();

//       // Equity
//       doc
//         .fontSize(12)
//         .font("Helvetica-Bold")
//         .fillColor("blue")
//         .text("EQUITY", { underline: true });
//       doc.fillColor("black").fontSize(9).font("Helvetica");
//       processedEquity.forEach((item) => {
//         doc.text(`${item.AccName}: ${formatCurrency(item.closingBalance)}`, {
//           indent: 20,
//         });
//       });
//       doc.moveDown(0.5);
//       doc
//         .font("Helvetica-Bold")
//         .text(`TOTAL EQUITY: ${formatCurrency(totalEquity)}`, { indent: 20 });
//       doc.moveDown();

//       // Summary
//       doc
//         .fontSize(12)
//         .font("Helvetica-Bold")
//         .text("SUMMARY", { underline: true });
//       doc.fontSize(10).font("Helvetica");
//       doc.text(
//         `Total Liabilities + Equity: ${formatCurrency(totalLiabilities + totalEquity)}`,
//       );
//       const diff = totalAssets - (totalLiabilities + totalEquity);
//       if (Math.abs(diff) < 0.01) {
//         doc.fillColor("green").text("✓ Balance Sheet is balanced");
//       } else {
//         doc
//           .fillColor("red")
//           .text(`✗ Difference: ${formatCurrency(Math.abs(diff))}`);
//       }

//       doc.end();
//     }
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// // ==================== LEDGERS EXPORT ====================

// router.get("/ledgers", authenticateToken, async (req, res) => {
//   const db = await getDb();
//   const { format = "excel" } = req.query;

//   try {
//     const ledgers = await db.all(`
//       SELECT l.AccCode, l.AccName, sg.SubName as GroupName, l.OpeningBalance, l.BalanceType,
//         l.Address, l.Phone, l.Email, l.HasGST, l.GSTIN, l.IsBankAccount, l.BankName,
//         l.AccountNumber, l.IFSCcode, l.IsActive, l.Description
//       FROM Ledgers l
//       LEFT JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
//       ORDER BY l.AccName
//     `);

//     if (format === "excel") {
//       const workbook = new ExcelJS.Workbook();
//       const worksheet = workbook.addWorksheet("Ledgers");

//       // Title
//       worksheet.mergeCells("A1:P1");
//       worksheet.getCell("A1").value = "LEDGERS LIST";
//       worksheet.getCell("A1").font = { bold: true, size: 16 };

//       worksheet.mergeCells("A2:P2");
//       worksheet.getCell("A2").value =
//         `Generated on: ${new Date().toLocaleString()}`;

//       // Headers
//       const headers = [
//         "Code",
//         "Name",
//         "Group",
//         "Opening Balance",
//         "Type",
//         "Address",
//         "Phone",
//         "Email",
//         "GST",
//         "GSTIN",
//         "Bank Account",
//         "Bank Name",
//         "Account No",
//         "IFSC",
//         "Active",
//         "Description",
//       ];
//       const headerRow = worksheet.addRow(headers);
//       headerRow.eachCell((cell) => {
//         cell.font = { bold: true };
//         cell.fill = {
//           type: "pattern",
//           pattern: "solid",
//           fgColor: { argb: "FFE5E7EB" },
//         };
//       });

//       // Data rows
//       ledgers.forEach((ledger) => {
//         worksheet.addRow([
//           ledger.AccCode,
//           ledger.AccName,
//           ledger.GroupName || "-",
//           ledger.OpeningBalance || 0,
//           ledger.BalanceType || "-",
//           ledger.Address || "-",
//           ledger.Phone || "-",
//           ledger.Email || "-",
//           ledger.HasGST ? "Yes" : "No",
//           ledger.GSTIN || "-",
//           ledger.IsBankAccount ? "Yes" : "No",
//           ledger.BankName || "-",
//           ledger.AccountNumber || "-",
//           ledger.IFSCcode || "-",
//           ledger.IsActive ? "Yes" : "No",
//           (ledger.Description || "-").substring(0, 50),
//         ]);
//       });

//       // Auto-size columns
//       worksheet.columns.forEach((column) => {
//         let maxLength = 0;
//         column.eachCell({ includeEmpty: true }, (cell) => {
//           const columnLength = cell.value ? cell.value.toString().length : 10;
//           if (columnLength > maxLength) maxLength = columnLength;
//         });
//         column.width = Math.min(maxLength + 2, 25);
//       });

//       res.setHeader(
//         "Content-Type",
//         "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
//       );
//       res.setHeader("Content-Disposition", "attachment; filename=ledgers.xlsx");
//       await workbook.xlsx.write(res);
//       res.end();
//     } else if (format === "pdf") {
//       const doc = new PDFDocument({
//         margin: 50,
//         size: "A4",
//         layout: "landscape",
//       });
//       res.setHeader("Content-Type", "application/pdf");
//       res.setHeader("Content-Disposition", "attachment; filename=ledgers.pdf");
//       doc.pipe(res);

//       doc
//         .fontSize(16)
//         .font("Helvetica-Bold")
//         .text("LEDGERS LIST", { align: "center" });
//       doc
//         .fontSize(10)
//         .font("Helvetica")
//         .text(`Generated on: ${new Date().toLocaleString()}`, {
//           align: "center",
//         });
//       doc.moveDown();

//       const columns = ["Code", "Name", "Group", "Balance"];
//       const columnWidths = [40, 80, 60, 50];

//       let y = doc.y;
//       let x = 50;

//       doc
//         .rect(
//           x,
//           y - 2,
//           columnWidths.reduce((a, b) => a + b, 0),
//           20,
//         )
//         .fill("#4F46E5");
//       doc.fillColor("white").fontSize(9).font("Helvetica-Bold");

//       columns.forEach((header, i) => {
//         doc.text(header, x + 2, y, { width: columnWidths[i] - 4 });
//         x += columnWidths[i];
//       });

//       doc.fillColor("black").font("Helvetica");
//       y += 20;

//       ledgers.slice(0, 100).forEach((ledger, idx) => {
//         x = 50;
//         if (y > doc.page.height - 50) {
//           doc.addPage();
//           y = 50;
//         }

//         if (idx % 2 === 0) {
//           doc
//             .rect(
//               x,
//               y - 2,
//               columnWidths.reduce((a, b) => a + b, 0),
//               18,
//             )
//             .fill("#F9FAFB");
//           doc.fillColor("black");
//         }

//         doc.fontSize(8);
//         doc.text((ledger.AccCode || "").substring(0, 10), x + 2, y, {
//           width: columnWidths[0] - 4,
//         });
//         x += columnWidths[0];
//         doc.text((ledger.AccName || "").substring(0, 20), x + 2, y, {
//           width: columnWidths[1] - 4,
//         });
//         x += columnWidths[1];
//         doc.text((ledger.GroupName || "").substring(0, 15), x + 2, y, {
//           width: columnWidths[2] - 4,
//         });
//         x += columnWidths[2];
//         doc.text(formatCurrency(ledger.OpeningBalance || 0), x + 2, y, {
//           width: columnWidths[3] - 4,
//           align: "right",
//         });

//         y += 18;
//       });

//       doc.end();
//     }
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// export default router;
