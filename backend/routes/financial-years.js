import express from "express";
import { getDb } from "../database.js";
import { authenticateToken } from "../middleware/auth.js";
import { body, validationResult } from "express-validator";

const router = express.Router();

// Get all financial years
router.get("/", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const fiscalYears = await db.all(` 
      SELECT * FROM FinancialYears  
      ORDER BY StartDate DESC 
    `);
    res.json(fiscalYears);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get active financial year
router.get("/active", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const activeFY = await db.get(` 
      SELECT * FROM FinancialYears  
      WHERE IsActive = 1 
    `);
    res.json(activeFY);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Create financial year
router.post(
  "/",
  authenticateToken,
  [
    body("FYName").notEmpty().trim(),
    body("StartDate").isISO8601(),
    body("EndDate").isISO8601(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = await getDb();
    const { FYName, StartDate, EndDate, IsActive = 0, Notes } = req.body;

    try {
      // If this is active, deactivate others
      if (IsActive) {
        await db.run(`UPDATE FinancialYears SET IsActive = 0`);
      }

      const result = await db.run(
        ` 
      INSERT INTO FinancialYears (FYName, StartDate, EndDate, IsActive, Notes) 
      VALUES (?, ?, ?, ?, ?) 
    `,
        [FYName, StartDate, EndDate, IsActive, Notes],
      );

      res.json({
        id: result.lastID,
        message: "Financial year created successfully",
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Update financial year
router.put("/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { id } = req.params;
  const { IsActive, IsClosed } = req.body;

  try {
    if (IsActive === 1) {
      // Deactivate all others
      await db.run(`UPDATE FinancialYears SET IsActive = 0`);
    }

    await db.run(
      ` 
      UPDATE FinancialYears  
      SET IsActive = COALESCE(?, IsActive), 
          IsClosed = COALESCE(?, IsClosed), 
          UpdatedAt = CURRENT_TIMESTAMP 
      WHERE FYID = ? 
    `,
      [IsActive, IsClosed, id],
    );

    res.json({ message: "Financial year updated successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
