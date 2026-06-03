// import express from "express";
// import { getDb } from "../database.js";
// import { authenticateToken } from "../middleware/auth.js";
// import { body, validationResult } from "express-validator";

// const router = express.Router();

// // Get all ledgers
// router.get("/", authenticateToken, async (req, res) => {
//   const db = await getDb();

//   try {
//     const ledgers = await db.all(`
//       SELECT l.*, sg.SubName as GroupName
//       FROM Ledgers l
//       LEFT JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID
//       WHERE l.IsActive = 1
//       ORDER BY l.AccName
//     `);
//     res.json(ledgers);
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// // Create new ledger
// router.post(
//   "/",
//   authenticateToken,
//   [
//     body("AccName").notEmpty().trim(),
//     body("AccCode").notEmpty().trim(),
//     body("SubGroupID").isInt(),
//     body("OpeningBalance").optional().isFloat(),
//     body("BalanceType").optional().isIn(["Dr", "Cr"]),
//   ],
//   async (req, res) => {
//     const errors = validationResult(req);
//     if (!errors.isEmpty()) {
//       return res.status(400).json({ errors: errors.array() });
//     }

//     const db = await getDb();
//     const {
//       AccName,
//       AccCode,
//       SubGroupID,
//       OpeningBalance = 0,
//       BalanceType = "Dr",
//       Address,
//       Phone,
//       Email,
//       HasGST = 0,
//       GSTIN,
//       IsBankAccount = 0,
//       BankName,
//       AccountNumber,
//       IFSCcode,
//       Description,
//     } = req.body;

//     try {
//       const result = await db.run(
//         `
//       INSERT INTO Ledgers (
//         AccName, AccCode, SubGroupID, OpeningBalance, BalanceType,
//         Address, Phone, Email, HasGST, GSTIN, IsBankAccount,
//         BankName, AccountNumber, IFSCcode, Description, CreatedBy
//       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
//     `,
//         [
//           AccName,
//           AccCode,
//           SubGroupID,
//           OpeningBalance,
//           BalanceType,
//           Address,
//           Phone,
//           Email,
//           HasGST,
//           GSTIN,
//           IsBankAccount,
//           BankName,
//           AccountNumber,
//           IFSCcode,
//           Description,
//           req.user.userId,
//         ],
//       );

//       // Audit log
//       await db.run(
//         `
//       INSERT INTO AuditLog (UserID, Action, TableName, RecordID, NewValue)
//       VALUES (?, 'INSERT', 'Ledgers', ?, ?)
//     `,
//         [req.user.userId, result.lastID, JSON.stringify(req.body)],
//       );

//       res.json({ id: result.lastID, message: "Ledger created successfully" });
//     } catch (error) {
//       console.error(error);
//       res.status(500).json({ error: "Server error" });
//     }
//   },
// );

// // Get ledger groups hierarchy
// router.get("/groups", authenticateToken, async (req, res) => {
//   const db = await getDb();

//   try {
//     const hierarchy = await db.all(`
//       SELECT
//         m.PrimID, m.PrimName,
//         sm.SubPrimID, sm.SubName,
//         g.GroupID, g.GroupName,
//         sg.SubGroupID, sg.SubName as SubGroupName
//       FROM Main m
//       LEFT JOIN subMain sm ON m.PrimID = sm.PrimID
//       LEFT JOIN Groups g ON sm.SubPrimID = g.SubPrimID
//       LEFT JOIN SubGroups sg ON g.GroupID = sg.GroupID
//       WHERE m.IsActive = 1
//       ORDER BY m.PrimID, sm.SubPrimID, g.GroupID, sg.SubGroupID
//     `);
//     res.json(hierarchy);
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// export default router;
