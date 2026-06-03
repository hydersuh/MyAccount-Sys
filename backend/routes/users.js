import express from "express";
import bcrypt from "bcryptjs";
import { getDb } from "../database.js";
import { authenticateToken } from "../middleware/auth.js";
import { body, validationResult } from "express-validator";

const router = express.Router();

// Get all users (Admin only)
router.get("/", authenticateToken, async (req, res) => {
  // Check if user is admin
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Access denied. Admin only." });
  }

  const db = await getDb();
  try {
    const users = await db.all(` 
            SELECT  
                UserID,  
                Username,  
                Email,  
                FullName,  
                Role,  
                IsActive, 
                LastLogin, 
                CreatedAt, 
                UpdatedAt 
            FROM Users  
            ORDER BY UserID 
        `);
    res.json(users);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get single user by ID
router.get("/:id", authenticateToken, async (req, res) => {
  // Check if user is admin or requesting own data
  if (req.user.role !== "admin" && req.user.userId != req.params.id) {
    return res.status(403).json({ error: "Access denied" });
  }

  const db = await getDb();
  try {
    const user = await db.get(
      ` 
            SELECT  
                UserID,  
                Username,  
                Email,  
                FullName,  
                Role,  
                IsActive, 
                LastLogin, 
                CreatedAt, 
                UpdatedAt 
            FROM Users  
            WHERE UserID = ? 
        `,
      [req.params.id],
    );

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(user);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Create new user
router.post(
  "/",
  authenticateToken,
  [
    body("username").notEmpty().trim().isLength({ min: 3, max: 100 }),
    body("password").notEmpty().isLength({ min: 6 }),
    body("email").isEmail().normalizeEmail(),
    body("fullName").notEmpty().trim(),
    body("role").optional().isIn(["admin", "user", "viewer"]),
  ],
  async (req, res) => {
    // Check if user is admin
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Access denied. Admin only." });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = await getDb();
    const { username, password, email, fullName, role = "user" } = req.body;

    try {
      // Check if username already exists
      const existingUser = await db.get(
        "SELECT UserID FROM Users WHERE Username = ? OR Email = ?",
        [username, email],
      );

      if (existingUser) {
        return res
          .status(400)
          .json({ error: "Username or email already exists" });
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      const result = await db.run(
        ` 
            INSERT INTO Users (Username, PasswordHash, Email, FullName, Role, CreatedBy) 
            VALUES (?, ?, ?, ?, ?, ?) 
        `,
        [username, hashedPassword, email, fullName, role, req.user.userId],
      );

      // Audit log
      await db.run(
        ` 
            INSERT INTO AuditLog (UserID, Action, TableName, RecordID, NewValue) 
            VALUES (?, 'INSERT', 'Users', ?, ?) 
        `,
        [
          req.user.userId,
          result.lastID,
          JSON.stringify({ username, email, fullName, role }),
        ],
      );

      res.status(201).json({
        id: result.lastID,
        message: "User created successfully",
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Update user
router.put(
  "/:id",
  authenticateToken,
  [
    body("email").optional().isEmail().normalizeEmail(),
    body("fullName").optional().trim(),
    body("role").optional().isIn(["admin", "user", "viewer"]),
    body("isActive").optional().isBoolean(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = await getDb();
    const { id } = req.params;
    const { email, fullName, role, isActive } = req.body;

    // Check permissions
    if (req.user.role !== "admin" && req.user.userId != id) {
      return res.status(403).json({ error: "Access denied" });
    }

    try {
      // Get old user data for audit
      const oldUser = await db.get("SELECT * FROM Users WHERE UserID = ?", [
        id,
      ]);

      if (!oldUser) {
        return res.status(404).json({ error: "User not found" });
      }

      const updates = [];
      const values = [];

      if (email) {
        updates.push("Email = ?");
        values.push(email);
      }
      if (fullName) {
        updates.push("FullName = ?");
        values.push(fullName);
      }
      if (role && req.user.role === "admin") {
        updates.push("Role = ?");
        values.push(role);
      }
      if (isActive !== undefined && req.user.role === "admin") {
        updates.push("IsActive = ?");
        values.push(isActive ? 1 : 0);
      }

      if (updates.length === 0) {
        return res.status(400).json({ error: "No fields to update" });
      }

      updates.push("UpdatedAt = CURRENT_TIMESTAMP");
      updates.push("UpdatedBy = ?");
      values.push(req.user.userId);
      values.push(id);

      await db.run(
        ` 
            UPDATE Users  
            SET ${updates.join(", ")} 
            WHERE UserID = ? 
        `,
        values,
      );

      // Audit log
      await db.run(
        ` 
            INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue, NewValue) 
            VALUES (?, 'UPDATE', 'Users', ?, ?, ?) 
        `,
        [
          req.user.userId,
          id,
          JSON.stringify(oldUser),
          JSON.stringify(req.body),
        ],
      );

      res.json({ message: "User updated successfully" });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Change password
router.put(
  "/:id/change-password",
  authenticateToken,
  [
    body("currentPassword").notEmpty(),
    body("newPassword").isLength({ min: 6 }),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = await getDb();
    const { id } = req.params;
    const { currentPassword, newPassword } = req.body;

    // Check if user is changing own password or admin
    if (req.user.userId != id && req.user.role !== "admin") {
      return res.status(403).json({ error: "Access denied" });
    }

    try {
      const user = await db.get(
        "SELECT PasswordHash FROM Users WHERE UserID = ?",
        [id],
      );

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // If not admin, verify current password
      if (req.user.userId == id) {
        const isValid = await bcrypt.compare(
          currentPassword,
          user.PasswordHash,
        );
        if (!isValid) {
          return res
            .status(401)
            .json({ error: "Current password is incorrect" });
        }
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);

      await db.run(
        ` 
            UPDATE Users  
            SET PasswordHash = ?, UpdatedAt = CURRENT_TIMESTAMP, UpdatedBy = ? 
            WHERE UserID = ? 
        `,
        [hashedPassword, req.user.userId, id],
      );

      // Audit log
      await db.run(
        ` 
            INSERT INTO AuditLog (UserID, Action, TableName, RecordID, NewValue) 


            VALUES (?, 'CHANGE_PASSWORD', 'Users', ?, ?) 
        `,
        [req.user.userId, id, JSON.stringify({ passwordChanged: true })],
      );

      res.json({ message: "Password changed successfully" });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Delete user (soft delete)
router.delete("/:id", authenticateToken, async (req, res) => {
  // Only admin can delete users
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Access denied. Admin only." });
  }

  const db = await getDb();
  const { id } = req.params;

  // Prevent deleting yourself
  if (req.user.userId == id) {
    return res.status(400).json({ error: "Cannot delete your own account" });
  }

  try {
    const oldUser = await db.get("SELECT * FROM Users WHERE UserID = ?", [id]);

    if (!oldUser) {
      return res.status(404).json({ error: "User not found" });
    }

    await db.run(
      ` 
            UPDATE Users  
            SET IsActive = 0, UpdatedAt = CURRENT_TIMESTAMP, UpdatedBy = ? 
            WHERE UserID = ? 
        `,
      [req.user.userId, id],
    );

    // Audit log

    await db.run(
      ` 
            INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue, NewValue) 
            VALUES (?, 'DELETE', 'Users', ?, ?, ?) 
        `,
      [
        req.user.userId,
        id,
        JSON.stringify(oldUser),
        JSON.stringify({ deleted: true }),
      ],
    );

    res.json({ message: "User deactivated successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
