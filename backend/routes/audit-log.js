import express from "express";
import { getDb } from "../database.js";
import { authenticateToken } from "../middleware/auth.js";

const router = express.Router();

// Get all audit logs with filtering and pagination
router.get("/", authenticateToken, async (req, res) => {
  const db = await getDb();
  const {
    page = 1,
    limit = 50,
    tableName,
    userId,
    action,
    startDate,
    endDate,
    sortBy = "Timestamp",
    sortOrder = "DESC",
  } = req.query;

  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    let query = `
      SELECT 
        al.LogID,
        al.UserID,
        al.Action,
        al.TableName,
        al.RecordID,
        al.OldValue,
        al.NewValue,
        al.IPAddress,
        al.UserAgent,
        al.Timestamp,
        u.Username,
        u.FullName
      FROM AuditLog al
      LEFT JOIN Users u ON al.UserID = u.UserID
      WHERE 1=1
    `;

    const params = [];

    if (tableName) {
      query += ` AND al.TableName = ?`;
      params.push(tableName);
    }

    if (userId) {
      query += ` AND al.UserID = ?`;
      params.push(userId);
    }

    if (action) {
      query += ` AND al.Action = ?`;
      params.push(action);
    }

    if (startDate) {
      query += ` AND DATE(al.Timestamp) >= DATE(?)`;
      params.push(startDate);
    }

    if (endDate) {
      query += ` AND DATE(al.Timestamp) <= DATE(?)`;
      params.push(endDate);
    }

    query += ` ORDER BY al.${sortBy} ${sortOrder} LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), offset);

    const logs = await db.all(query, params);

    // Get total count for pagination
    let countQuery = `SELECT COUNT(*) as total FROM AuditLog al WHERE 1=1`;
    const countParams = [];

    if (tableName) {
      countQuery += ` AND al.TableName = ?`;
      countParams.push(tableName);
    }
    if (userId) {
      countQuery += ` AND al.UserID = ?`;
      countParams.push(userId);
    }
    if (action) {
      countQuery += ` AND al.Action = ?`;
      countParams.push(action);
    }
    if (startDate) {
      countQuery += ` AND DATE(al.Timestamp) >= DATE(?)`;
      countParams.push(startDate);
    }
    if (endDate) {
      countQuery += ` AND DATE(al.Timestamp) <= DATE(?)`;
      countParams.push(endDate);
    }

    const total = await db.get(countQuery, countParams);

    // Parse JSON fields for response
    const logsWithParsedData = logs.map((log) => ({
      ...log,
      OldValue: log.OldValue ? JSON.parse(log.OldValue) : null,
      NewValue: log.NewValue ? JSON.parse(log.NewValue) : null,
    }));

    res.json({
      logs: logsWithParsedData,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: total.total,
        pages: Math.ceil(total.total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching audit logs:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get audit log statistics
router.get("/stats", authenticateToken, async (req, res) => {
  const db = await getDb();

  try {
    // Get count by action type
    const actions = await db.all(`
      SELECT 
        Action,
        COUNT(*) as count
      FROM AuditLog
      GROUP BY Action
      ORDER BY count DESC
    `);

    // Get count by table
    const tables = await db.all(`
      SELECT 
        TableName,
        COUNT(*) as count
      FROM AuditLog
      WHERE TableName IS NOT NULL
      GROUP BY TableName
      ORDER BY count DESC
      LIMIT 10
    `);

    // Get daily activity for last 30 days
    const dailyActivity = await db.all(`
      SELECT 
        DATE(Timestamp) as date,
        COUNT(*) as count,
        COUNT(DISTINCT UserID) as uniqueUsers
      FROM AuditLog
      WHERE Timestamp >= DATE('now', '-30 days')
      GROUP BY DATE(Timestamp)
      ORDER BY date DESC
    `);

    // Get recent activity summary
    const recentSummary = await db.all(`
      SELECT 
        Action,
        TableName,
        COUNT(*) as count,
        MAX(Timestamp) as lastOccurrence
      FROM AuditLog
      WHERE Timestamp >= DATE('now', '-7 days')
      GROUP BY Action, TableName
      ORDER BY lastOccurrence DESC
      LIMIT 20
    `);

    // Get user activity ranking
    const userActivity = await db.all(`
      SELECT 
        al.UserID,
        u.Username,
        u.FullName,
        COUNT(*) as actionCount,
        COUNT(DISTINCT DATE(al.Timestamp)) as activeDays
      FROM AuditLog al
      LEFT JOIN Users u ON al.UserID = u.UserID
      WHERE al.UserID IS NOT NULL
      GROUP BY al.UserID
      ORDER BY actionCount DESC
      LIMIT 10
    `);

    res.json({
      actions,
      tables,
      dailyActivity,
      recentSummary,
      userActivity,
      totalLogs: await db.get("SELECT COUNT(*) as count FROM AuditLog"),
    });
  } catch (error) {
    console.error("Error fetching audit log stats:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get audit log by ID
router.get("/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { id } = req.params;

  try {
    const log = await db.get(
      `
      SELECT 
        al.*,
        u.Username,
        u.FullName
      FROM AuditLog al
      LEFT JOIN Users u ON al.UserID = u.UserID
      WHERE al.LogID = ?
    `,
      [id],
    );

    if (!log) {
      return res.status(404).json({ error: "Log entry not found" });
    }

    res.json({
      ...log,
      OldValue: log.OldValue ? JSON.parse(log.OldValue) : null,
      NewValue: log.NewValue ? JSON.parse(log.NewValue) : null,
    });
  } catch (error) {
    console.error("Error fetching audit log:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// Clear old audit logs (admin only)
router.delete("/clear", authenticateToken, async (req, res) => {
  // Check if user is admin
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Access denied. Admin only." });
  }

  const db = await getDb();
  const { daysToKeep = 90 } = req.query; // Keep last 90 days by default

  try {
    const result = await db.run(
      `
      DELETE FROM AuditLog
      WHERE Timestamp < DATE('now', '-' || ? || ' days')
    `,
      [daysToKeep],
    );

    // Log the cleanup action
    await db.run(
      `
      INSERT INTO AuditLog (UserID, Action, TableName, NewValue)
      VALUES (?, 'CLEANUP', 'AuditLog', ?)
    `,
      [
        req.user.userId,
        JSON.stringify({ daysToKeep, deletedCount: result.changes }),
      ],
    );

    res.json({
      message: `Cleared ${result.changes} old audit log entries`,
      deletedCount: result.changes,
    });
  } catch (error) {
    console.error("Error clearing audit logs:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// Export audit logs
router.get("/export/csv", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { startDate, endDate, tableName } = req.query;

  try {
    let query = `
      SELECT 
        al.Timestamp,
        u.Username,
        u.FullName,
        al.Action,
        al.TableName,
        al.RecordID,
        al.OldValue,
        al.NewValue,
        al.IPAddress
      FROM AuditLog al
      LEFT JOIN Users u ON al.UserID = u.UserID
      WHERE 1=1
    `;

    const params = [];

    if (startDate) {
      query += ` AND DATE(al.Timestamp) >= DATE(?)`;
      params.push(startDate);
    }

    if (endDate) {
      query += ` AND DATE(al.Timestamp) <= DATE(?)`;
      params.push(endDate);
    }

    if (tableName) {
      query += ` AND al.TableName = ?`;
      params.push(tableName);
    }

    query += ` ORDER BY al.Timestamp DESC`;

    const logs = await db.all(query, params);

    // Create CSV content
    const headers = [
      "Timestamp",
      "Username",
      "Full Name",
      "Action",
      "Table",
      "Record ID",
      "Old Value",
      "New Value",
      "IP Address",
    ];
    const rows = logs.map((log) => [
      log.Timestamp,
      log.Username || "System",
      log.FullName || "System",
      log.Action,
      log.TableName || "-",
      log.RecordID || "-",
      log.OldValue
        ? JSON.stringify(JSON.parse(log.OldValue)).substring(0, 500)
        : "-",
      log.NewValue
        ? JSON.stringify(JSON.parse(log.NewValue)).substring(0, 500)
        : "-",
      log.IPAddress || "-",
    ]);

    const csvContent = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");

    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=audit-log-${new Date().toISOString().split("T")[0]}.csv`,
    );
    res.send(csvContent);
  } catch (error) {
    console.error("Error exporting audit logs:", error);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
