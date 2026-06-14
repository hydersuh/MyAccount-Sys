import express from "express";
import { getDb } from "../database.js";
import { authenticateToken } from "../middleware/auth.js";
import { body, validationResult } from "express-validator";

const router = express.Router();

// ==================== HELPER FUNCTIONS ====================

// Generate code with padding (e.g., 001, 002, etc.)
function padNumber(num, length = 3) {
  return num.toString().padStart(length, "0");
}

// Generate Main Group Code
async function generateMainCode(db) {
  const result = await db.get(`
    SELECT PrimCode FROM Main 
    WHERE PrimCode GLOB 'M[0-9][0-9][0-9]' 
    ORDER BY CAST(SUBSTR(PrimCode, 2) AS INTEGER) DESC 
    LIMIT 1
  `);

  let nextNum = 1;
  if (result && result.PrimCode) {
    const currentNum = parseInt(result.PrimCode.substring(1));
    nextNum = currentNum + 1;
  }

  return `M${padNumber(nextNum, 3)}`;
}

// Generate Sub-Main Group Code (based on Main code)
async function generateSubMainCode(db, primId) {
  // Get parent main code
  const main = await db.get(
    `
    SELECT PrimCode FROM Main WHERE PrimID = ?
  `,
    [primId],
  );

  if (!main) throw new Error("Main group not found");

  // Get the latest sub-main under this main
  const result = await db.get(
    `
    SELECT SubCode FROM subMain 
    WHERE PrimID = ? AND SubCode GLOB '${main.PrimCode}-S[0-9][0-9][0-9]'
    ORDER BY CAST(SUBSTR(SubCode, INSTR(SubCode, '-S') + 2) AS INTEGER) DESC 
    LIMIT 1
  `,
    [primId],
  );

  let nextNum = 1;
  if (result && result.SubCode) {
    const currentNum = parseInt(result.SubCode.split("-S")[1]);
    nextNum = currentNum + 1;
  }

  return `${main.PrimCode}-S${padNumber(nextNum, 3)}`;
}

// Generate Group Code (based on Sub-Main code)
async function generateGroupCode(db, subPrimId) {
  // Get parent sub-main code
  const subMain = await db.get(
    `
    SELECT sm.SubCode, m.PrimCode 
    FROM subMain sm
    JOIN Main m ON sm.PrimID = m.PrimID
    WHERE sm.SubPrimID = ?
  `,
    [subPrimId],
  );

  if (!subMain) throw new Error("Sub-main group not found");

  // Remove the '-S' part to get base code
  const baseCode = subMain.SubCode.replace("-S", "");

  // Get the latest group under this sub-main
  const result = await db.get(
    `
    SELECT GroupCode FROM Groups 
    WHERE SubPrimID = ? AND GroupCode GLOB '${baseCode}-G[0-9][0-9][0-9]'
    ORDER BY CAST(SUBSTR(GroupCode, INSTR(GroupCode, '-G') + 2) AS INTEGER) DESC 
    LIMIT 1
  `,
    [subPrimId],
  );

  let nextNum = 1;
  if (result && result.GroupCode) {
    const currentNum = parseInt(result.GroupCode.split("-G")[1]);
    nextNum = currentNum + 1;
  }

  return `${baseCode}-G${padNumber(nextNum, 3)}`;
}

// Generate Sub-Group Code (based on Group code)
async function generateSubGroupCode(db, groupId) {
  // Get parent group code
  const group = await db.get(
    `
    SELECT GroupCode FROM Groups WHERE GroupID = ?
  `,
    [groupId],
  );

  if (!group) throw new Error("Group not found");

  // Remove the '-G' part to get base code
  const baseCode = group.GroupCode.replace("-G", "");

  // Get the latest subgroup under this group
  const result = await db.get(
    `
    SELECT SubCode FROM SubGroups 
    WHERE GroupID = ? AND SubCode GLOB '${baseCode}-SG[0-9][0-9][0-9]'
    ORDER BY CAST(SUBSTR(SubCode, INSTR(SubCode, '-SG') + 3) AS INTEGER) DESC 
    LIMIT 1
  `,
    [groupId],
  );

  let nextNum = 1;
  if (result && result.SubCode) {
    const currentNum = parseInt(result.SubCode.split("-SG")[1]);
    nextNum = currentNum + 1;
  }

  return `${baseCode}-SG${padNumber(nextNum, 3)}`;
}

// Generate Ledger Code (based on Sub-Group code)
async function generateLedgerCode(db, subGroupId) {
  // Get parent subgroup code
  const subgroup = await db.get(
    `
    SELECT sg.SubCode, g.GroupCode 
    FROM SubGroups sg
    JOIN Groups g ON sg.GroupID = g.GroupID
    WHERE sg.SubGroupID = ?
  `,
    [subGroupId],
  );

  if (!subgroup) throw new Error("Subgroup not found");

  // Remove the '-SG' part to get base code
  const baseCode = subgroup.SubCode.replace("-SG", "");

  // Get the latest ledger under this subgroup
  const result = await db.get(
    `
    SELECT LedgerCode FROM Ledgers 
    WHERE SubGroupID = ? AND LedgerCode GLOB '${baseCode}-L[0-9][0-9][0-9]'
    ORDER BY CAST(SUBSTR(LedgerCode, INSTR(LedgerCode, '-L') + 2) AS INTEGER) DESC 
    LIMIT 1
  `,
    [subGroupId],
  );

  let nextNum = 1;
  if (result && result.LedgerCode) {
    const currentNum = parseInt(result.LedgerCode.split("-L")[1]);
    nextNum = currentNum + 1;
  }

  return `${baseCode}-L${padNumber(nextNum, 3)}`;
}

// ==================== MAIN GROUPS ====================

// Get all main groups
router.get("/main", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const mainGroups = await db.all(` 
      SELECT * FROM Main  
      WHERE IsActive = 1  
      ORDER BY PrimCode 
    `);
    res.json(mainGroups);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get main group by ID
router.get("/main/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const mainGroup = await db.get(
      "SELECT * FROM Main WHERE PrimID = ? AND IsActive = 1",
      [req.params.id],
    );
    if (!mainGroup) {
      return res.status(404).json({ error: "Main group not found" });
    }
    res.json(mainGroup);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Create main group (code auto-generated)
router.post(
  "/main",
  authenticateToken,
  [body("PrimName").notEmpty().trim(), body("Description").optional().trim()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = await getDb();
    const { PrimName, Description } = req.body;

    try {
      // Generate code automatically
      const PrimCode = await generateMainCode(db);

      // Check if code exists (should be unique but just in case)
      const existing = await db.get(
        "SELECT PrimID FROM Main WHERE PrimCode = ?",
        [PrimCode],
      );
      if (existing) {
        return res
          .status(400)
          .json({ error: "Main group code already exists" });
      }

      const result = await db.run(
        ` 
      INSERT INTO Main (PrimName, PrimCode, Description, CreatedBy) 
      VALUES (?, ?, ?, ?) 
    `,
        [PrimName, PrimCode, Description, req.user.userId],
      );

      // Audit log
      await db.run(
        ` 
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, NewValue) 
      VALUES (?, 'INSERT', 'Main', ?, ?) 
    `,
        [req.user.userId, result.lastID, JSON.stringify(req.body)],
      );

      res.status(201).json({
        id: result.lastID,
        code: PrimCode,
        message: "Main group created successfully",
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Update main group
router.put(
  "/main/:id",
  authenticateToken,
  [
    body("PrimName").optional().trim(),
    body("Description").optional().trim(),
    body("IsActive").optional().isBoolean(),
  ],
  async (req, res) => {
    const db = await getDb();
    const { id } = req.params;

    try {
      const oldData = await db.get("SELECT * FROM Main WHERE PrimID = ?", [id]);
      if (!oldData) {
        return res.status(404).json({ error: "Main group not found" });
      }

      const updates = [];
      const values = [];

      if (req.body.PrimName !== undefined) {
        updates.push("PrimName = ?");
        values.push(req.body.PrimName);
      }
      if (req.body.Description !== undefined) {
        updates.push("Description = ?");
        values.push(req.body.Description);
      }
      if (req.body.IsActive !== undefined) {
        updates.push("IsActive = ?");
        values.push(req.body.IsActive ? 1 : 0);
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
      UPDATE Main  
      SET ${updates.join(", ")} 
      WHERE PrimID = ? 
    `,
        values,
      );

      // Audit log
      await db.run(
        ` 
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue, NewValue) 
      VALUES (?, 'UPDATE', 'Main', ?, ?, ?) 
    `,
        [
          req.user.userId,
          id,
          JSON.stringify(oldData),
          JSON.stringify(req.body),
        ],
      );

      res.json({ message: "Main group updated successfully" });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Delete main group (soft delete)
router.delete("/main/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { id } = req.params;

  try {
    // Check if has children
    const hasChildren = await db.get(
      "SELECT COUNT(*) as count FROM subMain WHERE PrimID = ? AND IsActive = 1",
      [id],
    );
    if (hasChildren.count > 0) {
      return res.status(400).json({
        error:
          "Cannot delete main group with existing sub-main groups. Delete or reassign them first.",
      });
    }

    const oldData = await db.get("SELECT * FROM Main WHERE PrimID = ?", [id]);
    if (!oldData) {
      return res.status(404).json({ error: "Main group not found" });
    }

    await db.run(
      ` 
      UPDATE Main  
      SET IsActive = 0, UpdatedAt = CURRENT_TIMESTAMP, UpdatedBy = ? 
      WHERE PrimID = ? 
    `,
      [req.user.userId, id],
    );

    await db.run(
      ` 
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue, NewValue) 
      VALUES (?, 'DELETE', 'Main', ?, ?, ?) 
    `,
      [
        req.user.userId,
        id,
        JSON.stringify(oldData),
        JSON.stringify({ deleted: true }),
      ],
    );

    res.json({ message: "Main group deleted successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// ==================== SUB MAIN GROUPS ====================

// Get all sub-main groups
router.get("/sub-main", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const subMainGroups = await db.all(` 
      SELECT sm.*, m.PrimName, m.PrimCode as MainCode 
      FROM subMain sm 
      JOIN Main m ON sm.PrimID = m.PrimID 
      WHERE sm.IsActive = 1 
      ORDER BY m.PrimName, sm.SubCode 
    `);
    res.json(subMainGroups);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get sub-main groups by main group
router.get("/sub-main/by-main/:primId", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { primId } = req.params;

  try {
    const subMainGroups = await db.all(
      ` 
      SELECT * FROM subMain  
      WHERE PrimID = ? AND IsActive = 1 
      ORDER BY SubCode 
    `,
      [primId],
    );
    res.json(subMainGroups);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get sub-main group by ID
router.get("/sub-main/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const subMain = await db.get(
      ` 
      SELECT sm.*, m.PrimName  
      FROM subMain sm 
      JOIN Main m ON sm.PrimID = m.PrimID 
      WHERE sm.SubPrimID = ? AND sm.IsActive = 1 
    `,
      [req.params.id],
    );

    if (!subMain) {
      return res.status(404).json({ error: "Sub-main group not found" });
    }
    res.json(subMain);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Create sub-main group (code auto-generated based on parent)
router.post(
  "/sub-main",
  authenticateToken,
  [
    body("PrimID").isInt(),
    body("SubName").notEmpty().trim(),
    body("Description").optional().trim(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = await getDb();
    const { PrimID, SubName, Description } = req.body;

    try {
      // Check if main group exists
      const mainExists = await db.get(
        "SELECT PrimID FROM Main WHERE PrimID = ? AND IsActive = 1",
        [PrimID],
      );
      if (!mainExists) {
        return res.status(400).json({ error: "Invalid main group" });
      }

      // Generate code automatically
      const SubCode = await generateSubMainCode(db, PrimID);

      // Check if code exists (should be unique but just in case)
      const existing = await db.get(
        "SELECT SubPrimID FROM subMain WHERE SubCode = ?",
        [SubCode],
      );
      if (existing) {
        return res
          .status(400)
          .json({ error: "Sub-main group code already exists" });
      }

      const result = await db.run(
        ` 
      INSERT INTO subMain (PrimID, SubName, SubCode, Description, CreatedBy) 
      VALUES (?, ?, ?, ?, ?) 
    `,
        [PrimID, SubName, SubCode, Description, req.user.userId],
      );

      // Audit log
      await db.run(
        ` 
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, NewValue) 
      VALUES (?, 'INSERT', 'subMain', ?, ?) 
    `,
        [req.user.userId, result.lastID, JSON.stringify(req.body)],
      );

      res.status(201).json({
        id: result.lastID,
        code: SubCode,
        message: "Sub-main group created successfully",
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Update sub-main group
router.put(
  "/sub-main/:id",
  authenticateToken,
  [
    body("PrimID").optional().isInt(),
    body("SubName").optional().trim(),
    body("Description").optional().trim(),
    body("IsActive").optional().isBoolean(),
  ],
  async (req, res) => {
    const db = await getDb();
    const { id } = req.params;

    try {
      const oldData = await db.get(
        "SELECT * FROM subMain WHERE SubPrimID = ?",
        [id],
      );
      if (!oldData) {
        return res.status(404).json({ error: "Sub-main group not found" });
      }

      const updates = [];
      const values = [];

      if (req.body.PrimID !== undefined) {
        updates.push("PrimID = ?");
        values.push(req.body.PrimID);
      }
      if (req.body.SubName !== undefined) {
        updates.push("SubName = ?");
        values.push(req.body.SubName);
      }
      if (req.body.Description !== undefined) {
        updates.push("Description = ?");
        values.push(req.body.Description);
      }
      if (req.body.IsActive !== undefined) {
        updates.push("IsActive = ?");
        values.push(req.body.IsActive ? 1 : 0);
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
      UPDATE subMain  
      SET ${updates.join(", ")} 
      WHERE SubPrimID = ? 
    `,
        values,
      );

      await db.run(
        ` 
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue, NewValue) 
      VALUES (?, 'UPDATE', 'subMain', ?, ?, ?) 
    `,
        [
          req.user.userId,
          id,
          JSON.stringify(oldData),
          JSON.stringify(req.body),
        ],
      );

      res.json({ message: "Sub-main group updated successfully" });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Delete sub-main group (soft delete)
router.delete("/sub-main/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { id } = req.params;

  try {
    // Check if has children groups
    const hasChildren = await db.get(
      "SELECT COUNT(*) as count FROM Groups WHERE SubPrimID = ? AND IsActive = 1",
      [id],
    );
    if (hasChildren.count > 0) {
      return res.status(400).json({
        error:
          "Cannot delete sub-main group with existing groups. Delete or reassign them first.",
      });
    }

    const oldData = await db.get("SELECT * FROM subMain WHERE SubPrimID = ?", [
      id,
    ]);
    if (!oldData) {
      return res.status(404).json({ error: "Sub-main group not found" });
    }

    await db.run(
      ` 
      UPDATE subMain  
      SET IsActive = 0, UpdatedAt = CURRENT_TIMESTAMP, UpdatedBy = ? 
      WHERE SubPrimID = ? 
    `,
      [req.user.userId, id],
    );

    await db.run(
      ` 
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue, NewValue) 
      VALUES (?, 'DELETE', 'subMain', ?, ?, ?) 
    `,
      [
        req.user.userId,
        id,
        JSON.stringify(oldData),
        JSON.stringify({ deleted: true }),
      ],
    );

    res.json({ message: "Sub-main group deleted successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// ==================== GROUPS ====================

// Get all groups
router.get("/group", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const groups = await db.all(` 
      SELECT g.*, sm.SubName as SubMainName, m.PrimName as MainName 
      FROM Groups g 
      JOIN subMain sm ON g.SubPrimID = sm.SubPrimID 
      JOIN Main m ON sm.PrimID = m.PrimID 
      WHERE g.IsActive = 1 
      ORDER BY m.PrimName, sm.SubName, g.GroupName 
    `);
    res.json(groups);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get groups by sub-main
router.get(
  "/group/by-submain/:subPrimId",
  authenticateToken,
  async (req, res) => {
    const db = await getDb();
    const { subPrimId } = req.params;

    try {
      const groups = await db.all(
        ` 
      SELECT * FROM Groups  
      WHERE SubPrimID = ? AND IsActive = 1 
      ORDER BY GroupName 
    `,
        [subPrimId],
      );
      res.json(groups);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Get group by ID
router.get("/group/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const group = await db.get(
      ` 
      SELECT g.*, sm.SubName as SubMainName, m.PrimName as MainName 
      FROM Groups g 
      JOIN subMain sm ON g.SubPrimID = sm.SubPrimID 
      JOIN Main m ON sm.PrimID = m.PrimID 
      WHERE g.GroupID = ? AND g.IsActive = 1 
    `,
      [req.params.id],
    );

    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }
    res.json(group);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Create group (code auto-generated based on parent)
router.post(
  "/group",
  authenticateToken,
  [
    body("SubPrimID").isInt(),
    body("GroupName").notEmpty().trim(),
    body("NormalSide").optional().isIn(["Dr", "Cr"]),
    body("Description").optional().trim(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = await getDb();
    const { SubPrimID, GroupName, NormalSide = "Dr", Description } = req.body;

    try {
      // Check if sub-main exists
      const subMainExists = await db.get(
        "SELECT SubPrimID FROM subMain WHERE SubPrimID = ? AND IsActive = 1",
        [SubPrimID],
      );

      if (!subMainExists) {
        return res.status(400).json({ error: "Invalid sub-main group" });
      }

      // Generate code automatically
      const GroupCode = await generateGroupCode(db, SubPrimID);

      // Check if code exists (should be unique but just in case)
      const existing = await db.get(
        "SELECT GroupID FROM Groups WHERE GroupCode = ?",
        [GroupCode],
      );
      if (existing) {
        return res.status(400).json({ error: "Group code already exists" });
      }

      const result = await db.run(
        ` 
      INSERT INTO Groups (SubPrimID, GroupName, GroupCode, NormalSide, Description, CreatedBy) 
      VALUES (?, ?, ?, ?, ?, ?) 
    `,
        [
          SubPrimID,
          GroupName,
          GroupCode,
          NormalSide,
          Description,
          req.user.userId,
        ],
      );

      await db.run(
        ` 
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, NewValue) 
      VALUES (?, 'INSERT', 'Groups', ?, ?) 
    `,
        [req.user.userId, result.lastID, JSON.stringify(req.body)],
      );

      res.status(201).json({
        id: result.lastID,
        code: GroupCode,
        message: "Group created successfully",
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Update group
router.put(
  "/group/:id",
  authenticateToken,
  [
    body("SubPrimID").optional().isInt(),
    body("GroupName").optional().trim(),
    body("NormalSide").optional().isIn(["Dr", "Cr"]),
    body("Description").optional().trim(),
    body("IsActive").optional().isBoolean(),
  ],
  async (req, res) => {
    const db = await getDb();
    const { id } = req.params;

    try {
      const oldData = await db.get("SELECT * FROM Groups WHERE GroupID = ?", [
        id,
      ]);
      if (!oldData) {
        return res.status(404).json({ error: "Group not found" });
      }

      const updates = [];
      const values = [];

      if (req.body.SubPrimID !== undefined) {
        updates.push("SubPrimID = ?");
        values.push(req.body.SubPrimID);
      }
      if (req.body.GroupName !== undefined) {
        updates.push("GroupName = ?");
        values.push(req.body.GroupName);
      }
      if (req.body.NormalSide !== undefined) {
        updates.push("NormalSide = ?");
        values.push(req.body.NormalSide);
      }
      if (req.body.Description !== undefined) {
        updates.push("Description = ?");
        values.push(req.body.Description);
      }
      if (req.body.IsActive !== undefined) {
        updates.push("IsActive = ?");
        values.push(req.body.IsActive ? 1 : 0);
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
      UPDATE Groups  
      SET ${updates.join(", ")} 
      WHERE GroupID = ? 
    `,
        values,
      );

      await db.run(
        ` 
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue, NewValue) 
      VALUES (?, 'UPDATE', 'Groups', ?, ?, ?) 
    `,
        [
          req.user.userId,
          id,
          JSON.stringify(oldData),
          JSON.stringify(req.body),
        ],
      );

      res.json({ message: "Group updated successfully" });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Delete group (soft delete)
router.delete("/group/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { id } = req.params;

  try {
    // Check if has children subgroups
    const hasChildren = await db.get(
      "SELECT COUNT(*) as count FROM SubGroups WHERE GroupID = ? AND IsActive = 1",
      [id],
    );
    if (hasChildren.count > 0) {
      return res.status(400).json({
        error:
          "Cannot delete group with existing subgroups. Delete or reassign them first.",
      });
    }

    // Check if has ledgers
    const hasLedgers = await db.get(
      "SELECT COUNT(*) as count FROM Ledgers WHERE SubGroupID IN (SELECT SubGroupID FROM SubGroups WHERE GroupID = ?) AND IsActive = 1",
      [id],
    );
    if (hasLedgers.count > 0) {
      return res.status(400).json({
        error:
          "Cannot delete group with existing ledgers. Delete or reassign them first.",
      });
    }

    const oldData = await db.get("SELECT * FROM Groups WHERE GroupID = ?", [
      id,
    ]);
    if (!oldData) {
      return res.status(404).json({ error: "Group not found" });
    }

    await db.run(
      ` 
      UPDATE Groups  
      SET IsActive = 0, UpdatedAt = CURRENT_TIMESTAMP, UpdatedBy = ? 
      WHERE GroupID = ? 
    `,
      [req.user.userId, id],
    );

    await db.run(
      ` 
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue, NewValue) 
      VALUES (?, 'DELETE', 'Groups', ?, ?, ?) 
    `,
      [
        req.user.userId,
        id,
        JSON.stringify(oldData),
        JSON.stringify({ deleted: true }),
      ],
    );

    res.json({ message: "Group deleted successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// ==================== SUB GROUPS ====================

// Get all subgroups
router.get("/subgroup", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const subgroups = await db.all(` 
      SELECT sg.*, g.GroupName, g.GroupCode, sm.SubName as SubMainName, m.PrimName as MainName 
      FROM SubGroups sg 
      JOIN Groups g ON sg.GroupID = g.GroupID 
      JOIN subMain sm ON g.SubPrimID = sm.SubPrimID 
      JOIN Main m ON sm.PrimID = m.PrimID 
      WHERE sg.IsActive = 1 
      ORDER BY m.PrimName, sm.SubName, g.GroupName, sg.SubName 
    `);
    res.json(subgroups);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get subgroups by group
router.get(
  "/subgroup/by-group/:groupId",
  authenticateToken,
  async (req, res) => {
    const db = await getDb();
    const { groupId } = req.params;

    try {
      const subgroups = await db.all(
        ` 
      SELECT * FROM SubGroups  
      WHERE GroupID = ? AND IsActive = 1 
      ORDER BY SubName 
    `,
        [groupId],
      );
      res.json(subgroups);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Get subgroup by ID
router.get("/subgroup/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const subgroup = await db.get(
      ` 
      SELECT sg.*, g.GroupName, g.NormalSide as GroupNormalSide 
      FROM SubGroups sg 
      JOIN Groups g ON sg.GroupID = g.GroupID 
      WHERE sg.SubGroupID = ? AND sg.IsActive = 1 
    `,
      [req.params.id],
    );

    if (!subgroup) {
      return res.status(404).json({ error: "Subgroup not found" });
    }
    res.json(subgroup);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Create subgroup (code auto-generated based on parent)
router.post(
  "/subgroup",
  authenticateToken,
  [
    body("GroupID").isInt(),
    body("SubName").notEmpty().trim(),
    body("NormalSide").optional().isIn(["Dr", "Cr"]),
    body("Description").optional().trim(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = await getDb();
    const { GroupID, SubName, NormalSide, Description } = req.body;

    try {
      // Check if group exists
      const groupExists = await db.get(
        "SELECT GroupID FROM Groups WHERE GroupID = ? AND IsActive = 1",
        [GroupID],
      );
      if (!groupExists) {
        return res.status(400).json({ error: "Invalid group" });
      }

      // Generate code automatically
      const SubCode = await generateSubGroupCode(db, GroupID);

      // Check if code exists (should be unique but just in case)
      const existing = await db.get(
        "SELECT SubGroupID FROM SubGroups WHERE SubCode = ?",
        [SubCode],
      );
      if (existing) {
        return res.status(400).json({ error: "Subgroup code already exists" });
      }

      // Get default NormalSide from parent group if not provided
      let finalNormalSide = NormalSide;
      if (!finalNormalSide) {
        const parentGroup = await db.get(
          "SELECT NormalSide FROM Groups WHERE GroupID = ?",
          [GroupID],
        );
        finalNormalSide = parentGroup?.NormalSide || "Dr";
      }

      const result = await db.run(
        ` 
      INSERT INTO SubGroups (GroupID, SubName, SubCode, NormalSide, Description, CreatedBy) 
      VALUES (?, ?, ?, ?, ?, ?) 
    `,
        [
          GroupID,
          SubName,
          SubCode,
          finalNormalSide,
          Description,
          req.user.userId,
        ],
      );

      await db.run(
        ` 
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, NewValue) 
      VALUES (?, 'INSERT', 'SubGroups', ?, ?) 
    `,
        [req.user.userId, result.lastID, JSON.stringify(req.body)],
      );

      res.status(201).json({
        id: result.lastID,
        code: SubCode,
        message: "Subgroup created successfully",
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Update subgroup
router.put(
  "/subgroup/:id",
  authenticateToken,
  [
    body("GroupID").optional().isInt(),
    body("SubName").optional().trim(),
    body("NormalSide").optional().isIn(["Dr", "Cr"]),
    body("Description").optional().trim(),
    body("IsActive").optional().isBoolean(),
  ],
  async (req, res) => {
    const db = await getDb();
    const { id } = req.params;

    try {
      const oldData = await db.get(
        "SELECT * FROM SubGroups WHERE SubGroupID = ?",
        [id],
      );
      if (!oldData) {
        return res.status(404).json({ error: "Subgroup not found" });
      }

      const updates = [];
      const values = [];

      if (req.body.GroupID !== undefined) {
        updates.push("GroupID = ?");
        values.push(req.body.GroupID);
      }
      if (req.body.SubName !== undefined) {
        updates.push("SubName = ?");
        values.push(req.body.SubName);
      }
      if (req.body.NormalSide !== undefined) {
        updates.push("NormalSide = ?");
        values.push(req.body.NormalSide);
      }
      if (req.body.Description !== undefined) {
        updates.push("Description = ?");
        values.push(req.body.Description);
      }
      if (req.body.IsActive !== undefined) {
        updates.push("IsActive = ?");
        values.push(req.body.IsActive ? 1 : 0);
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
      UPDATE SubGroups  
      SET ${updates.join(", ")} 
      WHERE SubGroupID = ? 
    `,
        values,
      );

      await db.run(
        ` 
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue, NewValue) 
      VALUES (?, 'UPDATE', 'SubGroups', ?, ?, ?) 
    `,
        [
          req.user.userId,
          id,
          JSON.stringify(oldData),
          JSON.stringify(req.body),
        ],
      );

      res.json({ message: "Subgroup updated successfully" });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Delete subgroup (soft delete)
router.delete("/subgroup/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { id } = req.params;

  try {
    // Check if has ledgers
    const hasLedgers = await db.get(
      "SELECT COUNT(*) as count FROM Ledgers WHERE SubGroupID = ? AND IsActive = 1",
      [id],
    );
    if (hasLedgers.count > 0) {
      return res.status(400).json({
        error:
          "Cannot delete subgroup with existing ledgers. Delete or reassign them first.",
      });
    }

    const oldData = await db.get(
      "SELECT * FROM SubGroups WHERE SubGroupID = ?",
      [id],
    );
    if (!oldData) {
      return res.status(404).json({ error: "Subgroup not found" });
    }

    await db.run(
      ` 
      UPDATE SubGroups  
      SET IsActive = 0, UpdatedAt = CURRENT_TIMESTAMP, UpdatedBy = ? 
      WHERE SubGroupID = ? 
    `,
      [req.user.userId, id],
    );

    await db.run(
      ` 
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue, NewValue) 
      VALUES (?, 'DELETE', 'SubGroups', ?, ?, ?) 
    `,
      [
        req.user.userId,
        id,
        JSON.stringify(oldData),
        JSON.stringify({ deleted: true }),
      ],
    );

    res.json({ message: "Subgroup deleted successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// ==================== LEDGERS ====================

// Get all ledgers
router.get("/ledger", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const ledgers = await db.all(` 
      SELECT l.*, 
             sg.SubName as SubGroupName,
             sg.NormalSide as SubGroupNormalSide,
             g.GroupName as GroupName,
             g.NormalSide as GroupNormalSide,
             sm.SubName as SubMainName,
             m.PrimName as MainName,
             COALESCE(l.OpeningBalance, 0) as OpeningBalance,
             l.BalanceType as NormalSide,
             CASE 
               WHEN l.BalanceType = 'Dr' THEN COALESCE(l.OpeningBalance, 0)
               ELSE 0
             END as DebitBalance,
             CASE 
               WHEN l.BalanceType = 'Cr' THEN COALESCE(l.OpeningBalance, 0)
               ELSE 0
             END as CreditBalance
      FROM Ledgers l 
      JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID AND sg.IsActive = 1
      JOIN Groups g ON sg.GroupID = g.GroupID AND g.IsActive = 1
      JOIN subMain sm ON g.SubPrimID = sm.SubPrimID AND sm.IsActive = 1
      JOIN Main m ON sm.PrimID = m.PrimID AND m.IsActive = 1
      WHERE l.IsActive = 1 
      ORDER BY m.PrimName, sm.SubName, g.GroupName, sg.SubName, l.LedgerName
    `);
    res.json(ledgers);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get ledgers by subgroup
router.get(
  "/ledger/by-subgroup/:subgroupId",
  authenticateToken,
  async (req, res) => {
    const db = await getDb();
    const { subgroupId } = req.params;

    try {
      const ledgers = await db.all(
        ` 
      SELECT l.*, 
             COALESCE(l.OpeningBalance, 0) as OpeningBalance,
             l.BalanceType as NormalSide,
             CASE 
               WHEN l.BalanceType = 'Dr' THEN COALESCE(l.OpeningBalance, 0)
               ELSE 0
             END as DebitBalance,
             CASE 
               WHEN l.BalanceType = 'Cr' THEN COALESCE(l.OpeningBalance, 0)
               ELSE 0
             END as CreditBalance
      FROM Ledgers l  
      WHERE l.SubGroupID = ? AND l.IsActive = 1 
      ORDER BY l.LedgerName 
    `,
        [subgroupId],
      );
      res.json(ledgers);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Get ledger by ID
router.get("/ledger/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const ledger = await db.get(
      ` 
      SELECT l.*, 
             sg.SubName as SubGroupName,
             sg.NormalSide as SubGroupNormalSide,
             g.GroupName as GroupName,
             g.NormalSide as GroupNormalSide,
             COALESCE(l.OpeningBalance, 0) as OpeningBalance,
             l.BalanceType as NormalSide
      FROM Ledgers l 
      JOIN SubGroups sg ON l.SubGroupID = sg.SubGroupID 
      JOIN Groups g ON sg.GroupID = g.GroupID 
      WHERE l.LedgerID = ? AND l.IsActive = 1 
    `,
      [req.params.id],
    );

    if (!ledger) {
      return res.status(404).json({ error: "Ledger not found" });
    }
    res.json(ledger);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// Create ledger (code auto-generated based on parent)
router.post(
  "/ledger",
  authenticateToken,
  [
    body("SubGroupID").isInt(),
    body("LedgerName").notEmpty().trim(),
    body("OpeningBalance").optional().isFloat(),
    body("BalanceType").optional().isIn(["Dr", "Cr"]),
    body("NormalSide").optional().isIn(["Dr", "Cr"]), // Added for frontend compatibility
    body("OpeningBalanceType").optional().isIn(["Dr", "Cr"]), // Added for frontend compatibility
    body("Address").optional().trim(),
    body("ContactNo").optional().trim(),
    body("Email").optional().isEmail(),
    body("GSTNo").optional().trim(),
    body("PANNo").optional().trim(),
    body("Description").optional().trim(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = await getDb();
    const {
      SubGroupID,
      LedgerName,
      OpeningBalance = 0,
      BalanceType,
      NormalSide, // For frontend compatibility
      OpeningBalanceType, // For frontend compatibility
      Address,
      ContactNo,
      Email,
      GSTNo,
      PANNo,
      Description,
    } = req.body;

    try {
      // Check if subgroup exists
      const subgroupExists = await db.get(
        "SELECT sg.SubGroupID, g.NormalSide FROM SubGroups sg JOIN Groups g ON sg.GroupID = g.GroupID WHERE sg.SubGroupID = ? AND sg.IsActive = 1",
        [SubGroupID],
      );
      if (!subgroupExists) {
        return res.status(400).json({ error: "Invalid subgroup" });
      }

      // Determine the actual balance type (prioritize BalanceType, then NormalSide, then OpeningBalanceType)
      const finalBalanceType =
        BalanceType || NormalSide || OpeningBalanceType || "Dr";

      // Generate code automatically
      const LedgerCode = await generateLedgerCode(db, SubGroupID);

      // Check if code exists (should be unique but just in case)
      const existing = await db.get(
        "SELECT LedgerID FROM Ledgers WHERE LedgerCode = ?",
        [LedgerCode],
      );
      if (existing) {
        return res.status(400).json({ error: "Ledger code already exists" });
      }

      // Validate balance type matches group's normal side
      if (
        subgroupExists.NormalSide !== finalBalanceType &&
        OpeningBalance !== 0
      ) {
        return res.status(400).json({
          error: `Opening balance type (${finalBalanceType}) does not match subgroup's normal side (${subgroupExists.NormalSide})`,
        });
      }

      const result = await db.run(
        ` 
      INSERT INTO Ledgers (
        SubGroupID, LedgerName, LedgerCode, OpeningBalance, BalanceType,
        Address, ContactNo, Email, GSTNo, PANNo, Description, CreatedBy
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) 
    `,
        [
          SubGroupID,
          LedgerName,
          LedgerCode,
          OpeningBalance,
          finalBalanceType,
          Address,
          ContactNo,
          Email,
          GSTNo,
          PANNo,
          Description,
          req.user.userId,
        ],
      );

      await db.run(
        ` 
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, NewValue) 
      VALUES (?, 'INSERT', 'Ledgers', ?, ?) 
    `,
        [req.user.userId, result.lastID, JSON.stringify(req.body)],
      );

      res.status(201).json({
        id: result.lastID,
        code: LedgerCode,
        message: "Ledger created successfully",
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Update ledger
router.put(
  "/ledger/:id",
  authenticateToken,
  [
    body("SubGroupID").optional().isInt(),
    body("LedgerName").optional().trim(),
    body("OpeningBalance").optional().isFloat(),
    body("BalanceType").optional().isIn(["Dr", "Cr"]),
    body("NormalSide").optional().isIn(["Dr", "Cr"]), // Added for frontend compatibility
    body("OpeningBalanceType").optional().isIn(["Dr", "Cr"]), // Added for frontend compatibility
    body("Address").optional().trim(),
    body("ContactNo").optional().trim(),
    body("Email").optional().isEmail(),
    body("GSTNo").optional().trim(),
    body("PANNo").optional().trim(),
    body("Description").optional().trim(),
    body("IsActive").optional().isBoolean(),
  ],
  async (req, res) => {
    const db = await getDb();
    const { id } = req.params;

    try {
      const oldData = await db.get("SELECT * FROM Ledgers WHERE LedgerID = ?", [
        id,
      ]);
      if (!oldData) {
        return res.status(404).json({ error: "Ledger not found" });
      }

      const updates = [];
      const values = [];

      const updateFields = [
        "SubGroupID",
        "LedgerName",
        "OpeningBalance",
        "Address",
        "ContactNo",
        "Email",
        "GSTNo",
        "PANNo",
        "Description",
      ];

      for (const field of updateFields) {
        if (req.body[field] !== undefined) {
          updates.push(`${field} = ?`);
          values.push(req.body[field]);
        }
      }

      // Handle BalanceType with compatibility for NormalSide and OpeningBalanceType
      if (req.body.BalanceType !== undefined) {
        updates.push("BalanceType = ?");
        values.push(req.body.BalanceType);
      } else if (req.body.NormalSide !== undefined) {
        updates.push("BalanceType = ?");
        values.push(req.body.NormalSide);
      } else if (req.body.OpeningBalanceType !== undefined) {
        updates.push("BalanceType = ?");
        values.push(req.body.OpeningBalanceType);
      }

      if (req.body.IsActive !== undefined) {
        updates.push("IsActive = ?");
        values.push(req.body.IsActive ? 1 : 0);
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
      UPDATE Ledgers  
      SET ${updates.join(", ")} 
      WHERE LedgerID = ? 
    `,
        values,
      );

      await db.run(
        ` 
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue, NewValue) 
      VALUES (?, 'UPDATE', 'Ledgers', ?, ?, ?) 
    `,
        [
          req.user.userId,
          id,
          JSON.stringify(oldData),
          JSON.stringify(req.body),
        ],
      );

      res.json({ message: "Ledger updated successfully" });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  },
);

// Delete ledger (soft delete)
router.delete("/ledger/:id", authenticateToken, async (req, res) => {
  const db = await getDb();
  const { id } = req.params;

  try {
    // Check if has transactions
    const hasTransactions = await db.get(
      "SELECT COUNT(*) as count FROM Ledgers WHERE LedgerID = ? AND IsActive = 1",
      [id],
    );
    if (hasTransactions.count > 0) {
      return res.status(400).json({
        error:
          "Cannot delete ledger with existing transactions. Delete transactions first or deactivate ledger.",
      });
    }

    const oldData = await db.get("SELECT * FROM Ledgers WHERE LedgerID = ?", [
      id,
    ]);
    if (!oldData) {
      return res.status(404).json({ error: "Ledger not found" });
    }

    await db.run(
      ` 
      UPDATE Ledgers  
      SET IsActive = 0, UpdatedAt = CURRENT_TIMESTAMP, UpdatedBy = ? 
      WHERE LedgerID = ? 
    `,
      [req.user.userId, id],
    );

    await db.run(
      ` 
      INSERT INTO AuditLog (UserID, Action, TableName, RecordID, OldValue, NewValue) 
      VALUES (?, 'DELETE', 'Ledgers', ?, ?, ?) 
    `,
      [
        req.user.userId,
        id,
        JSON.stringify(oldData),
        JSON.stringify({ deleted: true }),
      ],
    );

    res.json({ message: "Ledger deleted successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

// ==================== COMPLETE HIERARCHY ====================

router.get("/hierarchy-tree", authenticateToken, async (req, res) => {
  const db = await getDb();
  try {
    const rows = await db.all(` 
      SELECT  
        m.PrimID as main_id, 
        m.PrimName as main_name, 
        m.PrimCode as main_code, 
        sm.SubPrimID as submain_id, 
        sm.SubName as submain_name, 
        sm.SubCode as submain_code, 
        g.GroupID as group_id, 
        g.GroupName as group_name, 
        g.GroupCode as group_code, 
        sg.SubGroupID as subgroup_id, 
        sg.SubName as subgroup_name, 
        sg.SubCode as subgroup_code,
        sg.NormalSide as subgroup_normal_side,
        l.LedgerID as ledger_id,
        l.LedgerName as ledger_name,
        l.LedgerCode as ledger_code,
        l.OpeningBalance as ledger_opening_balance,
        l.BalanceType as ledger_balance_type,
        l.BalanceType as ledger_normal_side,
        l.Address as ledger_address,
        l.ContactNo as ledger_contact,
        l.Email as ledger_email,
        l.GSTNo as ledger_gst,
        l.PANNo as ledger_pan
      FROM Main m 
      LEFT JOIN subMain sm ON m.PrimID = sm.PrimID AND sm.IsActive = 1 
      LEFT JOIN Groups g ON sm.SubPrimID = g.SubPrimID AND g.IsActive = 1 
      LEFT JOIN SubGroups sg ON g.GroupID = sg.GroupID AND sg.IsActive = 1 
      LEFT JOIN Ledgers l ON sg.SubGroupID = l.SubGroupID AND l.IsActive = 1 
      WHERE m.IsActive = 1 
      ORDER BY m.PrimID, sm.SubPrimID, g.GroupID, sg.SubGroupID, l.LedgerID
    `);

    // Use Maps to avoid duplicates
    const mainsMap = new Map();

    for (const row of rows) {
      // Get or create Main
      if (!mainsMap.has(row.main_id)) {
        mainsMap.set(row.main_id, {
          id: row.main_id,
          name: row.main_name,
          code: row.main_code,
          subMains: new Map(),
        });
      }
      const main = mainsMap.get(row.main_id);

      // Sub-main (skip if no submain_id)
      if (row.submain_id) {
        if (!main.subMains.has(row.submain_id)) {
          main.subMains.set(row.submain_id, {
            id: row.submain_id,
            name: row.submain_name,
            code: row.submain_code,
            groups: new Map(),
          });
        }
        const subMain = main.subMains.get(row.submain_id);

        // Group
        if (row.group_id) {
          if (!subMain.groups.has(row.group_id)) {
            subMain.groups.set(row.group_id, {
              id: row.group_id,
              name: row.group_name,
              code: row.group_code,
              subgroups: new Map(),
            });
          }
          const group = subMain.groups.get(row.group_id);

          // Subgroup
          if (row.subgroup_id) {
            if (!group.subgroups.has(row.subgroup_id)) {
              group.subgroups.set(row.subgroup_id, {
                id: row.subgroup_id,
                name: row.subgroup_name,
                code: row.subgroup_code,
                normalSide: row.subgroup_normal_side,
                ledgers: [],
              });
            }
            const subgroup = group.subgroups.get(row.subgroup_id);

            // Ledger
            if (row.ledger_id) {
              subgroup.ledgers.push({
                id: row.ledger_id,
                name: row.ledger_name,
                code: row.ledger_code,
                openingBalance: row.ledger_opening_balance,
                balanceType: row.ledger_balance_type,
                normalSide: row.ledger_balance_type,
                address: row.ledger_address,
                contact: row.ledger_contact,
                email: row.ledger_email,
                gstNo: row.ledger_gst,
                panNo: row.ledger_pan,
              });
            }
          }
        }
      }
    }

    // Convert Maps to arrays for final response
    const tree = Array.from(mainsMap.values()).map((main) => ({
      ...main,
      subMains: Array.from(main.subMains.values()).map((sub) => ({
        ...sub,
        groups: Array.from(sub.groups.values()).map((group) => ({
          ...group,
          subgroups: Array.from(group.subgroups.values()),
        })),
      })),
    }));

    res.json(tree);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
